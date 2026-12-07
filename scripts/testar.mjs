// Confere dados e site gerado: regras de nome, cálculo da nota, páginas, links
// internos, versão no cabeçalho, CSP (sem script/estilo inline) e sitemap.
// Uso: node scripts/testar.mjs

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { caminho, chave, lerJSON } from './util.mjs';
import { notas } from './fontes/livebench.mjs';
import { converter } from './fontes/artificialanalysis.mjs';
import { PERFIL } from '../src/perfil.mjs';

let falhas = 0;
const conferir = (ok, msg) => { console.log(`${ok ? 'ok   ' : 'FALHA'} ${msg}`); if (!ok) falhas++; };
const versao = JSON.parse(readFileSync(caminho('package.json'), 'utf8')).version;

// ---------- regras ----------
for (const [nome, esperado] of [
  ['Anthropic: Claude Opus 5.5', 'claude-opus-5.5'],
  ['anthropic/claude-opus-5.5', 'claude-opus-5.5'],
  ['Claude Opus 5.5 (High)', 'claude-opus-5.5'],
  ['DeepSeek-V4-Pro Preview (High)', 'deepseek-v4-pro'],
  ['Claude Opus 5.5 (Max, Default Fallback)', 'claude-opus-5.5'],
  ['DeepSeek-V4.1-Flash-20261017 (Max)', 'deepseek-v4.1-flash'],
  ['deepseek-v4.1-flash-1017', 'deepseek-v4.1-flash'],
  ['claude-opus-4-5-20251101-thinking-64k-high-effort', 'claude-opus-4-5-64k'],
  ['Qwen3-235B-A22B-Instruct (2507)', 'qwen3-235b-a22b'],
  ['google/gemma-4-31b-it', 'gemma-4-31b'],
  ['GPT-5.6 Sol (xHigh, Codex Harness)', 'gpt-5.6-sol'],
]) conferir(chave(nome) === esperado, `chave("${nome}") = ${chave(nome)}`);

const lbTeste = notas([{ model: 'a', x: '80', y: '60', z: '' }, { model: 'b', x: '50', y: '50', z: '10' }], { A: ['x'], B: ['y'], C: ['z'], _overall_weights: { A: 2 } });
conferir(lbTeste[0].geral === null && lbTeste[0].categorias.A === 80, 'LiveBench: modelo sem todas as categorias fica sem nota geral');
conferir(lbTeste[1].geral === 40, `LiveBench: média ponderada (2·50 + 50 + 10) / 4 = ${lbTeste[1].geral}`);

const aaTeste = converter({ data: [
  { id: 'x', name: 'Modelo X (Xhigh)', slug: 'modelo-x-xhigh', model_creator: { name: 'OpenAI' }, evaluations: { artificial_analysis_intelligence_index: 68 }, pricing: { price_1m_input_tokens: 1, price_1m_output_tokens: 4 }, performance: { median_output_tokens_per_second: 120 } },
  { id: 'y', name: 'Modelo X (Max)', slug: 'modelo-x', model_creator: { name: 'OpenAI' }, evaluations: { artificial_analysis_intelligence_index: 70.2 }, pricing: { price_1m_input_tokens: 1, price_1m_output_tokens: 4 }, performance: { median_output_tokens_per_second: 100 } },
] });
conferir(aaTeste.length === 1 && aaTeste[0].chave === 'modelo-x' && aaTeste[0].nome === 'Modelo X', 'Artificial Analysis: modos do mesmo modelo viram uma chave');
const aaV3 = converter({ data: [{ id: 'v', name: 'Modelo V', slug: 'modelo-v', model_creator: { name: 'OpenAI' }, evaluations: { artificial_analysis_intelligence_index: 60 }, performance: { median_output_tokens_per_second: 100, median_time_to_first_token_seconds: 16 }, performance_v3: { mean_output_tokens_per_second: 178, mean_time_to_first_token_seconds: 9.28 } },
  { id: 'w', name: 'Modelo W', slug: 'modelo-w', model_creator: { name: 'OpenAI' }, evaluations: { artificial_analysis_intelligence_index: 55 }, performance: { median_output_tokens_per_second: null }, performance_v3: { mean_output_tokens_per_second: 90, mean_time_to_first_token_seconds: 2 } },
  { id: 'u', name: 'Modelo U', slug: 'modelo-u', model_creator: { name: 'OpenAI' }, evaluations: { artificial_analysis_intelligence_index: 50 }, performance: { median_output_tokens_per_second: 70, median_time_to_first_token_seconds: 3 }, performance_v3: null }] });
const aaPor = (c) => aaV3.find((x) => x.chave === c);
conferir(aaPor('modelo-v').velocidade === 178 && aaPor('modelo-v').ttft === 9.28 && aaPor('modelo-w').velocidade === 90 && aaPor('modelo-u').velocidade === 70 && aaPor('modelo-u').ttft === 3, 'Artificial Analysis: velocidade e TTFT vêm de performance_v3 (média), com o campo antigo como reserva');
conferir(aaTeste[0].inteligencia === 70.2 && aaTeste[0].velocidade === 100 && aaTeste[0].precoSaida === 4, 'Artificial Analysis: fica o melhor modo; velocidade vem de performance');

const aaArea = converter({ data: [{ id: 'z', name: 'Modelo Z', slug: 'modelo-z', model_creator: { name: 'OpenAI' },
  evaluations: { artificial_analysis_intelligence_index: 50, artificial_analysis_finance_and_accounting_index: 41.5, artificial_analysis_legal_index: 38, artificial_analysis_engineering_index: 30, artificial_analysis_economics_index: 39, artificial_analysis_healthcare_and_medical_index: 40, artificial_analysis_strategy_and_ops_index: 46 },
  artificial_analysis_intelligence_index_cost: { total_cost: 679.16, cost_per_task: { total_cost: 0.7807 } },
  pricing: { price_1m_input_tokens: 2, price_1m_output_tokens: 10, price_1m_cache_hit_tokens: 0.1 }, performance: { median_end_to_end_response_time_seconds: 10.3 } }] })[0];
conferir(aaArea.financas === 41.5 && aaArea.juridico === 38 && aaArea.engenharia === 30 && aaArea.economia === 39 && aaArea.saude === 40 && aaArea.estrategia === 46, 'Artificial Analysis: 6 índices por área');
conferir(aaArea.custoTarefa === 0.7807 && aaArea.custoIndice === 679.16 && aaArea.precoCache === 0.1 && aaArea.tempoFim === 10.3, 'Artificial Analysis: custo por tarefa, custo do índice, preço de cache e tempo de resposta');

// ---------- dados ----------
const d = lerJSON('dados/modelos.json');
conferir(d && Array.isArray(d.modelos), 'dados/modelos.json existe');
const ranking = d.modelos.filter((m) => !m.parcial);
conferir(ranking.length >= 10, `ranking geral com ${ranking.length} modelos (mínimo 10)`);
conferir(ranking.every((m, i) => m.posicao === i + 1), 'posições 1..n sem buraco');
conferir(ranking.every((m, i) => i === 0 || ranking[i - 1].nota >= m.nota), 'ranking em ordem decrescente de nota');
conferir(ranking.every((m) => m.nota >= 0 && m.nota <= 100), 'notas entre 0 e 100');
conferir(d.modelos.filter((m) => m.parcial).every((m) => m.nota === null && m.posicao === null), 'modelos fora do ranking sem nota nem posição');
conferir(d.modelos.every((m) => Object.values(m.percentis).every((p) => p >= 0 && p <= 100)), 'percentis entre 0 e 100');
// Fronteira de Pareto: ninguém fora dela é ao mesmo tempo mais barato (ou igual) e de nota maior.
{
  const preco = (m) => (m.precoEntrada == null || m.precoSaida == null ? null : (3 * m.precoEntrada + m.precoSaida) / 4);
  const com = ranking.filter((m) => preco(m) > 0);
  const fora = com.filter((m) => !m.pareto);
  conferir(com.filter((m) => m.pareto).length >= 1, 'Pareto: ao menos um modelo na fronteira');
  conferir(fora.every((m) => com.some((o) => o.pareto && preco(o) <= preco(m) && o.nota >= m.nota)), 'Pareto: todo modelo fora da fronteira é dominado por um dentro dela');
  conferir(com.filter((m) => m.pareto).every((m) => !com.some((o) => o !== m && preco(o) <= preco(m) && o.nota >= m.nota && (preco(o) < preco(m) || o.nota > m.nota))), 'Pareto: nenhum modelo da fronteira é dominado');
}
for (const c of d.categorias ?? []) conferir(c.metricas.every((id) => d.metricas.some((m) => m.id === id)), `categoria ${c.id} só com métricas existentes`);
conferir(d.modelos.every((m) => m.nome === m.nome.replace(/\s+/g, ' ').trim()), 'nomes sem espaço sobrando (llms-full.txt compara o nome exato)');
const slugs = d.modelos.map((m) => m.slug);
conferir(new Set(slugs).size === slugs.length, 'slugs únicos');
conferir(slugs.every((s) => /^[a-z0-9.-]+$/.test(s)), 'slugs só com a-z 0-9 . -');
for (const [id, f] of Object.entries(d.fontes)) {
  if (id === 'artificialanalysis' && !f.coletadoEm) { console.log(`aviso Artificial Analysis desligada (${f.erro})`); continue; }
  conferir(Boolean(f.coletadoEm), `fonte ${id} tem dados (${f.ok ? 'ok' : 'snapshot antigo: ' + f.erro})`);
}
const candidatos = lerJSON('dados/candidatos-alias.json', []);
if (candidatos.length) console.log(`aviso ${candidatos.length} nomes sem par no OpenRouter mas parecidos (ver dados/candidatos-alias.json), ex.: ${candidatos.slice(0, 3).map((c) => `${c.chave} ~ ${c.parecidas[0]}`).join(', ')}`);

// ---------- site ----------
const pub = (rel) => caminho('public/' + rel);
const { IDIOMAS, TEXTOS } = await import('../src/i18n.mjs');
// Traduções: todo texto em todos os idiomas, sem vazio, com os mesmos {marcadores}.
const marcas = (x) => [...x.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const ruins = Object.entries(TEXTOS).filter(([, v]) => v.length !== IDIOMAS.length || v.some((x) => !x) || v.some((x) => marcas(x) !== marcas(v[0]))).map(([k]) => k);
conferir(!ruins.length, `${Object.keys(TEXTOS).length} textos traduzidos nos ${IDIOMAS.length} idiomas ${ruins.slice(0, 5).join(' ')}`);
const paginas = [];
for (const i of IDIOMAS) {
  const pre = i.pasta ? i.pasta + '/' : '';
  paginas.push(...['index.html', 'graficos.html', 'comparar.html', 'metodologia.html', '404.html'].map((a) => pre + a), ...readdirSync(pub(pre + 'modelo')).map((a) => pre + 'modelo/' + a));
  conferir(d.modelos.every((m) => existsSync(pub(`${pre}modelo/${m.slug}.html`))), `${i.codigo}: uma página por modelo (${d.modelos.length})`);
  const html = readFileSync(pub(pre + 'index.html'), 'utf8');
  conferir(html.includes(`<html lang="${i.codigo}"${i.dir ? ` dir="${i.dir}"` : ''}`) && IDIOMAS.every((j) => html.includes(`hreflang="${j.codigo}"`)), `${i.codigo}: lang e hreflang dos ${IDIOMAS.length} idiomas`);
  conferir(existsSync(pub(`assets/t-${i.pasta || 'pt'}.js`)), `${i.codigo}: textos do navegador`);
  if (i.i > 0) {
    // Texto em português que não pode vazar para os outros idiomas.
    const vaza = ['Buscar modelo ou', 'Notas por fonte', 'Comparar com outros', 'Outros modelos (só', 'Mostrar categorias'].filter((x) => html.includes(x));
    conferir(!vaza.length, `${i.codigo}: sem texto em português na página inicial ${vaza.join(', ')}`);
  }
}
// Toda chave que o JavaScript do navegador pede tem de ir em window.T.
const { textosCliente } = await import('../src/i18n.mjs');
const doCliente = Object.keys(textosCliente(IDIOMAS[0]));
const pedidas = new Set(readdirSync(caminho('src/assets')).filter((a) => a.endsWith('.js')).flatMap((a) => [...readFileSync(caminho('src/assets/' + a), 'utf8').matchAll(/R\.t\('([\w.]+)'/g)].map((m) => m[1])));
const faltamCliente = [...pedidas].filter((k) => !doCliente.includes(k));
conferir(!faltamCliente.length, `${pedidas.size} textos pedidos pelo navegador estão em window.T ${faltamCliente.join(' ')}`);
if (existsSync(pub('noticias.html'))) paginas.push('noticias.html'); // só em português
let semVersao = [], inline = [], h1 = [], links = new Set(), quebrados = [], titulo = [];
for (const p of paginas) {
  const html = readFileSync(pub(p), 'utf8');
  if (!new RegExp(`<span class="versao" title="[^"]+">v${versao.replace(/\./g, '\.')}</span>`).test(html)) semVersao.push(p);
  // JSON-LD (type="application/ld+json") é dado, não roda: a CSP não o bloqueia.
  if (/\sstyle=/.test(html) || /<script(?![^>]*\b(?:src=|type="application\/ld\+json"))[^>]*>/.test(html) || /\son[a-z]+=/.test(html)) inline.push(p);
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) h1.push(p);
  if (!/<title>[^<]{6,90}<\/title>/.test(html) || !/<meta name="description" content="[^"]{20,}">/.test(html)) titulo.push(p);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#]*)"/g)) links.add(m[1].split('?')[0]);
}
for (const l of links) {
  const alvo = l.endsWith('/') ? l.slice(1) + 'index.html' : l.slice(1);
  if (!existsSync(pub(alvo))) quebrados.push(l);
}
conferir(!semVersao.length, `versão v${versao} no cabeçalho de todas as ${paginas.length} páginas ${semVersao.slice(0, 3).join(' ')}`);
conferir(!inline.length, `sem style/script/handler inline (CSP) ${inline.slice(0, 3).join(' ')}`);
conferir(!h1.length, `um h1 por página ${h1.slice(0, 3).join(' ')}`);
conferir(!titulo.length, `title e description em todas ${titulo.slice(0, 3).join(' ')}`);
conferir(!quebrados.length, `${links.size} links internos existem ${quebrados.slice(0, 5).join(' ')}`);

const index = readFileSync(pub('index.html'), 'utf8');
conferir(/class="autonomo"/.test(index), 'rodapé avisa que coleta e resultados são autônomos');
// SEO da página inicial em cada idioma: title até 60, description 140–160 (o chinês é mais curto em caracteres),
// canonical próprio, Open Graph, x-default e JSON-LD WebSite.
const seoRuim = [];
for (const i of IDIOMAS) {
  const h = readFileSync(pub((i.pasta ? i.pasta + '/' : '') + 'index.html'), 'utf8');
  const tit = h.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  const desc = [...(h.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? '').replace(/&[a-z#0-9]+;/g, '_')].length;
  const url = `https://rankingia.biazin.com.br${i.pasta ? '/' + i.pasta : ''}/`;
  const ld = h.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)?.[1];
  const ok = [...tit].length <= 60 && (['zh', 'ja'].includes(i.pasta) || (desc >= 140 && desc <= 160))
    && h.includes(`<link rel="canonical" href="${url}">`) && h.includes(`<meta property="og:url" content="${url}">`)
    && h.includes('<meta property="og:site_name" content="RankingIA">') && h.includes('hreflang="x-default" href="https://rankingia.biazin.com.br/"')
    && ld && JSON.parse(ld)['@type'] === 'WebSite' && JSON.parse(ld).url === url;
  if (!ok) seoRuim.push(`${i.codigo} (title ${[...tit].length}, description ${desc})`);
}
conferir(!seoRuim.length, `SEO da página inicial nos ${IDIOMAS.length} idiomas ${seoRuim.join(' ')}`);
conferir(/^Sitemap: https:\/\/rankingia\.biazin\.com\.br\/sitemap\.xml$/m.test(readFileSync(pub('robots.txt'), 'utf8')), 'robots.txt aponta para o sitemap');
const linhasRanking = index.split('<table class="tabela" id="ranking"')[1].split('</table>')[0].match(/<tr[^>]* data-busca/g)?.length;
conferir((d.categorias ?? []).length >= 5 && d.categorias.every((c) => index.includes(`data-cat="${c.id}"`)), `botões de ${d.categorias?.length} categorias`);
conferir(ranking.every((m) => Object.values(m.categorias ?? {}).every((v) => v >= 0 && v <= 100)), 'notas por categoria entre 0 e 100');
conferir(linhasRanking === ranking.length, `tabela do ranking com ${linhasRanking} linhas`);
const externos = [...index.matchAll(/<(?:script|link)[^>]+(?:src|href)="(https?:[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('https://rankingia.biazin.com.br') && !(PERFIL.cloudflareToken && u.startsWith('https://static.cloudflareinsights.com/')));
conferir(!externos.length, `sem script/estilo externo ${externos.join(' ')}`);
if (d.fontes.artificialanalysis?.coletadoEm) conferir(index.includes('href="https://artificialanalysis.ai/"'), 'citação da Artificial Analysis no rodapé (obrigatória)');
conferir(index.includes('<select id="moeda"') && /data-usd="/.test(index), 'seletor de moeda e preços marcados com data-usd');
if (d.cambio) {
  const { MOEDAS } = await import('../src/moedas.mjs');
  const faltam = MOEDAS.filter((m) => m.codigo !== 'USD' && !(d.cambio.taxas[m.codigo] > 0)).map((m) => m.codigo);
  conferir(!faltam.length && d.cambio.taxas.BRL > 1, `câmbio das ${MOEDAS.length - 1} moedas (R$ ${d.cambio.taxas.BRL}) ${faltam.join(' ')}`);
  conferir(index.includes(' data-cambio="{') && MOEDAS.every((m) => index.includes(`<option value="${m.codigo}"`)), 'câmbio no <html> e as 10 moedas no seletor');
}
const cliente = JSON.parse(readFileSync(pub('dados/ranking.json'), 'utf8'));
conferir(cliente.modelos.length === d.modelos.length && cliente.versao === versao, 'public/dados/ranking.json coerente');
conferir(existsSync(pub('vendor/chart.umd.min.js')), 'Chart.js local em /vendor');
const sitemap = readFileSync(pub('sitemap.xml'), 'utf8');
conferir((sitemap.match(/<loc>/g) ?? []).length === (d.modelos.length + 4) * IDIOMAS.length + (existsSync(pub('noticias.html')) ? 1 : 0), `sitemap com as 4 páginas e todos os modelos nos ${IDIOMAS.length} idiomas (+ notícias só em português)`);
const toml = readFileSync(caminho('netlify.toml'), 'utf8');
conferir(/script-src 'self'/.test(toml) && !/unsafe-inline/.test(toml), "CSP do netlify.toml sem 'unsafe-inline'");
conferir(existsSync(caminho('CODE_OF_CONDUCT.md')), 'CODE_OF_CONDUCT.md na raiz (exigido pelo programa de código aberto da Netlify)');
// Cloudflare Web Analytics: com token, todas as páginas (inclusive os visuais e o 404) têm o beacon uma vez, com o token certo; sem token, nenhuma tem.
{
  const htmls = readdirSync(caminho('public'), { recursive: true }).filter((n) => String(n).endsWith('.html')).map(String);
  const beacon = /<script defer src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js" data-cf-beacon='\{"token": "([0-9a-f]{32})"\}'><\/script>/g;
  const ruins = htmls.filter((n) => {
    const achados = [...readFileSync(caminho('public/' + n), 'utf8').matchAll(beacon)].map((m) => m[1]);
    return PERFIL.cloudflareToken ? !(achados.length === 1 && achados[0] === PERFIL.cloudflareToken) : readFileSync(caminho('public/' + n), 'utf8').includes('cloudflareinsights');
  });
  conferir(!ruins.length, `beacon do Cloudflare Web Analytics coerente com o token em ${htmls.length} páginas ${ruins.slice(0, 3).join(' ')}`);
  conferir(!PERFIL.cloudflareToken || /^[0-9a-f]{32}$/.test(PERFIL.cloudflareToken), 'token do Cloudflare com 32 hexadecimais');
}
// Imagem de compartilhamento: toda página (indexável ou não) tem og:image absoluto apontando para um PNG 1200x630 (< 300 KB) que existe em public/, com largura, altura, alt e twitter:card summary_large_image.
{
  const htmls = readdirSync(caminho('public'), { recursive: true }).filter((n) => String(n).endsWith('.html')).map(String);
  const png = new Map();
  const infoPng = (arq) => {
    if (!png.has(arq)) {
      const f = caminho('public/' + arq);
      const b = existsSync(f) ? readFileSync(f) : Buffer.alloc(0);
      png.set(arq, b.length > 24 && b.subarray(1, 4).toString() === 'PNG' ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20), kb: b.length / 1024 } : null);
    }
    return png.get(arq);
  };
  const ruins = htmls.filter((n) => {
    const h = readFileSync(caminho('public/' + n), 'utf8');
    const og = h.match(/<meta property="og:image" content="https:\/\/rankingia\.biazin\.com\.br\/([\w.-]+\.png)">/)?.[1];
    const info = og && infoPng(og);
    return !(info && info.w === 1200 && info.h === 630 && info.kb < 300
      && h.includes(`<meta name="twitter:image" content="https://rankingia.biazin.com.br/${og}">`) && h.includes('<meta name="twitter:card" content="summary_large_image">')
      && h.includes('<meta property="og:image:width" content="1200">') && h.includes('<meta property="og:image:height" content="630">')
      && /<meta property="og:image:alt" content="[^"]+">/.test(h));
  });
  conferir(!ruins.length, `og:image (PNG 1200x630 < 300 KB que existe em public/) e twitter:card em ${htmls.length} páginas ${ruins.slice(0, 3).join(' ')}`);
  conferir(['og.png', 'og-pt.png'].every((a) => infoPng(a)), 'public/og.png e public/og-pt.png existem');
}
conferir(readdirSync(caminho('public'), { recursive: true }).filter((n) => String(n).endsWith('.html')).every((n) => /href="https:\/\/www\.netlify\.com"[^>]*>This site is powered by Netlify</.test(readFileSync(caminho('public/' + n), 'utf8'))), 'todas as páginas têm o link "This site is powered by Netlify"');
// Agentes de IA (GEO): robots liberado, llms.txt com as páginas principais, llms-full.txt sem "undefined".
const { RASTREADORES_IA } = await import('../src/ia.mjs');
const robots = readFileSync(caminho('public/robots.txt'), 'utf8');
const llms = readFileSync(caminho('public/llms.txt'), 'utf8');
const llmsFull = readFileSync(caminho('public/llms-full.txt'), 'utf8');
conferir(RASTREADORES_IA.every((bot) => robots.includes(`User-agent: ${bot}
Allow: /`)), `robots.txt libera ${RASTREADORES_IA.length} rastreadores de IA`);
conferir(llms.startsWith('# RankingIA') && /^> /m.test(llms), 'llms.txt com título e resumo');
conferir(['/', '/graficos.html', '/comparar.html', '/metodologia.html'].every((r) => llms.includes(`https://rankingia.biazin.com.br${r}`)), 'llms.txt aponta para as páginas principais');
conferir(d.modelos.filter((m) => !m.parcial).sort((a, b) => b.nota - a.nota).slice(0, 25).every((m) => llms.includes(`/modelo/${m.slug}.html`)), 'llms.txt lista os 25 modelos de maior nota');
conferir(!/undefined|null|NaN/.test(llms + llmsFull), 'llms.txt e llms-full.txt sem undefined/null/NaN');
conferir(d.modelos.filter((m) => !m.parcial).every((m) => llmsFull.includes(`### ${m.nome}`)), 'llms-full.txt tem todos os modelos do ranking');
const gi = readFileSync(caminho('.gitignore'), 'utf8');
conferir(/^\.env$/m.test(gi), '.env no .gitignore');

// ---------- visuais alternativos da inicial (modelos/<id>/): /instagram/, /lens/, /apple/ em cada idioma ----------
{
  const { TEMAS_ALTERNATIVOS } = await import('../src/temas.mjs');
  const r = { fora: [], inline: [], h1: [], noindex: [], modelos: [], seletor: [], rodape: [], topo: [], idioma: [], externo: [], quebrado: [], vaza: [], pasta: [] };
  const arquivosPublicados = (id) => existsSync(pub(`${id}/estilo.css`));
  for (const x of TEMAS_ALTERNATIVOS) if (!arquivosPublicados(x.id)) r.pasta.push(x.id);
  const alvos = new Set();
  for (const i of IDIOMAS) {
    const pre = i.pasta ? '/' + i.pasta : '';
    for (const x of TEMAS_ALTERNATIVOS) {
      const rel = `${i.pasta ? i.pasta + '/' : ''}${x.id}/index.html`;
      if (!existsSync(pub(rel))) { r.fora.push(rel); continue; }
      const h = readFileSync(pub(rel), 'utf8');
      if (/\sstyle=/.test(h) || /<style[\s>]/.test(h) || /<script(?![^>]*\bsrc=)[^>]*>/.test(h) || /\son[a-z]+=/.test(h)) r.inline.push(rel);
      if ((h.match(/<h1[\s>]/g) ?? []).length !== 1) r.h1.push(rel);
      if (!h.includes('<meta name="robots" content="noindex">') || !h.includes(`<link rel="canonical" href="https://rankingia.biazin.com.br${pre}/">`)) r.noindex.push(rel);
      const faltam = ranking.filter((m) => !h.includes(`href="${pre}/modelo/${m.slug}.html"`));
      if (faltam.length) r.modelos.push(`${rel} (${faltam.length} sem link, ex. ${faltam[0].slug})`);
      const sel = h.match(/<nav class="visuais"[^>]*>.*?<\/nav>/s)?.[0] ?? '';
      if ((sel.match(/<a /g) ?? []).length !== 4 || !sel.includes(`data-atual="${x.id}"`) || !sel.includes(`href="${pre}/"`)) r.seletor.push(rel);
      if (!/href="https:\/\/www\.netlify\.com"[^>]*>This site is powered by Netlify</.test(h) || !/class="autonomo"/.test(h) || !h.includes(`v${versao}`) || !h.includes('id="moeda"') || !h.includes('id="tema"') || !h.includes('data-usd="')) r.rodape.push(rel);
      if (!h.includes(`<html lang="${i.codigo}"${i.dir ? ` dir="${i.dir}"` : ''}`) || !h.includes(`/assets/t-${i.pasta || 'pt'}.js`) || !h.includes('/assets/visual.js')) r.idioma.push(rel);
      if (/<(?:script|link)[^>]+(?:src|href)="https?:\/\/(?!static\.cloudflareinsights\.com)[^"]*"[^>]*(?:src|rel="stylesheet")/.test(h) || /url\(\s*['"]?https?:/.test(h)) r.externo.push(rel);
      for (const m of h.matchAll(/(?:href|src)="(\/[^"#]*)"/g)) alvos.add(m[1].split('?')[0]);
      if (i.i > 0) {
        const vaza = ['Buscar modelo ou', 'Notas por fonte', 'Comparar com outros', 'Outros modelos (só', 'Mostrar categorias'].filter((s) => h.includes(s));
        if (vaza.length) r.vaza.push(`${rel}: ${vaza.join(', ')}`);
      }
    }
  }
  for (const l of alvos) if (!existsSync(pub(l.endsWith('/') ? l.slice(1) + 'index.html' : l.slice(1)))) r.quebrado.push(l);
  const n = IDIOMAS.length * TEMAS_ALTERNATIVOS.length;
  conferir(!r.pasta.length, `visuais com estilo.css publicado (${TEMAS_ALTERNATIVOS.map((x) => x.id).join(', ')}) ${r.pasta.join(' ')}`);
  conferir(!r.fora.length, `${n} páginas de visual (${TEMAS_ALTERNATIVOS.length} visuais × ${IDIOMAS.length} idiomas) ${r.fora.slice(0, 3).join(' ')}`);
  conferir(!r.inline.length, `visuais sem style/script/handler inline (CSP) ${r.inline.slice(0, 3).join(' ')}`);
  conferir(!r.h1.length, `visuais com um h1 ${r.h1.slice(0, 3).join(' ')}`);
  conferir(!r.noindex.length, `visuais noindex e canonical na inicial do Padrão ${r.noindex.slice(0, 3).join(' ')}`);
  conferir(!r.modelos.length, `visuais linkam todos os ${ranking.length} modelos do ranking ${r.modelos.slice(0, 3).join(' ')}`);
  conferir(!r.seletor.length, `visuais com o seletor de visual (4 links) ${r.seletor.slice(0, 3).join(' ')}`);
  conferir(!r.rodape.length, `visuais com rodapé, versão, moeda, botão de tema e preços data-usd ${r.rodape.slice(0, 3).join(' ')}`);
  conferir(!r.idioma.length, `visuais com lang/dir, textos do navegador e visual.js ${r.idioma.slice(0, 3).join(' ')}`);
  conferir(!r.externo.length, `visuais sem recurso externo ${r.externo.slice(0, 3).join(' ')}`);
  conferir(!r.vaza.length, `visuais sem texto em português nos outros idiomas ${r.vaza.slice(0, 2).join(' | ')}`);
  conferir(!r.quebrado.length, `${alvos.size} links internos dos visuais existem ${r.quebrado.slice(0, 5).join(' ')}`);
  const home = readFileSync(pub('index.html'), 'utf8');
  conferir(home.includes('<body data-inicio>') && /<nav class="visuais"/.test(home) && home.includes('/assets/visual.js'), 'inicial do Padrão tem o seletor de visual e data-inicio');
  conferir(['graficos.html', 'comparar.html', 'metodologia.html', 'modelo/' + readdirSync(pub('modelo'))[0]].every((p) => readFileSync(pub(p), 'utf8').includes('<nav class="visuais"')), 'seletor de visual nas demais páginas');
  conferir(!/\/(instagram|lens|apple)\//.test(readFileSync(pub('sitemap.xml'), 'utf8')), 'visuais fora do sitemap');
  // Logos das empresas (src/logos.mjs): arquivo existe, SVG sem script/estilo inline, e cobre a maioria do ranking.
  const { LOGOS, logoDe } = await import('../src/logos.mjs');
  const logoFalta = [...new Set(Object.values(LOGOS))].filter((a) => !existsSync(pub(`logos/${a}.svg`)));
  conferir(!logoFalta.length, `logos mapeados existem em public/logos ${logoFalta.join(' ')}`);
  const logoRuim = readdirSync(pub('logos')).filter((a) => a.endsWith('.svg') && /<script|\sstyle=|\son[a-z]+=|href="https?:|<image/.test(readFileSync(pub(`logos/${a}`), 'utf8')));
  conferir(!logoRuim.length, `logos SVG sem script, estilo inline nem recurso externo ${logoRuim.join(' ')}`);
  const comLogo = ranking.filter((m) => logoDe(m.empresa)).length;
  conferir(comLogo / ranking.length >= 0.75, `${comLogo} dos ${ranking.length} modelos do ranking têm logo da empresa`);
  const semLogoNaPagina = [];
  for (const x of TEMAS_ALTERNATIVOS) {
    const h = readFileSync(pub(`${x.id}/index.html`), 'utf8');
    if (!/<img[^>]+src="\/logos\/[a-z0-9]+\.svg"/.test(h)) semLogoNaPagina.push(x.id);
  }
  conferir(!semLogoNaPagina.length, `visuais mostram o logo da empresa (img /logos/) ${semLogoNaPagina.join(' ')}`);
  // Skin: o visual escolhido também veste as páginas do Padrão (modelo, gráficos, comparar, metodologia).
  const cedo = readFileSync(pub('assets/visual-cedo.js'), 'utf8');
  const lista = cedo.match(/VISUAIS = \[([^\]]*)\]/)?.[1].replace(/['\s]/g, '');
  conferir(lista === TEMAS_ALTERNATIVOS.map((x) => x.id).join(','), `visual-cedo.js conhece os visuais (${lista})`);
  const semSkin = TEMAS_ALTERNATIVOS.filter((x) => !existsSync(pub(`${x.id}/skin.css`)));
  conferir(!semSkin.length, `skin.css publicado em cada visual ${semSkin.map((x) => x.id).join(' ')}`);
  const skinRuim = [];
  for (const x of TEMAS_ALTERNATIVOS) {
    const css = existsSync(pub(`${x.id}/skin.css`)) ? readFileSync(pub(`${x.id}/skin.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') : '';
    // Toda regra precisa começar por html[data-visual="<id>"] (ou ser @media/@keyframes), para não vazar para o Padrão.
    const soltas = css.split('}').map((b) => (b.includes('{') ? b.split('{')[0].trim() : '')).filter((s) => s && !s.startsWith('@') && !/^(?:from|to|[\d.]+%)$/.test(s) && !s.split(',').every((p) => p.trim().startsWith(`html[data-visual="${x.id}"]`)));
    if (soltas.length) skinRuim.push(`${x.id}: ${soltas[0].slice(0, 60)}`);
    if (/@import|url\(\s*['"]?https?:/.test(css)) skinRuim.push(`${x.id}: recurso externo`);
  }
  conferir(!skinRuim.length, `skin.css só com regras sob html[data-visual="id"] e sem recurso externo ${skinRuim.slice(0, 2).join(' | ')}`);
  const comCedo = ['graficos.html', 'comparar.html', 'metodologia.html', 'en/graficos.html', 'modelo/' + readdirSync(pub('modelo'))[0]].every((p) => readFileSync(pub(p), 'utf8').includes('/assets/visual-cedo.js'));
  conferir(comCedo && !TEMAS_ALTERNATIVOS.some((x) => readFileSync(pub(`${x.id}/index.html`), 'utf8').includes('visual-cedo.js')), 'visual-cedo.js nas páginas do Padrão e fora das inicias dos visuais');
}

// ---------- notícias das empresas de IA (só em português) ----------
{
  const N = await import('./fontes/noticias.mjs');
  const T = await import('./traduzir-noticias.mjs');
  const { NOTICIAS_FONTES, NOTICIAS_GUARDAR_DIAS, NOTICIAS_MAX } = await import('../src/noticias-fontes.mjs');
  const { NOTICIAS_TEXTOS: NT } = await import('../src/noticias-textos.mjs');
  const { logoDe } = await import('../src/logos.mjs');

  // Leitura dos feeds e páginas (fixtures inline).
  const rss = N.lerRSS('<rss><channel><item><title><![CDATA[Novo &amp; modelo]]></title><link>https://x.com/a</link><description>&lt;p&gt;Texto &lt;b&gt;em&lt;/b&gt; HTML&lt;/p&gt;</description><pubDate>Tue, 02 Dec 2026 10:00:00 GMT</pubDate></item><item><title>Sem link</title></item></channel></rss>');
  conferir(rss.length === 1 && rss[0].titulo === 'Novo & modelo' && rss[0].resumo === 'Texto em HTML' && rss[0].data === '2026-12-02' && rss[0].url === 'https://x.com/a', 'notícias: RSS lido (CDATA, entidades, tags e data; item sem link descartado)');
  const mapa = N.lerSitemap('<sitemapindex><sitemap><loc>https://x.com/s1.xml</loc></sitemap></sitemapindex>');
  const mapa2 = N.lerSitemap('<urlset><url><loc>https://x.com/news/a/</loc><lastmod>2026-12-01</lastmod></url><url><loc>https://x.com/b</loc></url></urlset>');
  conferir(mapa.indice[0] === 'https://x.com/s1.xml' && mapa2.paginas.length === 2 && mapa2.paginas[0].lastmod === '2026-12-01', 'notícias: sitemap e índice de sitemaps lidos');
  const pag = N.lerPagina('<title>t</title><meta property="og:title" content="Anúncio &amp; mais | Anthropic"><meta property="og:description" content="Resumo da página"><script type="application/ld+json">{"datePublished":"2026-11-20T08:00:00Z"}</script>');
  conferir(pag.titulo === 'Anúncio & mais' && pag.resumo === 'Resumo da página' && pag.data === '2026-11-20', 'notícias: título, resumo e data da página (og:* e JSON-LD)');
  const longo = N.limparTexto('Primeira frase completa aqui. ' + 'palavra '.repeat(80), 100);
  conferir(longo.length <= 101 && !/<|>/.test(longo), 'notícias: texto cortado no limite sem tags');
  const robots = 'User-agent: *\nDisallow: /studio-blog\nAllow: /studio-blog/ok\n\nUser-agent: Bot\nDisallow: /';
  conferir(!N.permitidoPeloRobots(robots, '/studio-blog/x') && N.permitidoPeloRobots(robots, '/studio-blog/ok') && N.permitidoPeloRobots(robots, '/blog/x') && !N.permitidoPeloRobots('User-agent: *\nDisallow: /', '/news'), 'notícias: robots.txt respeitado (regra mais específica vence)');
  conferir(NOTICIAS_FONTES.every((f) => /^https:\/\//.test(f.url) && (f.tipo === 'rss' || f.caminho)) && new Set(NOTICIAS_FONTES.map((f) => f.id)).size === NOTICIAS_FONTES.length, 'notícias: fontes com https, tipo e id únicos');
  conferir(NOTICIAS_FONTES.every((f) => logoDe(f.empresa)), 'notícias: toda fonte tem logo da empresa');

  // Tradução: escolha do modelo, leitura da resposta, validação.
  conferir(T.escolherModelo(['b', 'a'], ['a', 'b'], undefined) === 'a' && T.escolherModelo(['b'], ['a', 'b'], undefined) === 'b' && T.escolherModelo(['z'], ['a'], undefined) === null && T.escolherModelo(['a', 'b'], ['a'], 'b') === 'b', 'tradução: modelo escolhido pelo catálogo (env tem prioridade, nenhum = null)');
  conferir(JSON.stringify(T.ordemModelos(['c', 'a', 'b'], ['a', 'b', 'x'], undefined)) === '["a","b"]' && T.ordemModelos(['a', 'b'], ['a'], 'b')[0] === 'b', 'tradução: ordem dos modelos a tentar (só os do catálogo, NOTICIAS_MODELO primeiro)');
  const resp = T.lerResposta('<think>pensando</think>```json\n[{"id":"1","titulo":"Oi","resumo":""}]\n```');
  conferir(resp.length === 1 && resp[0].id === '1' && T.lerResposta('sem json').length === 0 && T.lerResposta('[quebrado').length === 0, 'tradução: resposta do modelo lida (cerca de código e <think>), lixo vira []');
  const orig = { titulo: 'Introducing a new model for developers', resumo: 'A longer summary that the model should translate faithfully.' };
  const bom = { titulo: 'Apresentando um novo modelo para desenvolvedores', resumo: 'Um resumo mais longo que o modelo deve traduzir fielmente.' };
  conferir(T.validarTraducao(orig, bom) !== null && T.validarTraducao(orig, { ...bom, titulo: orig.titulo }) === null && T.validarTraducao(orig, { ...bom, titulo: '' }) === null
    && T.validarTraducao(orig, { ...bom, resumo: '<b>x</b>' }) === null && T.validarTraducao(orig, { ...bom, titulo: 'x'.repeat(300) }) === null && T.validarTraducao({ ...orig, resumo: '' }, { ...bom, resumo: 'inventado' }) === null
    && T.validarTraducao({ ...orig, resumo: '' }, { ...bom, resumo: '' }) !== null, 'tradução: validação (não traduziu, vazio, tag, tamanho, resumo inventado)');
  const podado = T.podar([{ id: 'a', data: '2026-12-01' }, { id: 'b', data: '2020-01-01' }], new Date('2026-12-03'));
  conferir(podado.length === 1 && podado[0].id === 'a', `tradução: notícia com mais de ${NOTICIAS_GUARDAR_DIAS} dias sai do cache`);

  // Dados traduzidos (dados/noticias.json).
  const cache = lerJSON('dados/noticias.json', { itens: [] });
  const itens = cache.itens ?? [];
  const ids = itens.map((n) => n.id);
  const dominios = Object.fromEntries(NOTICIAS_FONTES.map((f) => [f.nome, new URL(f.url).hostname.split('.').slice(-2).join('.')]));
  const ruins = itens.filter((n) => !(n.id && /^https:\/\//.test(n.url) && /^\d{4}-\d{2}-\d{2}$/.test(n.data) && !Number.isNaN(new Date(n.data).getTime())
    && n.tituloPt && !/[<>]/.test(n.tituloPt + (n.resumoPt ?? '')) && n.tituloPt.length <= 260 && (n.resumoPt ?? '').length <= 700
    && (n.titulo.length <= 25 || n.tituloPt.trim().toLowerCase() !== n.titulo.trim().toLowerCase())
    && dominios[n.fonte] && new URL(n.url).hostname.endsWith(dominios[n.fonte]))).map((n) => n.id);
  conferir(!ruins.length, `notícias: ${itens.length} itens com id, URL https da fonte, data e tradução válidos ${ruins.slice(0, 3).join(' ')}`);
  conferir(new Set(ids).size === ids.length && itens.length <= NOTICIAS_MAX, 'notícias: ids únicos e no máximo ' + NOTICIAS_MAX);
  const st = lerJSON('dados/status.json', {});
  for (const id of ['noticias', 'traducao']) if (st[id] && !st[id].ok) console.log(`aviso ${id}: ${st[id].erro ?? 'falhou'} (não reprova: fica o que já estava traduzido)`);
  if (!process.env.NVIDIA_API_KEY && !itens.length) console.log('aviso notícias: nada traduzido ainda (falta NVIDIA_API_KEY); a página só aparece quando houver notícia traduzida');

  // Site: a página só existe em português, com o menu e o sitemap; sem notícia traduzida, não existe em lugar nenhum.
  const temPagina = existsSync(pub('noticias.html'));
  conferir(temPagina === itens.length > 0, `notícias: /noticias.html ${temPagina ? 'gerada' : 'ausente'} de acordo com os dados (${itens.length} itens)`);
  conferir(IDIOMAS.slice(1).every((i) => !existsSync(pub(`${i.pasta}/noticias.html`))), 'notícias: a página não existe nos outros 10 idiomas');
  const sitemap = readFileSync(pub('sitemap.xml'), 'utf8');
  conferir(sitemap.includes('/noticias.html') === temPagina && !/\/[a-z]{2}\/noticias/.test(sitemap), 'notícias: sitemap lista a página só em português');
  const menuPt = readFileSync(pub('index.html'), 'utf8').includes('href="/noticias.html"');
  const menuOutros = IDIOMAS.slice(1).filter((i) => readFileSync(pub(`${i.pasta}/index.html`), 'utf8').includes('noticias.html')).map((i) => i.codigo);
  conferir(menuPt === temPagina && !menuOutros.length, `notícias: item "Notícias" no menu só em português ${menuOutros.join(' ')}`);
  if (temPagina) {
    const h = readFileSync(pub('noticias.html'), 'utf8');
    const cartoes = h.match(/<li class="cartao noticia"/g)?.length ?? 0;
    const originais = [...h.matchAll(/<a href="(https:\/\/[^"]+)" rel="noopener">Ler no original<\/a>/g)].map((m) => m[1]);
    conferir(cartoes === itens.length && originais.length === itens.length && new Set(originais).size === originais.length, `notícias: ${cartoes} cartões, cada um com um link rel="noopener" para o original`);
    conferir(h.includes(NT.aviso.slice(0, 40)) && h.includes(NT.traduzido), 'notícias: aviso de tradução automática e de direitos de cada empresa');
    conferir(!h.includes('rel="alternate" hreflang') &&  /<html lang="pt-BR"/.test(h), 'notícias: sem hreflang de outros idiomas e lang pt-BR');
    conferir(/<img src="\/logos\/[a-z0-9]+\.svg"/.test(h) && h.includes('/assets/noticias.js') && existsSync(pub('assets/noticias.js')), 'notícias: logo das empresas e filtro (noticias.js)');
    conferir(readFileSync(pub('llms.txt'), 'utf8').includes('/noticias.html'), 'notícias: llms.txt aponta para a página');
    conferir(['instagram', 'lens', 'apple'].every((v) => readFileSync(pub(`${v}/index.html`), 'utf8').includes('/noticias.html')), 'notícias: item no menu dos 3 visuais (só em português)');
  }
}

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo ok');
process.exit(falhas ? 1 : 0);
