// Traduz para português do Brasil as notícias novas de dados/brutos/noticias.json e guarda o resultado em
// dados/noticias.json (cache versionado: cada notícia é traduzida uma vez só). Usa a API da NVIDIA NIM
// (gratuita, chave NVIDIA_API_KEY). Sem chave, sem modelo ou com a API fora do ar: não derruba nada, só
// registra em dados/status.json (chave "traducao") e mantém o que já estava traduzido.
// Notícia sem tradução não é publicada. Uso: node scripts/traduzir-noticias.mjs

import { pathToFileURL } from 'node:url';
import { carregarEnv, gravarJSON, lerJSON } from './util.mjs';
import { NOTICIAS_GUARDAR_DIAS, NOTICIAS_MAX } from '../src/noticias-fontes.mjs';

export const BASE = () => (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');
// Modelos preferidos, do melhor para o mais simples. Os da NIM somem sem aviso: usa-se o primeiro que o catálogo
// (GET /v1/models) ainda listar. NOTICIAS_MODELO (env) tem prioridade.
// O catálogo lista modelos que não respondem (404 ou tempo esgotado), então a ordem vale pelo que foi medido em 03/12/2026
// (tradução de 2 notícias): nemotron-3-ultra 5 s, nemotron-3.5-super 12 s, kimi 25 s; os outros não respondiam.
export const MODELOS_PREFERIDOS = [
  'nvidia/nemotron-3-ultra-550b-a55b',
  'moonshotai/kimi-k3.1-pro',
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'mistralai/mistral-large-4-1t-a52b',
  'z-ai/glm-5.3-flash',
  'google/gemma-3-12b-it',
];
const LOTE = 8;
const MAX_NOVAS_POR_RODADA = 60;

/** Modelos a tentar, em ordem: o de NOTICIAS_MODELO primeiro, depois os preferidos que o catálogo lista. */
export const ordemModelos = (disponiveis, preferidos = MODELOS_PREFERIDOS, escolhido = process.env.NOTICIAS_MODELO) =>
  [...new Set([escolhido, ...preferidos].filter(Boolean))].filter((m) => disponiveis.includes(m));

export const escolherModelo = (disponiveis, preferidos = MODELOS_PREFERIDOS, escolhido = process.env.NOTICIAS_MODELO) =>
  [escolhido, ...preferidos].filter(Boolean).find((m) => disponiveis.includes(m)) ?? null;

export const SISTEMA = `Você é tradutor profissional de inglês para português do Brasil. Traduz títulos e resumos de notícias de empresas de inteligência artificial.
Regras: traduza fielmente, sem acrescentar, resumir nem opinar; mantenha nomes de produtos, modelos, empresas e siglas (ex.: GPT-5, Claude, Gemini, API, GPU) como no original; use tom jornalístico neutro; se o resumo vier vazio, devolva vazio.
Responda SOMENTE com um array JSON, sem texto antes ou depois e sem cercas de código, no formato [{"id":"...","titulo":"...","resumo":"..."}], um objeto por notícia recebida, com o mesmo id.`;

export const montarMensagens = (lote) => [
  { role: 'system', content: SISTEMA },
  { role: 'user', content: JSON.stringify(lote.map((n) => ({ id: n.id, titulo: n.titulo, resumo: n.resumo }))) },
];

/** Extrai o array JSON da resposta do modelo (tolera cerca de código e bloco <think>). Devolve [] se não achar. */
export function lerResposta(texto) {
  let t = String(texto ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```(?:json)?/gi, '');
  const a = t.indexOf('['), b = t.lastIndexOf(']');
  if (a < 0 || b <= a) return [];
  try {
    const r = JSON.parse(t.slice(a, b + 1));
    return Array.isArray(r) ? r.filter((x) => x && typeof x === 'object') : [];
  } catch { return []; }
}

const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A tradução serve? Devolve { titulo, resumo } limpos ou null. */
export function validarTraducao(original, trad) {
  if (!trad || typeof trad.titulo !== 'string' || typeof trad.resumo !== 'string') return null;
  const titulo = trad.titulo.replace(/\s+/g, ' ').trim();
  const resumo = trad.resumo.replace(/\s+/g, ' ').trim();
  if (!titulo || titulo.length > 260 || /[<>]/.test(titulo)) return null;
  if (original.titulo.length > 25 && igual(titulo, original.titulo)) return null; // não traduziu
  if (original.resumo) {
    if (!resumo || resumo.length > 700 || /[<>]/.test(resumo)) return null;
    if (original.resumo.length > 25 && igual(resumo, original.resumo)) return null;
  } else if (resumo) return null;
  return { titulo, resumo };
}

/** Descarta o que passou de NOTICIAS_GUARDAR_DIAS e limita a NOTICIAS_MAX (as mais recentes). */
export function podar(itens, hoje = new Date()) {
  return itens
    .filter((i) => (hoje - new Date(i.data + 'T12:00:00Z')) / 864e5 <= NOTICIAS_GUARDAR_DIAS)
    .sort((a, b) => b.data.localeCompare(a.data) || a.id.localeCompare(b.id))
    .slice(0, NOTICIAS_MAX);
}

async function chamar(chave, modelo, lote) {
  const r = await fetch(`${BASE()}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${chave}` },
    body: JSON.stringify({ model: modelo, messages: montarMensagens(lote), temperature: 0.2, max_tokens: 4096, stream: false }),
    signal: AbortSignal.timeout(90000),
  });
  if (!r.ok) throw new Error(`tradução -> HTTP ${r.status}`);
  const j = await r.json();
  return lerResposta(j.choices?.[0]?.message?.content);
}

/** Traduz `novas`; devolve { feitas: Map(id → {titulo, resumo}), erro }. Item que falha no lote é tentado sozinho. */
export async function traduzir(chave, modelo, novas) {
  const feitas = new Map();
  let erro = null;
  const rodar = async (lote) => {
    const porId = new Map(novas.map((n) => [n.id, n]));
    try {
      for (const t of await chamar(chave, modelo, lote)) {
        const o = porId.get(t.id);
        const v = o && lote.includes(o) ? validarTraducao(o, t) : null;
        if (v) feitas.set(o.id, v);
      }
    } catch (e) { erro = String(e.message ?? e).slice(0, 200); }
  };
  for (let i = 0; i < novas.length; i += LOTE) await rodar(novas.slice(i, i + LOTE));
  for (const n of novas) if (!feitas.has(n.id) && !erro) await rodar([n]); // segunda chance, uma a uma
  return { feitas, erro };
}

async function principal() {
  carregarEnv();
  const status = lerJSON('dados/status.json', {});
  const bruto = lerJSON('dados/brutos/noticias.json', { itens: [] });
  const cache = lerJSON('dados/noticias.json', { itens: [] });
  const tentativa = new Date().toISOString();
  const registrar = (s) => { status.traducao = { ...(status.traducao ?? {}), ...s, tentativa }; gravarJSON('dados/status.json', status); };

  const conhecidos = new Set(cache.itens.map((i) => i.id));
  const novas = bruto.itens.filter((i) => !conhecidos.has(i.id)).slice(0, MAX_NOVAS_POR_RODADA);
  let itens = cache.itens;
  let modelo = cache.modelo ?? null, erro = null, feitas = new Map();

  if (!novas.length) {
    console.log('traducao: nada novo para traduzir');
  } else if (!process.env.NVIDIA_API_KEY) {
    erro = 'sem NVIDIA_API_KEY';
    console.log(`--    traducao: ${erro}, ${novas.length} notícia(s) ficam sem tradução`);
  } else {
    try {
      const r = await fetch(`${BASE()}/models`, { headers: { Authorization: `Bearer ${process.env.NVIDIA_API_KEY}` }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`catálogo de modelos -> HTTP ${r.status}`);
      const disponiveis = (await r.json()).data?.map((m) => m.id) ?? [];
      const ordem = ordemModelos(disponiveis);
      if (!ordem.length) throw new Error('nenhum modelo preferido no catálogo da NIM');
      for (const m of ordem) { // modelo que não responde (404, tempo esgotado): tenta o próximo
        modelo = m;
        ({ feitas, erro } = await traduzir(process.env.NVIDIA_API_KEY, m, novas));
        console.log(`traducao: ${feitas.size}/${novas.length} traduzidas com ${m}${erro ? ` (${erro})` : ''}`);
        if (feitas.size || !erro) break;
      }
    } catch (e) {
      erro = String(e.message ?? e).slice(0, 200);
      console.log(`FALHA traducao: ${erro}`);
    }
  }

  if (feitas.size) {
    const agora = new Date().toISOString();
    itens = [...itens, ...novas.filter((n) => feitas.has(n.id)).map((n) => ({
      id: n.id, empresa: n.empresa, fonte: n.fonte, url: n.url, data: n.data,
      titulo: n.titulo, resumo: n.resumo, tituloPt: feitas.get(n.id).titulo, resumoPt: feitas.get(n.id).resumo,
      traduzidoEm: agora, modelo,
    }))];
  }
  itens = podar(itens);
  const pendentes = novas.length - feitas.size;
  gravarJSON('dados/noticias.json', { atualizadoEm: new Date().toISOString().slice(0, 10), modelo, itens });
  registrar({ ok: !erro && !pendentes, modelo, traduzidas: feitas.size, pendentes, erro: erro ?? (pendentes ? `${pendentes} sem tradução válida` : null) });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((e) => { console.log(`FALHA traducao: ${e.message}`); }); // nunca derruba o npm run atualizar
}
