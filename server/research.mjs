/**
 * 联网检索权威资料：Europe PMC（PubMed 索引）优先，Crossref 兜底。
 * 都不需要额外 Key；结果只作为 AI 报告的参考资料，不直接当结论。
 */

const PLAN_BY_GAME = {
  'color-match': {
    label: 'visual attention and reaction time',
    wiki: 'Reaction_time',
    query: 'TITLE_ABS:"visual attention" AND TITLE_ABS:"reaction time"',
    must: ['attention', 'reaction'],
    fallback: { query: 'TITLE_ABS:"attention training"', must: ['attention', 'training'] },
  },
  'sliding-puzzle': {
    label: 'spatial ability and puzzle solving',
    wiki: 'Sliding_puzzle',
    query: 'TITLE_ABS:"spatial ability" AND TITLE_ABS:puzzle',
    must: ['spatial'],
    fallback: { query: 'TITLE_ABS:"spatial reasoning"', must: ['spatial', 'reasoning'] },
  },
  schulte: {
    label: 'Schulte table and attention training',
    wiki: 'Schulte_table',
    query: 'TITLE_ABS:"Schulte table"',
    must: ['schulte'],
    fallback: { query: 'TITLE_ABS:"attention training"', must: ['attention', 'training'] },
  },
  sudoku: {
    label: 'Sudoku and working memory',
    wiki: 'Sudoku',
    query: 'TITLE_ABS:Sudoku',
    must: ['sudoku'],
    fallback: {
      query: 'TITLE_ABS:"working memory" AND TITLE_ABS:puzzle',
      must: ['working memory', 'puzzle'],
    },
  },
  nonogram: {
    label: 'puzzle and spatial reasoning',
    wiki: 'Nonogram',
    query: 'TITLE_ABS:puzzle AND TITLE_ABS:"spatial reasoning"',
    must: ['puzzle', 'spatial'],
    fallback: { query: 'TITLE_ABS:"spatial reasoning"', must: ['spatial', 'reasoning'] },
  },
  'whack-a-mole': {
    label: 'reaction time and inhibitory control',
    wiki: 'Reaction_time',
    query: 'TITLE_ABS:"reaction time" AND TITLE_ABS:"inhibitory control"',
    must: ['reaction'],
    fallback: { query: 'TITLE_ABS:"reaction time"', must: ['reaction', 'time'] },
  },
  'attention-ball': {
    label: 'multiple object tracking',
    wiki: 'Multiple_object_tracking',
    query: 'TITLE_ABS:"multiple object tracking"',
    must: ['tracking'],
    fallback: { query: 'TITLE_ABS:"visual attention"', must: ['visual', 'attention'] },
  },
  'key-path': {
    label: 'spatial memory and navigation',
    wiki: 'Spatial_memory',
    query: 'TITLE_ABS:"spatial memory" AND TITLE_ABS:navigation',
    must: ['spatial', 'navigation'],
    fallback: { query: 'TITLE_ABS:"spatial memory"', must: ['spatial', 'memory'] },
  },
  'value-path': {
    label: 'mental arithmetic and working memory',
    wiki: 'Mental_arithmetic',
    query: 'TITLE_ABS:"mental arithmetic" AND TITLE_ABS:"working memory"',
    must: ['arithmetic', 'working memory'],
    fallback: { query: 'TITLE_ABS:"mental arithmetic"', must: ['mental', 'arithmetic'] },
  },
};

const DEFAULT_PLAN = {
  label: 'cognitive training and games',
  query: 'TITLE_ABS:"cognitive training" AND TITLE_ABS:games',
  must: ['cognitive', 'game'],
  fallback: { query: 'TITLE_ABS:"video games" AND TITLE_ABS:cognition', must: ['game', 'cognition'] },
};

const cache = new Map();
const CACHE_MS = 6 * 60 * 60 * 1000;
const MAX_REFERENCES = 6;

function stripTags(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeEntities(value) {
  return String(value ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function shortText(value, limit = 280) {
  const text = decodeEntities(stripTags(value));
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function uniquePlans(gameIds) {
  const plans = [];
  const seen = new Set();
  for (const gameId of Array.isArray(gameIds) ? gameIds : []) {
    const plan = PLAN_BY_GAME[String(gameId)];
    if (plan && !seen.has(plan.query)) {
      seen.add(plan.query);
      plans.push(plan);
    }
    if (plans.length >= 3) break;
  }
  if (plans.length === 0) plans.push(DEFAULT_PLAN);
  return plans;
}

function matches(item, must) {
  if (!must || must.length === 0) return true;
  const text = `${item.title ?? ''} ${item.snippet ?? ''}`.toLowerCase();
  return must.every((term) => text.includes(term.toLowerCase()));
}

function isJournalArticle(item) {
  const source = String(item.source ?? '').toUpperCase();
  if (source.includes('BOOK')) return false;
  return Boolean(item.journalTitle) || String(item.source ?? '').startsWith('Crossref');
}

const CLINICAL_TERMS = [
  'adhd',
  'attention deficit',
  'disorder',
  'patient',
  'clinical',
  'symptom',
  'therapy',
  'syndrome',
  'disease',
  'injury',
  'parkinson',
  'alzheimer',
  'autism',
];

/** 避免把休闲游戏分析引向临床人群；只按标题过滤，保留一般认知研究的摘要。 */
function isUsable(item) {
  if (!isJournalArticle(item)) return false;
  const title = String(item.title ?? '').toLowerCase();
  return !CLINICAL_TERMS.some((term) => title.includes(term));
}

async function getJson(url, timeoutMs = 9000) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'qiuqi/1.0 (mailto:qiuqi@example.com)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function europePmc(query) {
  const url =
    'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' +
    new URLSearchParams({
      query,
      format: 'json',
      pageSize: '2',
      resultType: 'core',
      sort: 'CITED desc',
    }).toString();
  const data = await getJson(url);
  const items = data?.resultList?.result ?? [];
  return items
    .filter((item) => item.title)
    .map((item) => {
      const doi = item.doi ? String(item.doi) : '';
      const pmid = item.pmid ? String(item.pmid) : '';
      return {
        title: decodeEntities(stripTags(item.title)),
        source: `Europe PMC · ${item.journalTitle ?? 'PubMed'}`,
        year: Number(item.pubYear) || null,
        authors: item.authorString ? String(item.authorString).slice(0, 120) : '',
        snippet: shortText(item.abstractText || item.title),
        url: doi
          ? `https://doi.org/${doi}`
          : pmid
            ? `https://europepmc.org/article/MED/${pmid}`
            : 'https://europepmc.org/',
        journalTitle: item.journalTitle ?? '',
        publisher: item.source ?? '',
      };
    });
}

async function crossref(query) {
  const plainQuery = query
    .replace(/TITLE_ABS:/gi, '')
    .replace(/["']/g, '')
    .replace(/\s+AND\s+/gi, ' ')
    .trim();
  const url =
    'https://api.crossref.org/works?' +
    new URLSearchParams({
      'query.bibliographic': plainQuery,
      rows: '2',
      filter: 'type:journal-article,has-abstract:true,from-pub-date:2000-01-01',
      select: 'DOI,title,container-title,issued,author,abstract,URL',
    }).toString();
  const data = await getJson(url);
  const items = data?.message?.items ?? [];
  return items
    .filter((item) => Array.isArray(item.title) && item.title[0])
    .map((item) => {
      const year = item.issued?.['date-parts']?.[0]?.[0] ?? null;
      const authors = Array.isArray(item.author)
        ? item.author
            .slice(0, 3)
            .map((author) => [author.given, author.family].filter(Boolean).join(' '))
            .join(', ')
        : '';
      return {
        title: decodeEntities(stripTags(item.title[0])),
        source: `Crossref · ${item['container-title']?.[0] ?? 'Journal article'}`,
        year: Number(year) || null,
        authors,
        snippet: shortText(item.abstract || item.title[0]),
        url: item.DOI ? `https://doi.org/${item.DOI}` : item.URL,
      };
    });
}

async function wikipedia(title) {
  const data = await getJson(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    8000,
  );
  if (!data?.extract) return null;
  return {
    title: decodeEntities(data.title ?? title),
    source: 'Wikipedia · 背景资料',
    year: null,
    authors: '',
    snippet: shortText(data.extract, 300),
    url:
      data.content_urls?.desktop?.page ??
      `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    journalTitle: 'Wikipedia',
    publisher: 'WIKIPEDIA',
  };
}

function dedupe(references) {  const seen = new Set();
  const result = [];
  for (const reference of references) {
    const key = (reference.url || reference.title).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(reference);
    if (result.length >= MAX_REFERENCES) break;
  }
  return result;
}

export async function fetchResearch(gameIds) {
  const plans = uniquePlans(gameIds);
  const references = [];

  for (const plan of plans) {
    const cached = cache.get(plan.query);
    if (cached && Date.now() - cached.at < CACHE_MS) {
      references.push(...cached.references);
      continue;
    }

    let items = [];
    try {
      items = (await europePmc(plan.query)).filter(
        (item) => isUsable(item) && matches(item, plan.must),
      );
    } catch {
      items = [];
    }
    if (items.length === 0) {
      try {
        items = (await crossref(plan.query)).filter(
          (item) => isUsable(item) && matches(item, plan.must),
        );
      } catch {
        items = [];
      }
    }
    if (items.length === 0 && plan.fallback) {
      try {
        items = (await europePmc(plan.fallback.query)).filter(
          (item) => isUsable(item) && matches(item, plan.fallback.must),
        );
      } catch {
        items = [];
      }
      if (items.length === 0) {
        try {
          items = (await crossref(plan.fallback.query)).filter(
            (item) => isUsable(item) && matches(item, plan.fallback.must),
          );
        } catch {
          items = [];
        }
      }
    }

    if (items.length === 0 && plan.wiki) {
      try {
        const wiki = await wikipedia(plan.wiki);
        if (wiki) items = [wiki];
      } catch {
        items = [];
      }
    }

    if (items.length > 0) {
      cache.set(plan.query, { at: Date.now(), references: items });
    }
    references.push(...items);
  }

  return {
    queries: plans.map((plan) => plan.label),
    fetchedAt: Date.now(),
    references: dedupe(references),
  };
}
