/** 최근 8번의 측정 기록(data/stay.json)을 읽는 함수. 자료는 scripts/history.ts가 만듭니다. */
import raw from '@/data/stay.json';
import type { Stay, StayRate } from './types';

export const stay = raw as Stay;
export const bits = (n: number) => n.toString(2).replace(/0/g, '').length;
export const percent = (r: StayRate) => Math.round((100 * r.stayed) / r.from);

const record = (slug: string, id: string) => stay.products[slug]?.[id];

/** 주마다 이 제품을 꼽은 AI 수. 재지 않은 주는 null */
export function weekly(slug: string, id: string): (number | null)[] | null {
  return record(slug, id)?.map((m) => (m < 0 ? null : bits(m))) ?? null;
}
/** 주마다 두 제품을 함께 꼽은 AI 수. 이번 주 판정이 한 번만 나온 것인지 봅니다. */
export function weeklyBoth(slug: string, a: string, b: string): (number | null)[] | null {
  const [x, y] = [record(slug, a), record(slug, b)];
  return x && y ? x.map((m, i) => (m < 0 || y[i] < 0 ? null : bits(m & y[i]))) : null;
}
export const seen = (weeks: (number | null)[]) => ({ hit: weeks.filter((n) => !!n).length, of: weeks.filter((n) => n !== null).length });

/** 이번 주에 이만큼 꼽힌 제품들이 다음 측정에도 남은 비율. 8번 모두 잰 AI만 셉니다. */
export function rateFor(slug: string, id: string): StayRate | null {
  const now = weekly(slug, id)?.at(-1);
  return now ? stay.next[Math.min(now, 3) - 1] : null;
}
