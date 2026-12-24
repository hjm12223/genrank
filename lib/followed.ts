/**
 * 'AI 말대로 샀더라면': 같은 AI에게 같은 질문을 주마다 물어, 맨 먼저 꼽은 제품을 매번 샀다면 무엇이 쌓였는지 셉니다.
 * 실제 구매 기록이 아니라 GenRank.com의 지난 답으로 해 본 가정입니다. 개수를 부풀리지 않으려고 이렇게 셉니다.
 *   - 이미 산 제품이거나 이름이 거의 같은 제품이면 다시 사지 않습니다.
 *   - 공동 1번 가운데 이미 산 것이 있으면 사지 않습니다.
 *   - 순서를 알 수 없는 주에는 사지 않습니다.
 */
import raw from '@/data/followed.json';
import { checkPurchase, sameLine, type CheckResult } from './check';
import { questionCategory } from './config';
import type { Catalog, Category, Followed, SavedItem } from './types';

export const followed = raw as Followed;
export type Run = Followed['runs'][number];
/** new: 새로 삼, have: 이미 있음, unknown: 맨 먼저 꼽은 제품을 알 수 없음 */
export type Step = { week: string; kind: 'new' | 'have' | 'unknown'; name: string | null; /** 지금까지 쌓인 수 */ total: number };

const key = (s: string) => s.toLowerCase().replace(/\s+/g, '');
const same = (a: string, b: string) => key(a) === key(b) || sameLine(a, b);

export function follow(run: Run, weeks = followed.weeks): { steps: Step[]; bought: { name: string; week: string }[] } {
  const bought: { name: string; week: string }[] = [];
  const steps = run.first.map((names, i): Step => {
    const week = weeks[i];
    if (!names.length) return { week, kind: 'unknown', name: null, total: bought.length };
    const mine = bought.find((b) => names.some((n) => same(b.name, n)));
    if (mine) return { week, kind: 'have', name: mine.name, total: bought.length };
    bought.push({ name: names[0], week });
    return { week, kind: 'new', name: names[0], total: bought.length };
  });
  return { steps, bought };
}

export const findRun = (slug: string, ai: string) => followed.runs.find((r) => r.slug === slug && r.ai === ai);
export const questions = [...new Set(followed.runs.map((r) => r.slug))];
export const ais = [...new Set(followed.runs.map((r) => r.ai))];

/** 쌓인 이름을 이번 주 제품 목록에서 찾습니다. 같은 이름이 없으면 이름이 거의 같은 것을 씁니다. 그것도 없으면 판정할 수 없습니다. */
export function toProduct(catalog: Catalog, name: string, category: Category) {
  const list = Object.values(catalog.products).filter((p) => p.category === category);
  return list.find((p) => key(p.name) === key(name)) ?? list.find((p) => sameLine(p.name, name));
}

/** 마지막으로 산 것을, 앞서 산 것마다 하나씩 가졌다고 보고 지금 규칙으로 판정합니다. */
export function lastAgainst(catalog: Catalog, run: Run): { name: string; category: Category; rows: { name: string; result: CheckResult | null }[] } | null {
  const { bought } = follow(run);
  const last = bought.at(-1);
  if (!last || bought.length < 2) return null;
  const category = questionCategory(run.slug);
  const item = toProduct(catalog, last.name, category);
  return {
    name: last.name,
    category,
    rows: bought.slice(0, -1).map(({ name }) => {
      const p = toProduct(catalog, name, category);
      if (!item || !p) return { name, result: null };
      const own: SavedItem = { productId: p.id, name: p.name, category: p.category, status: 'own', savedAt: '' };
      return { name, result: checkPurchase(catalog, { productId: item.id, name: item.name, category: item.category }, [own], null) };
    }),
  };
}

/** 모든 질문과 AI를 따라 했을 때의 요약. 화면의 예가 특별한 것인지 함께 알립니다. */
export const summary = (() => {
  const counts = followed.runs.map((r) => follow(r).bought.length);
  return { runs: counts.length, average: counts.reduce((a, b) => a + b, 0) / counts.length, three: counts.filter((n) => n >= 3).length, one: counts.filter((n) => n === 1).length };
})();

export const unitOf = (c: Category) => (c === 'cream' ? '통' : '개');
/** 한 질문에서 AI마다 쌓인 수. 많은 순 */
export const bySlug = (slug: string) =>
  followed.runs.filter((r) => r.slug === slug).map((r) => ({ ai: r.ai, n: follow(r).bought.length })).sort((a, b) => b.n - a.n);

/** 첫 화면의 예: 모든 주가 확인되고, 쌓인 것마다 분명한 답이 나오는 것 가운데 가장 많이 쌓인 것. 이번 주에 새 제품이 나온 것을 먼저 봅니다. */
export function headline(catalog: Catalog): { start: { slug: string; ai: string }; other?: { slug: string; ai: string } } {
  const all = followed.runs.map((run) => ({ run, ...follow(run) }));
  const known = all.filter((x) => x.steps.every((s) => s.kind !== 'unknown'));
  const clear = known.filter((x) => lastAgainst(catalog, x.run)?.rows.every((r) => r.result && r.result.verdict !== 'unsure'));
  const score = (x: (typeof all)[number]) => x.bought.length * 2 + (x.steps.at(-1)!.kind === 'new' ? 1 : 0);
  const { run } = (clear.length ? clear : all).sort((a, b) => score(b) - score(a))[0];
  const still = known.filter((x) => x.bought.length === 1);
  const same = still.find((x) => x.run.ai === run.ai && questionCategory(x.run.slug) === questionCategory(run.slug)) ?? still[0];
  const at = ({ slug, ai }: Run) => ({ slug, ai });
  return { start: at(run), other: same && at(same.run) };
}
