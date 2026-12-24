/**
 * 개봉일로 남은 사용 기간을 계산하고 달력 일정을 만듭니다.
 * 날짜는 모두 'YYYY-MM-DD' 글자로 다룹니다. toISOString()은 한국 시간 0~9시에 어제가 되므로 쓰지 않습니다.
 */
import type { SavedItem } from './types';

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const fmt = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

/** 사용하는 사람의 시계 기준 오늘 */
export const todayLocal = (now = new Date()) => fmt(now.getFullYear(), now.getMonth() + 1, now.getDate());

/** 없는 날짜(2월 30일 등)와 다른 형식은 null */
export function parseYmd(s: unknown): [number, number, number] | null {
  const m = typeof s === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2000 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? [y, mo, d] : null;
}
const utc = (ymd: string) => {
  const [y, m, d] = parseYmd(ymd)!;
  return Date.UTC(y, m - 1, d);
};
export function addDays(ymd: string, n: number) {
  const t = new Date(utc(ymd) + n * 864e5);
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 864e5);
/** 1월 31일 + 1개월은 2월 마지막 날 */
export function addMonths(ymd: string, n: number) {
  const [y, m, d] = parseYmd(ymd)!;
  const total = y * 12 + (m - 1) + n;
  const [ny, nm] = [Math.floor(total / 12), (total % 12) + 1];
  return fmt(ny, nm, Math.min(d, new Date(Date.UTC(ny, nm, 0)).getUTCDate()));
}

export const MONTH_OPTIONS = [3, 6, 9, 12, 18, 24, 36];
export const isMonths = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 60;
/** 용기 표시를 모를 때 쓰는 참고값. 마스카라 3개월만 FDA와 AAD에서 확인했습니다. */
export const defaultMonths = (item: { name: string }) => (/카라|mascara/i.test(item.name) ? 3 : 12);

export const SOON_DAYS = 30;
export type Usage = { until: string; daysLeft: number; state: 'ok' | 'soon' | 'over'; months: number; /** 용기 표시를 고르지 않아 참고값으로 계산했는지 */ guessed: boolean };

/** 개봉일이 없거나 잘못됐거나 미래면 null. 마지막 날은 0일 남음, 다음 날부터 지남. */
export function usage(item: Pick<SavedItem, 'name' | 'openedAt' | 'months'>, today: string): Usage | null {
  if (!parseYmd(item.openedAt) || !parseYmd(today) || item.openedAt! > today) return null;
  const guessed = !isMonths(item.months);
  const months = guessed ? defaultMonths(item) : item.months!;
  const until = addMonths(item.openedAt!, months);
  const daysLeft = Math.round((utc(until) - utc(today)) / 864e5);
  return { until, daysLeft, months, guessed, state: daysLeft < 0 ? 'over' : daysLeft <= SOON_DAYS ? 'soon' : 'ok' };
}

export const dateText = (ymd: string) => {
  const [y, m, d] = parseYmd(ymd)!;
  return `${y}년 ${m}월 ${d}일`;
};
export function usageText(u: Usage) {
  if (u.state === 'over') return `권장 기간이 ${-u.daysLeft}일 지났어요`;
  if (u.daysLeft === 0) return '오늘이 권장 기간 마지막 날이에요';
  return u.daysLeft > 60 ? `약 ${Math.floor(u.daysLeft / 30.4)}개월 남았어요` : `${u.daysLeft}일 남았어요`;
}

/* ---------- 달력 ---------- */
const compact = (ymd: string) => ymd.replace(/-/g, '');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** 한 줄은 75바이트까지. 한글 중간에서 자르지 않습니다. */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) {
      out.push(cur);
      cur = '';
      size = 0;
    }
    cur += ch;
    size += n;
  }
  return [...out, cur].join('\r\n ');
}
const title = (name: string) => `${name} 권장 사용 기간 끝`;
const detail = (item: SavedItem, u: Usage) =>
  `${dateText(item.openedAt!)}에 개봉, ${u.months}개월 기준${u.guessed ? ' (참고값, 용기 표시를 먼저 확인하세요)' : ''}. 한 겹에서 만든 일정이에요.`;

type CalendarEvent = { uid: string; day: string; title: string; detail: string };

/** 하루 종일 일정. 끝나는 날(DTEND)은 포함되지 않으므로 다음 날을 적습니다. alarm은 그날 0시를 기준으로 한 알림 시각입니다. */
export function eventIcs(e: CalendarEvent & { alarm?: string }, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const uid = `${Array.from(new TextEncoder().encode(e.uid), (b) => b.toString(16).padStart(2, '0')).join('')}@genrank-vanity`;
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//genrank-vanity//KO',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(e.day)}`,
      `DTEND;VALUE=DATE:${compact(addDays(e.day, 1))}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.detail)}`,
      ...(e.alarm ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${e.alarm}`, 'END:VALARM'] : []),
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  );
}
export function googleEventUrl(e: Omit<CalendarEvent, 'uid'>) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${compact(e.day)}/${compact(addDays(e.day, 1))}`, details: e.detail });
  return `https://calendar.google.com/calendar/render?${q}`;
}

const untilEvent = (item: SavedItem, u: Usage) => ({ uid: `${item.productId}-${item.openedAt}`, day: u.until, title: title(item.name), detail: detail(item, u) });
/** 권장 사용 기간이 끝나는 날. 7일 전 오전 9시에 알리고, 이미 지난 알림은 넣지 않습니다. */
export const icsFor = (item: SavedItem, u: Usage, now = new Date()) => eventIcs({ ...untilEvent(item, u), alarm: u.daysLeft > 7 ? '-P6DT15H' : undefined }, now);
export const googleCalendarUrl = (item: SavedItem, u: Usage) => googleEventUrl(untilEvent(item, u));
