/**
 * 미루고 다시 묻기. '있는 것부터 쓰기'라고 답한 다음 할 일입니다.
 * 쓴 기간과 남은 양으로 다 쓸 무렵을 어림하고, 그 일주일 전을 다시 볼 날로 권합니다. 날짜는 사용자가 바꿀 수 있습니다.
 */
import { addDays, daysBetween, eventIcs, googleEventUrl } from './usage';
import type { Later } from './types';

/** 'most'는 줄어든 양이 너무 적어 속도를 알 수 없습니다. */
export type Left = 'little' | 'half' | 'most';
/** 남은 양 ÷ 쓴 양. 거의 다 쓴 것은 5분의 1이 남았다고 봅니다. */
const PER_USED = { little: 0.25, half: 1 };
/** 개봉일을 모를 때 고르는 답과 그때 쓰는 날 수 */
export const OPENED_ABOUT = [
  { days: 15, label: '이번 달' },
  { days: 45, label: '한두 달 전' },
  { days: 120, label: '석 달 넘었어요' },
] as const;

export type Plan = { /** 다시 볼 날 */ due: string; /** 다 쓸 무렵. 어림할 수 없으면 null */ empty: string | null; /** 권장 사용 기간이 먼저 끝나는지 */ capped: boolean };

export function planLater(today: string, usedDays: number, left: Left, until?: string): Plan {
  if (left === 'most' || usedDays < 7) return { due: addDays(today, 30), empty: null, capped: false };
  const pace = addDays(today, Math.max(1, Math.round(usedDays * PER_USED[left])));
  const capped = !!until && until < pace;
  const empty = capped ? until : pace;
  const due = addDays(empty, -7);
  return { due: due > today ? due : addDays(today, 1), empty, capped };
}

/** '2월 중순'. 어림한 날을 하루까지 맞는 것처럼 말하지 않습니다. */
export function roughly(ymd: string) {
  const [, m, d] = ymd.split('-').map(Number);
  return `${m}월 ${d <= 10 ? '초' : d <= 20 ? '중순' : '말'}`;
}
export const shortDate = (ymd: string) => {
  const [, m, d] = ymd.split('-').map(Number);
  return `${m}월 ${d}일`;
};
/** 다음 측정이 나와 있을 무렵 */
export function nextMeasure(weekStart: string, today: string) {
  const d = addDays(weekStart, 9);
  return d > today ? d : addDays(today, 7);
}
export const dueText = (due: string, today: string) => {
  const n = daysBetween(today, due);
  return n > 0 ? `${shortDate(due)}, ${n}일 뒤` : n === 0 ? '오늘 다시 볼 날이에요' : `${shortDate(due)}에 다시 보기로 했어요`;
};

const event = (l: Later, url: string) => ({
  uid: `later-${l.productId}-${l.due}`,
  day: l.due,
  title: `${l.name}, 사도 될까요?`,
  detail: `그때의 AI 답으로 다시 확인해 보세요. ${url}`,
});
export const laterIcs = (l: Later, url: string) => eventIcs({ ...event(l, url), alarm: 'PT9H' });
export const laterGoogleUrl = (l: Later, url: string) => googleEventUrl(event(l, url));
