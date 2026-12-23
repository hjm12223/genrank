/**
 * GenRank에서 한 주치 데이터를 받아 data/catalog.json을 만듭니다.
 *
 *   npm run sync            # 최신 완료 주를 받음
 *   npm run sync -- --force # 이미 같은 주여도 다시 받음
 *   npm run sync -- --offline # API를 부르지 않고 data/.cache의 가장 최근 주로 다시 만듦 (한도 0건)
 *
 * 키는 .env.local의 GENRANK_API_KEY에서만 읽습니다. 브라우저 코드에서 이 파일을 import하지 마세요.
 * 한도 사용량: /runs 1건 + 순위 8건 + 질문 slug 수(질문 하나가 1건으로 계산됨, 현재 28개) = 약 37건.
 * 받은 응답은 data/.cache/<주>/에 저장합니다. 중간에 멈춰도 다시 실행하면 받은 것은 건너뛰고 남은 것만 요청합니다.
 * 시작 전에 남은 한도를 확인해서 모자라면 아무것도 요청하지 않고 멈춥니다.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_QUESTION_SLUGS, CATEGORIES, questionCategory } from '../lib/config';
import { splitRankings } from '../lib/recommend';
import { excerpt, isVerbatim } from '../lib/excerpt';
import type { Catalog, Category, Discovery, Product, QuestionPick, QuoteFile, RankPick } from '../lib/types';

const BASE = 'https://www.genrank.com/api/v2';
const GAP_MS = 7000;
const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'data/catalog.json');
const QUOTES = resolve(ROOT, 'public/quotes');

if (existsSync(resolve(ROOT, '.env.local'))) process.loadEnvFile(resolve(ROOT, '.env.local'));
const KEY = process.env.GENRANK_API_KEY;
const OFFLINE = process.argv.includes('--offline');
if (!KEY && !OFFLINE) {
  console.error('GENRANK_API_KEY가 없습니다. .env.local에 GENRANK_API_KEY=grk_... 를 넣어 주세요.');
  process.exit(1);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let lastCall = 0;
/** 마지막 응답의 X-Quota-Remaining (오늘 남은 한도) */
let quotaLeft: number | null = null;

const kst = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' });

class QuotaError extends Error {}

async function api<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(BASE + path);
  url.searchParams.set('language', 'ko');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  for (let attempt = 0; attempt < 5; attempt++) {
    const wait = lastCall + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    const res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(60_000) }).catch((e: unknown) => {
      console.warn(`  연결 실패, 다시 시도합니다: ${e instanceof Error ? e.message : e}`);
      return null;
    });
    if (!res) continue;
    const q = res.headers.get('X-Quota-Remaining');
    if (q != null) quotaLeft = Number(q);
    if (res.status === 429 || res.status === 503) {
      const body = (await res.json().catch(() => ({}))) as {
        code?: string;
        retry_at?: string;
        remaining?: { day?: number; month?: number };
      };
      if (body.code === 'QUOTA_EXCEEDED') {
        throw new QuotaError(
          `한도를 다 썼습니다 (오늘 남은 ${body.remaining?.day ?? 0}건, 이번 달 남은 ${body.remaining?.month ?? '?'}건).` +
            (body.retry_at ? ` ${kst(body.retry_at)} 이후에 다시 실행하세요.` : '') +
            '\n지금까지 받은 응답은 data/.cache에 남아 있어서, 다시 실행하면 남은 것만 요청합니다.',
        );
      }
      const sec = Number(res.headers.get('Retry-After') ?? 60);
      console.warn(`  ${res.status}: ${sec}초 기다립니다`);
      await sleep(sec * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${url.pathname}: ${await res.text()}`);
    console.log(`  GET ${url.pathname}${q != null ? ` (오늘 남은 한도 ${q})` : ''}`);
    return (await res.json()) as T;
  }
  throw new Error(`여러 번 재시도했지만 실패했습니다: ${url.pathname}`);
}

// ---- 응답 캐시: 한 번 받은 응답은 다시 요청하지 않습니다 ----
let cacheDir = '';
const cachePath = (name: string) => resolve(cacheDir, name.replace(/[^a-z0-9-]/gi, '_') + '.json');
const cached = <T>(name: string): T | null =>
  existsSync(cachePath(name)) ? (JSON.parse(readFileSync(cachePath(name), 'utf8')) as T) : null;
const store = (name: string, v: unknown) => writeFileSync(cachePath(name), JSON.stringify(v));

// ---- 데이터 정리 규칙 ----
type Overrides = {
  exclude: { id?: string; name?: string; namePattern?: string; category?: Category; reason: string }[];
  rename: { id?: string; name?: string; to: string }[];
  questionFilters: Record<string, { keepNamePattern?: string; dropNamePattern?: string }>;
};
const overrides = JSON.parse(readFileSync(resolve(ROOT, 'data/overrides.json'), 'utf8')) as Overrides;
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

function excluded(id: string, name: string, category: Category) {
  return overrides.exclude.find(
    (r) =>
      (!r.category || r.category === category) &&
      ((r.id && r.id === id) ||
        (r.name && norm(r.name) === norm(name)) ||
        (r.namePattern && new RegExp(r.namePattern, 'i').test(name))),
  );
}
function displayName(id: string, name: string) {
  const r = overrides.rename.find((r) => (r.id && r.id === id) || (r.name && norm(r.name) === norm(name)));
  return r ? r.to : name;
}
function questionKeeps(slug: string, name: string) {
  const f = overrides.questionFilters[slug];
  if (!f) return true;
  if (f.dropNamePattern && new RegExp(f.dropNamePattern, 'i').test(name)) return false;
  if (f.keepNamePattern && !new RegExp(f.keepNamePattern, 'i').test(name)) return false;
  return true;
}

// ---- API 응답 형식 (docs.md 기준, 쓰는 항목만) ----
type RunsRes = { runs: { week_start: string; scope: string; status: string }[] };
type RankingsRes = {
  week_start: string;
  rankings: { id: string; slug?: string; name: string; rank: number; previous_rank: number | null }[];
};
type ResultsRes = {
  results: {
    question: { slug: string; text: string; status: string };
    week_start: string;
    models: { model_id: string; name: string }[];
    responses: {
      model_id: string;
      status: string;
      response_text?: string;
      entities: { id: string; slug?: string; name: string; rank?: number }[];
    }[];
    cells_4w?: { cells: { entity_id: string; mentions: number }[] };
    entities: { id: string; name: string }[];
  }[];
  missing: string[];
};

async function main() {
  const force = process.argv.includes('--force');

  let week: string;
  if (OFFLINE) {
    const dirs = existsSync(resolve(ROOT, 'data/.cache')) ? readdirSync(resolve(ROOT, 'data/.cache')).sort() : [];
    if (!dirs.length) throw new Error('data/.cache에 받아 둔 주가 없습니다. 먼저 온라인으로 sync를 실행하세요.');
    week = dirs[dirs.length - 1];
    console.log(`1) 오프라인: data/.cache/${week}에서 다시 만듭니다 (API 호출 없음)`);
  } else {
    console.log('1) 완료된 주 확인');
    const runs = await api<RunsRes>('/runs', { weeks: '2' });
    const done = runs.runs
      .filter((r) => r.scope === 'national' && r.status === 'completed')
      .sort((a, b) => b.week_start.localeCompare(a.week_start))[0];
    if (!done) throw new Error('완료된 주가 없습니다.');
    week = done.week_start;
  }
  if (!force && !OFFLINE && existsSync(OUT)) {
    const prev = JSON.parse(readFileSync(OUT, 'utf8')) as Catalog;
    if (prev.weekStart === week && !prev.sample) {
      console.log(`이미 ${week} 주 데이터입니다. 다시 받으려면 --force를 붙이세요.`);
      return;
    }
  }
  console.log(`  기준 주: ${week}`);

  cacheDir = resolve(ROOT, 'data/.cache', week);
  mkdirSync(cacheDir, { recursive: true });
  const rankTodo = CATEGORIES.filter((c) => !cached(`rank-${c.genrank}`));
  const slugTodo = ALL_QUESTION_SLUGS.filter((s) => !cached(`q-${s}`));
  const need = rankTodo.length + slugTodo.length;
  console.log(`  이번 실행에 필요한 한도: ${need}건 (순위 ${rankTodo.length}, 질문 ${slugTodo.length}) / 오늘 남은 한도: ${quotaLeft ?? '알 수 없음'}`);
  if (OFFLINE && need > 0) {
    throw new Error(`오프라인 모드인데 캐시에 없는 항목이 ${need}개 있습니다. 온라인으로 sync를 실행하세요.`);
  }
  if (quotaLeft != null && quotaLeft < need) {
    throw new QuotaError(
      `오늘 남은 한도(${quotaLeft}건)가 필요한 한도(${need}건)보다 적어서 요청하지 않고 멈춥니다. 한도는 매일 0시(한국 시간)에 다시 채워집니다.`,
    );
  }

  const products: Record<string, Product> = {};
  const dropped: string[] = [];
  const addProduct = (id: string, name: string, category: Category, slug?: string) => {
    const hit = excluded(id, name, category);
    if (hit) {
      dropped.push(`[${category}] ${name} — ${hit.reason}`);
      return false;
    }
    products[id] ??= { id, name: displayName(id, name), category, slug };
    if (slug && !products[id].slug) products[id].slug = slug;
    return true;
  };

  console.log('2) 분야 순위 (핫한, 새로 뜬)');
  const hot = {} as Record<Category, RankPick[]>;
  const rising = {} as Record<Category, RankPick[]>;
  const ranks: NonNullable<Catalog['ranks']> = {};
  const rankSet = {} as Record<Category, Set<string>>;
  for (const c of CATEGORIES) {
    const key = `rank-${c.genrank}`;
    let res = cached<RankingsRes>(key);
    if (!res) {
      res = await api<RankingsRes>(`/categories/products-beauty-${c.genrank}/rankings`, { limit: '100', week });
      store(key, res);
    }
    const rows = res.rankings
      .filter((r) => addProduct(r.id, r.name, c.id, r.slug))
      .map((r) => ({ productId: r.id, rank: r.rank, previousRank: r.previous_rank }));
    for (const r of rows) ranks[r.productId] ??= { rank: r.rank, previousRank: r.previousRank };
    rankSet[c.id] = new Set(rows.map((r) => r.productId));
    const split = splitRankings(rows);
    hot[c.id] = split.hot;
    rising[c.id] = split.rising;
  }

  console.log('3) 질문 결과 (맞춤, 가성비)');
  const questions: Record<string, QuestionPick> = {};
  const quotes: Record<string, QuoteFile> = {};
  const modelIds: string[] = [];
  const modelNames: string[] = [];
  /** 상위 15개로 자르기 전, 질문마다 제품별로 꼽은 AI 수 (발견 계산용) */
  const full: Record<string, { category: Category; aiTotal: number; counts: Map<string, number> }> = {};
  for (let i = 0; i < slugTodo.length; i += 10) {
    const slugs = slugTodo.slice(i, i + 10);
    const res = await api<ResultsRes>('/questions/results', { slugs: slugs.join(',') });
    if (res.missing?.length) console.warn(`  없는 질문: ${res.missing.join(', ')}`);
    for (const r of res.results) store(`q-${r.question.slug}`, r);
  }
  {
    const all = ALL_QUESTION_SLUGS.map((s) => cached<ResultsRes['results'][number]>(`q-${s}`));
    const res = { results: all.filter((r): r is ResultsRes['results'][number] => !!r) };
    if (res.results.length < ALL_QUESTION_SLUGS.length)
      console.warn(`  결과가 없는 질문 ${ALL_QUESTION_SLUGS.length - res.results.length}개는 '안내 문구'로 나옵니다.`);
    for (const r of res.results) {
      const slug = r.question.slug;
      const category = questionCategory(slug);
      if (r.question.status !== 'active') console.warn(`  은퇴한 질문: ${slug}`);
      const ok = r.responses.filter((x) => x.status === 'ok');
      const modelIndex = (id: string) => {
        if (!modelIds.includes(id)) {
          modelIds.push(id);
          modelNames.push(r.models.find((m) => m.model_id === id)?.name ?? id);
        }
        return modelIds.indexOf(id);
      };
      const models = new Map<string, Set<string>>();
      for (const resp of ok) {
        for (const e of resp.entities) {
          if (!questionKeeps(slug, e.name) || !addProduct(e.id, e.name, category, e.slug)) continue;
          if (!models.has(e.id)) models.set(e.id, new Set());
          models.get(e.id)!.add(resp.model_id);
        }
      }
      const mentions = new Map<string, number>();
      for (const cell of r.cells_4w?.cells ?? [])
        mentions.set(cell.entity_id, (mentions.get(cell.entity_id) ?? 0) + cell.mentions);
      const aiTotal = new Set(ok.map((x) => x.model_id)).size;
      full[slug] = { category, aiTotal, counts: new Map([...models].map(([id, set]) => [id, set.size])) };
      questions[slug] = {
        slug,
        text: r.question.text,
        items: [...models.entries()]
          .map(([productId, set]) => ({
            productId,
            aiCount: set.size,
            aiTotal,
            mentions4w: mentions.get(productId) ?? 0,
            by: [...set].map(modelIndex).sort((a, b) => a - b),
          }))
          .sort((a, b) => b.aiCount - a.aiCount || b.mentions4w - a.mentions4w)
          .slice(0, 15),
      };
      quotes[slug] = quotesFor(slug, week, ok, questions[slug], modelIndex);
    }
  }

  const used0 = new Set<string>();
  console.log('4) 이번 주 발견 계산');
  const discoveries = findDiscoveries(full, rankSet, Object.fromEntries(Object.values(questions).map((q) => [q.slug, q.text])));
  for (const list of Object.values(discoveries)) for (const d of list) used0.add(d.productId);

  // 쓰이지 않는 제품은 빼서 파일을 작게 유지합니다.
  const used = new Set([
    ...used0,
    ...Object.values(questions).flatMap((q) => q.items.map((i) => i.productId)),
    ...Object.values(hot).flat().map((r) => r.productId),
    ...Object.values(rising).flat().map((r) => r.productId),
  ]);
  for (const id of Object.keys(products)) if (!used.has(id)) delete products[id];
  for (const id of Object.keys(ranks)) if (!used.has(id)) delete ranks[id];

  const catalog: Catalog = { weekStart: week, models: modelNames, products, questions, hot, rising, ranks, discoveries };
  writeFileSync(OUT, JSON.stringify(catalog, null, 2) + '\n');
  mkdirSync(QUOTES, { recursive: true });
  for (const [slug, file] of Object.entries(quotes)) writeFileSync(resolve(QUOTES, `${slug}.json`), JSON.stringify(file) + '\n');
  const rows = Object.values(quotes).flatMap((f) => Object.values(f.picks).flat());
  console.log(`\n원문 문장: ${rows.length}개 중 ${rows.filter((r) => r.q).length}개를 찾음 (public/quotes)`);

  console.log(`\n저장: data/catalog.json (${Object.keys(products).length}개 제품, ${Object.keys(questions).length}개 질문)`);
  if (dropped.length) console.log(`\n제외한 항목:\n  ${[...new Set(dropped)].join('\n  ')}`);
  console.log('\n4) 눈으로 확인할 상위 후보 (이상한 이름이 있으면 data/overrides.json에 추가 후 다시 실행)');
  const n = (id: string) => products[id]?.name ?? id;
  for (const c of CATEGORIES) {
    console.log(`  [${c.label}] 핫한: ${hot[c.id].slice(0, 3).map((r) => n(r.productId)).join(', ') || '-'}`);
    console.log(`  [${c.label}] 새로 뜬: ${rising[c.id].slice(0, 3).map((r) => n(r.productId)).join(', ') || '-'}`);
  }
  for (const q of Object.values(questions))
    console.log(`  ${q.slug}: ${q.items.filter((i) => i.aiCount >= 2).slice(0, 3).map((i) => n(i.productId)).join(', ') || '-'}`);
}

/** 제품마다 꼽은 AI를 모두 적고, 원문에서 그 제품을 말한 문장을 붙입니다. 문장을 못 찾아도 AI 수는 줄지 않습니다. */
function quotesFor(
  slug: string,
  week: string,
  responses: ResultsRes['results'][number]['responses'],
  question: QuestionPick,
  modelIndex: (id: string) => number,
): QuoteFile {
  const picks: QuoteFile['picks'] = {};
  for (const { productId } of question.items) {
    picks[productId] = [];
    for (const r of responses) {
      const e = r.entities.find((x) => x.id === productId);
      if (!e) continue;
      const text = r.response_text ?? '';
      const others = r.entities.filter((x) => x.id !== productId).map((x) => x.name);
      const found = excerpt(text, [...new Set([e.name, displayName(e.id, e.name)])], others);
      if (found && !isVerbatim(found.q, text)) throw new Error(`원문에 없는 문장입니다: ${slug} ${e.name}: ${found.q}`);
      const ranks = r.entities.map((x) => x.rank).sort((a, b) => (a ?? 0) - (b ?? 0));
      const tidy = ranks.every((n, i) => n === i + 1);
      picks[productId].push({ m: modelIndex(r.model_id), rank: tidy ? (e.rank ?? null) : null, q: found?.q ?? null, ...(found?.shared ? { shared: true } : {}) });
    }
  }
  return { week, slug, picks };
}

/**
 * 전체 답변에서 '이 서비스가 아니면 알기 어려운 사실'을 종류마다 최대 3개 고릅니다.
 * 모두 같은 주, 같은 종류의 질문끼리만 견줍니다.
 */
function findDiscoveries(
  full: Record<string, { category: Category; aiTotal: number; counts: Map<string, number> }>,
  rankSet: Record<Category, Set<string>>,
  texts: Record<string, string>,
): Record<Category, Discovery[]> {
  // 질문이 묻는 제품 모양. 둘 다 적혀 있는데 서로 다르면(파운데이션과 쿠션, 워터와 오일) 견주지 않습니다.
  const FORMS = ['파운데이션', '쿠션', '오일', '워터', '폼', '젤', '밤', '틴트', '립스틱', '마스카라', '아이라이너', '선스틱', '패드', '앰플'];
  const forms = (slug: string) => FORMS.filter((f) => texts[slug]?.includes(f));
  const sameForm = (a: string, b: string) => {
    const fa = forms(a);
    const fb = forms(b);
    return !fa.length || !fb.length || fa.some((f) => fb.includes(f));
  };
  const out = {} as Record<Category, Discovery[]>;
  for (const c of CATEGORIES) {
    const qs = Object.entries(full).filter(([, q]) => q.category === c.id && q.aiTotal >= 3);
    const list: Discovery[] = [];
    const taken = new Set<string>();

    // 1) 순위 밖인데 AI 여럿이 꼽은 제품
    let hidden: Discovery | null = null;
    for (const [slug, q] of qs)
      for (const [id, n] of q.counts)
        if (n >= 3 && !rankSet[c.id]?.has(id) && (!hidden || (hidden.kind === 'hidden' && n > hidden.q.aiCount)))
          hidden = { kind: 'hidden', productId: id, q: { slug, aiCount: n, aiTotal: q.aiTotal } };
    if (hidden) {
      list.push(hidden);
      taken.add(hidden.productId);
    }

    // 2) 한 질문에서는 여럿이 꼽았는데 다른 질문에서는 아무도 말하지 않은 제품
    let split: Extract<Discovery, { kind: 'split' }> | null = null;
    let splitShared = 0;
    for (const [sa, qa] of qs)
      for (const [sb, qb] of qs) {
        if (sa === sb || !sameForm(sa, sb)) continue;
        // 두 질문에 함께 나온 제품이 2개 이상일 때만 견줍니다. 워터와 오일처럼 애초에 다른 제품을 묻는 질문은 빼기 위해서예요.
        const shared = [...qa.counts.keys()].filter((id) => qb.counts.has(id)).length;
        if (shared < 2) continue;
        for (const [id, n] of qa.counts) {
          if (n < 4 || qb.counts.has(id) || taken.has(id)) continue;
          // 겹치는 제품이 많은(=서로 비슷한 것을 묻는) 질문 쌍을 먼저, 그다음 AI가 많이 꼽은 제품을 고릅니다.
          const better = !split || shared > splitShared || (shared === splitShared && n > split.a.aiCount);
          if (better) {
            split = { kind: 'split', productId: id, a: { slug: sa, aiCount: n, aiTotal: qa.aiTotal }, b: { slug: sb, aiTotal: qb.aiTotal } };
            splitShared = shared;
          }
        }
      }
    if (split) {
      list.push(split);
      taken.add(split.productId);
    }

    // 3) 여러 질문에서 고르게 꼽힌 제품
    if (qs.length >= 3) {
      const hits = new Map<string, string[]>();
      for (const [slug, q] of qs) for (const [id, n] of q.counts) if (n >= 2) hits.set(id, [...(hits.get(id) ?? []), slug]);
      const best = [...hits].filter(([id]) => !taken.has(id)).sort((a, b) => b[1].length - a[1].length)[0];
      if (best && best[1].length >= 2)
        list.push({ kind: 'broad', productId: best[0], hits: best[1].length, total: qs.length, slugs: best[1] });
    }
    out[c.id] = list;
  }
  return out;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
