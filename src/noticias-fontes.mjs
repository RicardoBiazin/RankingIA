// Fontes das notícias (página /noticias.html, só em português): páginas oficiais das empresas de IA.
// `empresa` usa o mesmo nome de src/logos.mjs (para o logo). `tipo`:
//  - 'rss': feed RSS 2.0 da empresa;
//  - 'sitemap': sem feed; lê o sitemap, pega as páginas sob `caminho` e lê og:title / og:description / data da página.
// Antes de ler, a coleta confere o robots.txt de cada domínio. Meta (robots.txt veda tudo) e as empresas sem feed
// (Qwen, DeepSeek, Moonshot, Z.ai, xAI) ficam de fora por enquanto: para incluir, é só acrescentar uma linha aqui.

export const NOTICIAS_FONTES = [
  { id: 'openai', empresa: 'OpenAI', nome: 'OpenAI', tipo: 'rss', url: 'https://openai.com/news/rss.xml', max: 10 },
  { id: 'anthropic', empresa: 'Anthropic', nome: 'Anthropic', tipo: 'sitemap', url: 'https://www.anthropic.com/sitemap.xml', caminho: '/news/', max: 8 },
  { id: 'deepmind', empresa: 'Google', nome: 'Google DeepMind', tipo: 'rss', url: 'https://deepmind.google/blog/rss.xml', max: 6 },
  { id: 'google-ai', empresa: 'Google', nome: 'Google AI', tipo: 'rss', url: 'https://blog.google/technology/ai/rss/', max: 8 },
  { id: 'mistral', empresa: 'Mistral', nome: 'Mistral AI', tipo: 'sitemap', url: 'https://mistral.ai/sitemap-index.xml', caminho: '/news/', max: 8 },
  { id: 'nvidia', empresa: 'NVIDIA', nome: 'NVIDIA', tipo: 'rss', url: 'https://blogs.nvidia.com/blog/category/generative-ai/feed/', max: 6 },
  { id: 'microsoft', empresa: 'Microsoft', nome: 'Microsoft AI', tipo: 'rss', url: 'https://www.microsoft.com/en-us/ai/blog/feed/', max: 5 },
  { id: 'aws', empresa: 'Amazon', nome: 'AWS Machine Learning', tipo: 'rss', url: 'https://aws.amazon.com/blogs/machine-learning/feed/', max: 4 },
  { id: 'cohere', empresa: 'Cohere', nome: 'Cohere', tipo: 'sitemap', url: 'https://cohere.com/sitemap.xml', caminho: '/blog/', max: 5 },
];

export const NOTICIAS_JANELA_DIAS = 60; // só notícias dos últimos 60 dias
export const NOTICIAS_GUARDAR_DIAS = 90; // dados/noticias.json guarda até 90 dias
export const NOTICIAS_MAX = 200;
export const NOTICIAS_UA = 'RankingIA-noticias (+https://rankingia.biazin.com.br)';
