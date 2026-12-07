// Artificial Analysis: Intelligence Index, índices por área (finanças, jurídico, saúde...),
// custo por tarefa, preço e velocidade. Endpoint grátis da API
// V2 (/api/v2/language/models/free), com chave (AA_API_KEY); citação obrigatória no
// site. Sem chave a fonte é pulada. O endpoint grátis não traz os benchmarks
// avulsos (HLE, Terminal-Bench, GPQA, contexto longo); o legado /api/v2/data/* saiu
// do ar em 04/11/2026.
// A API lista cada modo ("(Max)", "(Xhigh)") como um modelo; fica o melhor por chave.

import { buscar, chave, empresa } from '../util.mjs';

export const ID = 'artificialanalysis';
export const PRECISA_CHAVE = 'AA_API_KEY';
const URL_API = 'https://artificialanalysis.ai/api/v2/language/models/free';

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

export function converter(j) {
  const porChave = new Map();
  for (const m of j.data ?? []) {
    const e = m.evaluations ?? {};
    // Performance v3 (a AA zera `performance` em 10/12/2026): média de velocidade e de tempo até o 1º token.
    // Enquanto o campo antigo existir, serve de reserva (mediana). O tempo de resposta total não tem equivalente na v3.
    const p = m.performance ?? {};
    const p3 = m.performance_v3 ?? {};
    const x = {
      origem: m.slug ?? m.id,
      chave: chave(m.name ?? m.slug),
      nome: String(m.name ?? m.slug).replace(/\s*\([^)]*\)\s*/g, ' ').trim(),
      empresa: empresa(m.model_creator?.name ?? m.model_creator?.slug),
      lancamento: m.release_date ?? null,
      inteligencia: num(e.artificial_analysis_intelligence_index),
      precoEntrada: num(m.pricing?.price_1m_input_tokens),
      precoSaida: num(m.pricing?.price_1m_output_tokens),
      velocidade: num(p3.mean_output_tokens_per_second) ?? num(p.median_output_tokens_per_second),
      ttft: num(p3.mean_time_to_first_token_seconds) ?? num(p.median_time_to_first_token_seconds),
      tempoFim: num(p.median_end_to_end_response_time_seconds),
      precoCache: num(m.pricing?.price_1m_cache_hit_tokens),
      custoTarefa: num(m.artificial_analysis_intelligence_index_cost?.cost_per_task?.total_cost),
      custoIndice: num(m.artificial_analysis_intelligence_index_cost?.total_cost),
      financas: num(e.artificial_analysis_finance_and_accounting_index),
      estrategia: num(e.artificial_analysis_strategy_and_ops_index),
      juridico: num(e.artificial_analysis_legal_index),
      saude: num(e.artificial_analysis_healthcare_and_medical_index),
      engenharia: num(e.artificial_analysis_engineering_index),
      economia: num(e.artificial_analysis_economics_index),
    };
    const atual = porChave.get(x.chave);
    if (!atual || (x.inteligencia ?? -1) > (atual.inteligencia ?? -1)) porChave.set(x.chave, x);
  }
  return [...porChave.values()];
}

// Paginado (200 por página); o limite grátis é de 100 pedidos por dia.
export async function coletar() {
  const data = [];
  for (let pagina = 1; pagina <= 50; pagina++) {
    const r = await buscar(`${URL_API}?page=${pagina}`, { headers: { 'x-api-key': process.env.AA_API_KEY } });
    const j = await r.json();
    data.push(...(j.data ?? []));
    if (!j.pagination?.has_more) break;
  }
  const modelos = converter({ data });
  if (modelos.length < 10) throw new Error(`Artificial Analysis devolveu só ${modelos.length} modelos`);
  return { modelos };
}
