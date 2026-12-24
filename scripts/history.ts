/**
 * 최근 8번의 측정에서 제품이 질문마다 어느 AI에게 꼽혔는지 모읍니다.
 *
 *   data/history.json  모든 제품의 기록. 새 주가 나오면 한 주만 더합니다 (화면에서는 읽지 않음)
 *   data/stay.json     화면이 읽는 작은 파일: 이번 주 제품의 기록과, 'AI 몇 곳이 꼽으면 다음 주에도 남는지'
 *   data/followed.json  AI마다 질문마다 맨 먼저 꼽은 제품을 주별로 적은 파일. 'AI 말대로 샀더라면'(lib/followed.ts)이 읽습니다
 *
 * 추천이 바뀐 것과 측정 방식이 바뀐 것을 섞지 않으려고 이렇게 셉니다.
 *   - 8번 모두 잰 AI만 셉니다. 중간에 들어오거나 빠지거나 모델이 바뀐 AI는 뺍니다.
 *   - 두 주를 견줄 때는 두 주 모두 답한 AI만 봅니다.
 *   - 표시 이름이 같은 제품은 하나로 셉니다. 표기가 많이 다르면 따로 세므로, 남은 비율은 실제보다 조금 낮을 수 있습니다.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_QUESTION_SLUGS, VALUE_SLUGS, questionCategory } from '../lib/config';
import { getQuestionWeek, type ResultsRes } from '../lib/genrank-api';
import { addDays } from '../lib/usage';
import type { Catalog, Followed, Stay, StayRate } from '../lib/types';
import { displayName, excluded, norm, questionKeeps } from './clean';

const ROOT = resolve(import.meta.dirname, '..');
const FULL = resolve(ROOT, 'data/history.json');
const SMALL = resolve(ROOT, 'data/stay.json');
const FOLLOWED = resolve(ROOT, 'data/followed.json');
export const WEEKS = 8;

type Week = Record<string, { /** 답한 AI (비트) */ ok: number; /** 제품 이름 → 꼽은 AI (비트) */ picks: Record<string, number>; /** AI 순번 → 답에서 맨 먼저 꼽은 제품. 순서가 없으면 빠짐 */ first?: Record<number, string[]> }>;
type History = { models: string[]; names?: Record<string, string>; weeks: Record<string, Week> };

const bits = (n: number) => n.toString(2).replace(/0/g, '').length;

function readWeek(models: string[], names: Record<string, string>, rows: (ResultsRes['results'][number] | null)[]): Week {
  const out: Week = {};
  for (const r of rows) {
    if (!r?.responses) continue;
    const slug = r.question.slug;
    const row = (out[slug] = { ok: 0, picks: {} as Record<string, number>, first: {} as Record<number, string[]> });
    for (const m of r.models) names[m.model_id] = m.name;
    for (const a of r.responses) {
      if (a.status !== 'ok') continue;
      if (!models.includes(a.model_id)) models.push(a.model_id);
      const bit = 1 << models.indexOf(a.model_id);
      row.ok |= bit;
      for (const e of a.entities) {
        if (!questionKeeps(slug, e.name) || excluded(e.id, e.name, questionCategory(slug))) continue;
        const key = norm(displayName(e.id, e.name));
        row.picks[key] = (row.picks[key] ?? 0) | bit;
        if (e.rank === 1) (row.first[models.indexOf(a.model_id)] ??= []).push(displayName(e.id, e.name));
      }
    }
  }
  return out;
}

/** gap번 뒤 측정에서도 AI 1곳 이상이 꼽은 비율을, 처음에 꼽은 AI 수(1곳, 2곳, 3곳 이상)로 나눠 셉니다. */
export function stayRates(history: History, weeks: string[], steady: number, gap: number): StayRate[] {
  const rates: StayRate[] = [1, 2, 3].map((ai) => ({ ai, from: 0, stayed: 0 }));
  for (let i = 0; i + gap < weeks.length; i++) {
    const [a, b] = [history.weeks[weeks[i]], history.weeks[weeks[i + gap]]];
    for (const [slug, now] of Object.entries(a)) {
      const next = b[slug];
      if (!next) continue;
      const same = now.ok & next.ok & steady;
      for (const [name, mask] of Object.entries(now.picks)) {
        const n = bits(mask & same);
        if (!n) continue;
        const rate = rates[Math.min(n, 3) - 1];
        rate.from++;
        if ((next.picks[name] ?? 0) & same) rate.stayed++;
      }
    }
  }
  return rates;
}

export async function updateHistory(catalog: Catalog, offline: boolean) {
  const old: History = existsSync(FULL) ? JSON.parse(readFileSync(FULL, 'utf8')) : { models: [], weeks: {} };
  const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(catalog.weekStart, -7 * (WEEKS - 1 - i)));
  const history: History = { models: old.models, names: old.names ?? {}, weeks: {} };
  for (const week of weeks) {
    if (old.weeks[week] && week !== catalog.weekStart && Object.values(old.weeks[week]).every((q) => q.first)) {
      history.weeks[week] = old.weeks[week];
      continue;
    }
    const dir = resolve(ROOT, 'data/.cache', week);
    mkdirSync(dir, { recursive: true });
    const rows: (ResultsRes['results'][number] | null)[] = [];
    for (const slug of ALL_QUESTION_SLUGS) {
      const file = resolve(dir, `q-${slug}.json`);
      if (existsSync(file)) rows.push(JSON.parse(readFileSync(file, 'utf8')));
      else if (offline) throw new Error(`${week} 주의 ${slug} 답변이 캐시에 없습니다. 온라인으로 sync를 실행하세요.`);
      else {
        const r = await getQuestionWeek(slug, week);
        writeFileSync(file, JSON.stringify(r));
        rows.push(r);
      }
    }
    history.weeks[week] = readWeek(history.models, history.names!, rows);
  }

  // 한 번도 빠지지 않고 잰 AI
  const steady = weeks.reduce((m, w) => m & Object.values(history.weeks[w]).reduce((n, q) => n | q.ok, 0), ~0);
  const products: Stay['products'] = {};
  for (const q of Object.values(catalog.questions)) {
    products[q.slug] = {};
    for (const { productId } of q.items) {
      const name = norm(catalog.products[productId].name);
      products[q.slug][productId] = weeks.map((w) => {
        const row = history.weeks[w][q.slug];
        return row ? (row.picks[name] ?? 0) & steady : -1;
      });
    }
  }
  const stay: Stay = {
    weeks,
    models: history.models.filter((_, i) => steady & (1 << i)),
    next: stayRates(history, weeks, steady, 1),
    last: stayRates(history, weeks, steady, WEEKS - 1),
    products,
  };
  const price = new Set(Object.values(VALUE_SLUGS));
  // 크림을 묻는 질문에 세럼이 섞여 나오기도 해서, 다른 종류로 분류된 제품은 뺍니다
  const kind = new Map(Object.values(catalog.products).map((p) => [norm(p.name), p.category]));
  const fits = (slug: string) => (name: string) => (kind.get(norm(name)) ?? questionCategory(slug)) === questionCategory(slug);
  const followed: Followed = {
    weeks,
    runs: Object.values(catalog.questions)
      .filter((q) => !price.has(q.slug))
      .flatMap((q) =>
        history.models.flatMap((id, i) =>
          steady & (1 << i) ? [{ slug: q.slug, ai: history.names![id] ?? id, first: weeks.map((w) => history.weeks[w][q.slug]?.first?.[i]?.filter(fits(q.slug)) ?? []) }] : [],
        ),
      ),
  };
  writeFileSync(FOLLOWED, JSON.stringify(followed) + '\n');
  writeFileSync(FULL, JSON.stringify(history) + '\n');
  writeFileSync(SMALL, JSON.stringify(stay) + '\n');
  console.log(`  ${weeks[0]}~${catalog.weekStart}, 같은 AI ${stay.models.length}곳`);
  for (const r of stay.next) console.log(`  AI ${r.ai}곳${r.ai === 3 ? ' 이상' : ''}: 다음 주에도 ${r.stayed}/${r.from} (${Math.round((100 * r.stayed) / r.from)}%)`);
  return stay;
}
