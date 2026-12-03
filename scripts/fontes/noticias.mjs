// Notícias das empresas de IA: lê os feeds RSS e os sitemaps/páginas oficiais, em inglês, e grava o
// bruto em dados/brutos/noticias.json (itens { id, empresa, fonte, url, titulo, resumo, data }).
// A tradução para português é outro passo (scripts/traduzir-noticias.mjs).
// Boas maneiras: User-Agent que se identifica, no máximo 1 requisição por segundo, robots.txt respeitado,
// cada fonte isolada (uma que falhe não derruba as outras).

import { createHash } from 'node:crypto';
import { buscar } from '../util.mjs';
import { NOTICIAS_FONTES, NOTICIAS_JANELA_DIAS, NOTICIAS_UA } from '../../src/noticias-fontes.mjs';

export const ID = 'noticias';

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
const decodificar = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') {
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
  }
  return ENTIDADES[e.toLowerCase()] ?? m;
});

/** Texto puro: tira CDATA, decodifica entidades (até duas vezes, p. ex. `&lt;p&gt;`), remove tags e espaços sobrando. */
export function limparTexto(s, max = 0) {
  let t = String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  for (let i = 0; i < 2; i++) t = decodificar(t).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ');
  t = t.replace(/\s+/g, ' ').trim();
  if (max && t.length > max) {
    const corte = t.slice(0, max);
    const ponto = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf('! '), corte.lastIndexOf('? '));
    t = (ponto > max * 0.5 ? corte.slice(0, ponto + 1) : corte.slice(0, corte.lastIndexOf(' ') > 0 ? corte.lastIndexOf(' ') : max).replace(/[,;:\s]+$/, '') + '…');
  }
  return t;
}

const tag = (bloco, nome) => bloco.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`, 'i'))?.[1] ?? '';

/** Itens de um feed RSS 2.0: [{ titulo, url, resumo, data }] (data em AAAA-MM-DD ou null). */
export function lerRSS(xml) {
  return [...String(xml).matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map((m) => {
    const b = m[1];
    const d = new Date(limparTexto(tag(b, 'pubDate')) || limparTexto(tag(b, 'dc:date')));
    return {
      titulo: limparTexto(tag(b, 'title')),
      url: limparTexto(tag(b, 'link')),
      resumo: limparTexto(tag(b, 'description')),
      data: Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10),
    };
  }).filter((i) => i.titulo && /^https:\/\//.test(i.url));
}

/** Sitemap ou índice de sitemaps: { indice: [urls], paginas: [{ url, lastmod }] }. */
export function lerSitemap(xml) {
  const s = String(xml);
  const indice = /<sitemapindex[\s>]/i.test(s) ? [...s.matchAll(/<sitemap>[\s\S]*?<loc>([^<]+)<\/loc>/gi)].map((m) => limparTexto(m[1])) : [];
  const paginas = [...s.matchAll(/<url>([\s\S]*?)<\/url>/gi)].map((m) => ({ url: limparTexto(tag(m[1], 'loc')), lastmod: limparTexto(tag(m[1], 'lastmod')) })).filter((p) => p.url);
  return { indice, paginas };
}

const meta = (html, chave) => {
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const t = m[0];
    if (new RegExp(`(?:property|name)=["']${chave}["']`, 'i').test(t)) return limparTexto(t.match(/content=("([^"]*)"|'([^']*)')/i)?.slice(2).find((x) => x != null) ?? '');
  }
  return '';
};

// Descrição padrão do site inteiro (repetida em páginas sem texto próprio): não serve de resumo.
const semGenerico = (r) => (/^(Anthropic is an AI safety and research|The most powerful AI platform for enterprises)/i.test(r) ? '' : r);

/** Título, resumo e data de uma página de notícia (og:title, og:description, data de publicação). */
export function lerPagina(html) {
  const titulo = (meta(html, 'og:title') || limparTexto(tag(html, 'title'))).replace(/\s+[|\\·–—-]\s+(Anthropic|Mistral(?: AI)?|Cohere)\s*$/i, '').trim();
  const bruta = meta(html, 'article:published_time') || html.match(/"?datePublished"?\s*:\s*"([^"]+)"/)?.[1] || '';
  const d = new Date(bruta);
  return { titulo, resumo: semGenerico(meta(html, 'og:description') || meta(html, 'description')), data: Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10) };
}

/** Regras do robots.txt para `User-agent: *`: o caminho pode ser lido? (a regra mais longa vence; Allow ganha o empate) */
export function permitidoPeloRobots(robots, caminho) {
  const regras = [];
  let valeParaTodos = false, naTurma = false;
  for (const linha of String(robots).split(/\r?\n/)) {
    const l = linha.replace(/#.*/, '').trim();
    const m = l.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) { if (!l) naTurma = false; continue; }
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!naTurma) valeParaTodos = false; naTurma = true; if (v === '*') valeParaTodos = true; continue; }
    naTurma = false;
    if (valeParaTodos && (k === 'allow' || k === 'disallow') && v) regras.push([k, v]);
  }
  const casa = (p) => { const r = new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')); return r.test(caminho); };
  let melhor = null;
  for (const [k, v] of regras) if (casa(v) && (!melhor || v.length > melhor[1].length || (v.length === melhor[1].length && k === 'allow'))) melhor = [k, v];
  return !melhor || melhor[0] === 'allow';
}

export const idDaUrl = (url) => createHash('sha1').update(url).digest('hex').slice(0, 12);

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
const HEADERS = { 'User-Agent': NOTICIAS_UA, 'Accept': 'text/html,application/xhtml+xml,application/xml,text/xml;q=0.9,*/*;q=0.8' };
const pegar = async (url) => (await buscar(url, { headers: HEADERS }, 2)).text();
const recente = (data, hoje = new Date()) => {
  if (!data) return false;
  const dias = (hoje - new Date(data + 'T12:00:00Z')) / 864e5;
  return dias >= -1 && dias <= NOTICIAS_JANELA_DIAS;
};

async function robotsDe(origem) {
  try { return await pegar(origem + '/robots.txt'); } catch { return ''; } // sem robots.txt: nada vedado
}

async function daFonte(f) {
  const origem = new URL(f.url).origin;
  const robots = await robotsDe(origem);
  if (!permitidoPeloRobots(robots, new URL(f.url).pathname)) throw new Error(`robots.txt veda ${f.url}`);
  let itens = [];
  if (f.tipo === 'rss') {
    itens = lerRSS(await pegar(f.url));
  } else {
    let { indice, paginas } = lerSitemap(await pegar(f.url));
    for (const sub of indice.slice(0, 3)) { await pausa(1000); paginas.push(...lerSitemap(await pegar(sub)).paginas); }
    const base = origem + f.caminho;
    const candidatas = paginas
      .filter((p) => { const resto = p.url.slice(base.length).replace(/\/$/, ''); return p.url.startsWith(base) && resto && !resto.includes('/'); })
      .sort((a, b) => b.lastmod.localeCompare(a.lastmod)).slice(0, 30);
    for (const p of candidatas) {
      if (!permitidoPeloRobots(robots, new URL(p.url).pathname)) continue;
      await pausa(1000);
      try {
        const pag = lerPagina(await pegar(p.url));
        if (pag.titulo) itens.push({ ...pag, url: p.url });
      } catch { /* página que falhar não derruba a fonte */ }
    }
  }
  return itens
    .filter((i) => recente(i.data))
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, f.max)
    .map((i) => ({
      id: idDaUrl(i.url), empresa: f.empresa, fonte: f.nome, url: i.url,
      titulo: limparTexto(i.titulo, 200), resumo: limparTexto(i.resumo, 400), data: i.data,
    }));
}

export async function coletar() {
  const itens = [], fontes = [];
  for (const f of NOTICIAS_FONTES) {
    try {
      const lista = await daFonte(f);
      itens.push(...lista);
      fontes.push({ id: f.id, ok: true, n: lista.length });
      console.log(`      ${f.id}: ${lista.length} notícias`);
    } catch (e) {
      fontes.push({ id: f.id, ok: false, erro: String(e.message ?? e).slice(0, 200) });
      console.log(`      ${f.id}: FALHA ${e.message}`);
    }
    await pausa(1000);
  }
  if (!fontes.some((f) => f.ok)) throw new Error('nenhuma fonte de notícias respondeu');
  const vistos = new Set();
  return { fontes, itens: itens.filter((i) => !vistos.has(i.id) && vistos.add(i.id)) };
}
