// Moldura comum das páginas: cabeçalho com versão, menu, moeda, idioma e tema;
// rodapé com as fontes. Cada página existe em todos os idiomas (src/i18n.mjs).

import { esc } from '../scripts/util.mjs';
import { FONTES } from './pesos.mjs';
import { PERFIL } from './perfil.mjs';
import { MOEDAS } from './moedas.mjs';
import { IDIOMAS } from './i18n.mjs';
import { seletorVisual } from './temas.mjs';

export const SITE = 'https://rankingia.biazin.com.br';

export const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#2a78d6"/><rect x="7" y="17" width="4.5" height="8" rx="1.5" fill="#fff"/><rect x="13.75" y="8" width="4.5" height="17" rx="1.5" fill="#fff"/><rect x="20.5" y="13" width="4.5" height="12" rx="1.5" fill="#fff"/></svg>';
export const SOL_LUA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

export const MENU = [['/', 'nav.ranking'], ['/graficos.html', 'nav.graficos'], ['/comparar.html', 'nav.comparar'], ['/metodologia.html', 'nav.metodologia']];

/** Itens do menu no idioma: os 4 de sempre e, só no português e havendo notícias traduzidas, "Notícias" (página que só existe em pt-BR). */
export const menuItens = (idioma, t, comNoticias = false) => [
  ...MENU.map(([href, chave]) => ({ href, chave, rotulo: t(chave) })),
  ...(idioma.i === 0 && comNoticias ? [{ href: '/noticias.html', chave: 'nav.noticias', rotulo: 'Notícias' }] : []),
];

/** Beacon do Cloudflare Web Analytics (sem cookies); vazio se `PERFIL.cloudflareToken` estiver vazio. */
export const beaconCloudflare = () => (PERFIL.cloudflareToken ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${PERFIL.cloudflareToken}"}'></script>\n` : '');

/** Imagem de compartilhamento (1200x630): og-pt.png em português, og.png (inglês) nos demais idiomas. */
export const imagemSocial = (idioma) => {
  const pt = idioma.codigo === 'pt-BR';
  const img = `${SITE}/${pt ? 'og-pt.png' : 'og.png'}`;
  const alt = esc(pt ? 'RankingIA: ranking de modelos de IA com preços e benchmarks, atualizado todo dia' : 'RankingIA: AI model ranking with prices and benchmarks, updated every day');
  return `<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${img}">
<meta name="twitter:image:alt" content="${alt}">
`;
};

// Prefixo de URL do idioma: '' para o português, '/en' etc.
export const prefixo = (idioma) => (idioma.pasta ? '/' + idioma.pasta : '');

export function formatos(idioma) {
  const loc = idioma.locale;
  return {
    data: (iso) => iso ? new Date(iso.slice(0, 10) + 'T12:00:00Z').toLocaleDateString(loc, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }) : '—',
    dataHora: (iso) => iso ? new Date(iso).toLocaleString(loc, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '—',
    nf: (v, casas = 1) => v == null ? '—' : Number(v).toLocaleString(loc, { minimumFractionDigits: casas, maximumFractionDigits: casas }),
  };
}

// parte: 'rodape' devolve só os parágrafos do rodapé (para os visuais de src/temas.mjs).
// idiomaUnico: página que só existe em um idioma (ex.: notícias em pt-BR): sem hreflang dos outros e o
// seletor de idioma leva à inicial de cada idioma, não a uma página que não existe.
export function pagina({ idioma, t, rel, titulo, descricao, conteudo, scripts = [], versao, dados, noindex = false, jsonLd = null, corpo = '', parte = '', idiomaUnico = false }) {
  const pre = prefixo(idioma);
  const { data, dataHora } = formatos(idioma);
  const url = (i, r = rel) => SITE + prefixo(i) + r;
  const nav = menuItens(idioma, t, dados.temNoticias).map(({ href, rotulo }) => `<a href="${pre}${href}"${href === rel ? ' aria-current="page"' : ''}>${esc(rotulo)}</a>`).join('');
  const idiomas = IDIOMAS.map((i) => `<li><a href="${prefixo(i)}${idiomaUnico && i !== idioma ? '/' : rel}" hreflang="${i.codigo}" lang="${i.codigo}"${i === idioma ? ' aria-current="true"' : ''}>${esc(i.nome)}</a></li>`).join('');
  const alternativos = idiomaUnico ? '' : IDIOMAS.map((i) => `<link rel="alternate" hreflang="${i.codigo}" href="${url(i)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${url(IDIOMAS[0])}">`;

  const partes = [];
  for (const [id, f] of Object.entries(dados.fontes)) {
    if (!f.coletadoEm || id === 'cambio') continue;
    let extra = '';
    if (id === 'livebench' && f.release) extra = ` (${t('rodape.release', { d: data(f.release) })})`;
    if (id === 'lmarena' && f.datas?.texto) extra = ` (${t('rodape.placar', { d: data(f.datas.texto) })})`;
    partes.push(`<a href="${FONTES[id].url}" rel="noopener">${esc(FONTES[id].nome)}</a>${extra}`);
  }
  const falhas = Object.entries(dados.fontes).filter(([, f]) => !f.ok && f.coletadoEm).map(([id, f]) => t('rodape.falha', { f: FONTES[id].nome, d: dataHora(f.coletadoEm) }));
  const usaAA = dados.fontes.artificialanalysis?.coletadoEm;
  const taxas = dados.cambio?.taxas;
  const cambio = taxas ? t('rodape.cambio', {
    l: '<a href="https://frankfurter.dev/" rel="noopener">Frankfurter</a>',
    d: data(dados.cambio.data),
    lista: 'US$ 1 = ' + MOEDAS.filter((m) => taxas[m.codigo]).map((m) => `${m.simbolo} ${taxas[m.codigo].toLocaleString(idioma.locale, { maximumFractionDigits: 4 })}`).join(' · '),
  }) : '';
  const arq = idioma.pasta || 'pt';
  const rodapeHtml = `<p>${t('rodape.dados')}: ${partes.join(' · ')}. ${t('rodape.atualizado', { d: dataHora(dados.geradoEm) })}${usaAA ? ' ' + t('rodape.aa', { l: '<a href="https://artificialanalysis.ai/" rel="noopener">Artificial Analysis</a>' }) : ''}</p>
<p class="autonomo">${t('rodape.autonomo')}</p>
${cambio ? `<p>${cambio}</p>\n` : ''}${falhas.length ? `<p class="fontes-falha">${falhas.map(esc).join('. ')}.</p>\n` : ''}<p>RankingIA v${esc(versao)} · ${t('rodape.feito')} <a href="https://biazin.com.br/">${esc(PERFIL.nome)}</a> · <a href="https://github.com/RicardoBiazin/RankingIA" rel="noopener">${t('rodape.codigo')}</a> · <a href="${pre}/metodologia.html">${t('rodape.como')}</a> · <a href="https://github.com/RicardoBiazin/RankingIA/blob/main/CODE_OF_CONDUCT.md" rel="noopener">${t('rodape.conduta')}</a></p>
<p><a href="https://www.netlify.com" rel="noopener">This site is powered by Netlify</a></p>`;
  if (parte === 'rodape') return rodapeHtml;

  return `<!doctype html>
<html lang="${idioma.codigo}"${idioma.dir ? ` dir="${idioma.dir}"` : ''}${taxas ? ` data-cambio="${esc(JSON.stringify(taxas))}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${url(idioma)}">
${alternativos ? alternativos + '\n' : ''}${noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta property="og:type" content="website">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:url" content="${url(idioma)}">
<meta property="og:locale" content="${idioma.og}">
${idiomaUnico ? '' : IDIOMAS.filter((i) => i !== idioma).map((i) => `<meta property="og:locale:alternate" content="${i.og}">`).join('\n')}
<meta property="og:site_name" content="RankingIA">
${imagemSocial(idioma)}<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(descricao)}">
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>\n` : ''}<meta name="theme-color" content="#2a78d6">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/estilo.css?v=${versao}">
<script src="/assets/t-${arq}.js?v=${versao}"></script>
<script src="/assets/tema.js?v=${versao}"></script>
<script src="/assets/visual-cedo.js?v=${versao}"></script>
<script src="/assets/moeda.js?v=${versao}"></script>
</head>
<body${corpo ? ' ' + corpo : ''}>
<header class="topo">
<div class="conteudo">
<a class="marca" href="${pre}/">${LOGO}RankingIA</a>
<span class="versao" title="${esc(t('versao.titulo'))}">v${esc(versao)}</span>
<nav class="menu" aria-label="${esc(t('nav.principal'))}">${nav}</nav>
<label class="oculto" for="moeda">${esc(t('moeda.titulo'))}</label>
<select id="moeda" class="moeda" title="${esc(t('moeda.titulo'))}">${MOEDAS.map((m) => `<option value="${m.codigo}" data-curto="${esc(m.simbolo)}" data-longo="${esc(`${m.simbolo} · ${m.nome}`)}">${esc(m.simbolo)}</option>`).join('')}</select>
<details class="idiomas"><summary title="${esc(t('idioma.titulo'))}" aria-label="${esc(t('idioma.titulo'))}">${esc(idioma.curto)}</summary><ul>${idiomas}</ul></details>
${seletorVisual(idioma, t, 'padrao', rel)}
<button class="tema" type="button" id="tema" title="${esc(t('tema.titulo'))}" aria-label="${esc(t('tema.titulo'))}">${SOL_LUA}</button>
</div>
</header>
<main class="conteudo">
${conteudo}
</main>
<footer class="rodape">
<div class="conteudo">
${rodapeHtml}
</div>
</footer>
<script src="/assets/visual.js?v=${versao}"></script>
${scripts.map((s) => `<script src="${s}?v=${versao}"></script>`).join('\n')}
${beaconCloudflare()}</body>
</html>
`;
}
