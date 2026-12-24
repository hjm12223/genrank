/**
 * GenRank.com API 호출. 이 서비스가 쓰는 네 경로가 모두 여기 있습니다.
 *
 *   GET https://www.genrank.com/api/v2/runs                         측정이 끝난 주
 *   GET https://www.genrank.com/api/v2/categories/{분야}/rankings    분야 순위
 *   GET https://www.genrank.com/api/v2/questions/results            질문별 AI 답변
 *   GET https://www.genrank.com/api/v2/questions/{질문}/results?week  지난 주의 AI 답변
 *
 * scripts/sync.ts가 불러 data/catalog.json과 public/quotes를 만듭니다.
 * 키(GENRANK_API_KEY)를 쓰므로 서버와 스크립트에서만 부르고, 브라우저 코드에서 import하지 마세요.
 */
/** 요청 사이에 쉬는 시간 */
const GAP_MS = 7000;

// ---- API 응답 형식 (docs.md 기준, 쓰는 항목만) ----
export type RunsRes = { runs: { week_start: string; scope: string; status: string }[] };
export type RankingsRes = {
  week_start: string;
  rankings: { id: string; slug?: string; name: string; rank: number; previous_rank: number | null }[];
};
export type ResultsRes = {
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

/** 최근 몇 주의 측정 상태 */
export const getRuns = (weeks: number) =>
  get<RunsRes>('https://www.genrank.com/api/v2/runs', { weeks: String(weeks) });

/** 분야 순위. category 예: products-beauty-suncare */
export const getRankings = (category: string, week: string) =>
  get<RankingsRes>(`https://www.genrank.com/api/v2/categories/${category}/rankings`, { limit: '100', week });

/** 질문별 AI 답변. 한 번에 10개까지 */
export const getQuestionResults = (slugs: string[]) =>
  get<ResultsRes>('https://www.genrank.com/api/v2/questions/results', { slugs: slugs.join(',') });

/** 지난 주의 AI 답변. 그 주에 재지 않은 질문이면 null */
export const getQuestionWeek = (slug: string, week: string) =>
  get<ResultsRes['results'][number]>(`https://www.genrank.com/api/v2/questions/${slug}/results`, { week }).catch((e: unknown) => {
    if (e instanceof Error && e.message.startsWith('404 ')) return null;
    throw e;
  });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let lastCall = 0;
/** 마지막 응답의 X-Quota-Remaining (오늘 남은 한도) */
let left: number | null = null;
export const quotaLeft = () => left;

const kst = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' });

export class QuotaError extends Error {}

async function get<T>(address: string, params: Record<string, string>): Promise<T> {
  const url = new URL(address);
  url.searchParams.set('language', 'ko');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  for (let attempt = 0; attempt < 5; attempt++) {
    const wait = lastCall + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` }, signal: AbortSignal.timeout(60_000) }).catch((e: unknown) => {
      console.warn(`  연결 실패, 다시 시도합니다: ${e instanceof Error ? e.message : e}`);
      return null;
    });
    if (!res) continue;
    const q = res.headers.get('X-Quota-Remaining');
    if (q != null) left = Number(q);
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
