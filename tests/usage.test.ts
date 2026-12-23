// npx tsx tests/usage.test.ts — 개봉일, 남은 기간, 달력, 저장값 검증
import assert from 'node:assert/strict';
process.env.TZ = 'Asia/Seoul';
import { addDays, addMonths, defaultMonths, googleCalendarUrl, icsFor, parseYmd, todayLocal, usage, usageText } from '../lib/usage';
import { parseChecks, parseProfile, parseSaved } from '../lib/storage';
import type { SavedItem } from '../lib/types';

// 날짜
assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
assert.equal(addMonths('2026-12-15', 1), '2027-01-15');
assert.equal(addMonths('2026-12-15', 12), '2027-12-15');
assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(todayLocal(new Date('2026-12-22T15:30:00Z')), '2026-12-23'); // 한국 시간 0시 30분
for (const bad of ['2026-02-30', '2026-13-01', '26-01-01', '', null, 5]) assert.equal(parseYmd(bad), null);

// 남은 기간
const it = (openedAt?: string, months?: number, name = '선크림'): SavedItem => ({ productId: 'p', name, category: 'sun', status: 'own', savedAt: '', openedAt, months });
const u = (today: string) => usage(it('2026-06-23', 6), today)!;
assert.deepEqual([u('2026-12-23').daysLeft, u('2026-12-23').state], [0, 'soon']); // 마지막 날까지는 쓸 수 있음
assert.deepEqual([u('2026-12-24').daysLeft, u('2026-12-24').state], [-1, 'over']);
assert.equal(u('2026-11-23').state, 'soon'); // 30일
assert.equal(u('2026-11-22').state, 'ok'); // 31일
assert.equal(usageText(u('2026-12-24')), '권장 기간이 1일 지났어요');
assert.equal(usage(it('2027-01-01', 6), '2026-12-23'), null); // 미래 개봉일
assert.equal(usage(it(), '2026-12-23'), null);
for (const m of [0, -1, 1.5, NaN, 999]) assert.equal(usage(it('2026-12-01', m), '2026-12-23')!.guessed, true);
assert.equal(defaultMonths({ name: '이니스프리 스키니 꼼꼼카라' }), 3);
assert.equal(defaultMonths({ name: '크림' }), 12);

// 달력 파일
const item = it('2026-12-01', 12, '아주, 긴; 이름의 \\ 선크림 '.repeat(5));
const ics = icsFor(item, usage(item, '2026-12-23')!, new Date('2026-12-23T00:00:00Z'));
assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
assert.ok(!/[^\r]\n/.test(ics));
for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
const flat = ics.replace(/\r\n /g, '');
assert.ok(flat.includes('DTSTART;VALUE=DATE:20271201') && flat.includes('DTEND;VALUE=DATE:20271202') && flat.includes('DTSTAMP:20261223T000000Z'));
assert.ok(flat.includes('아주\\, 긴\\; 이름의 \\\\ 선크림'));
assert.ok(flat.includes('BEGIN:VALARM'));
const near = it('2026-12-01', 1);
assert.ok(!icsFor(near, usage(near, '2026-12-30')!).includes('VALARM')); // 이미 지난 알림은 넣지 않음
assert.equal(new URL(googleCalendarUrl(near, usage(near, '2026-12-23')!)).searchParams.get('dates'), '20270101/20270102');

// 깨진 저장값: 멈추지 않고 잘못된 항목만 버림
for (const bad of [null, {}, 'x', 3, [null], [{}], [{ productId: 'a' }]]) {
  assert.deepEqual(parseSaved(bad), []);
  assert.deepEqual(parseChecks(bad), []);
  assert.equal(parseProfile(bad), null);
}
const old = { productId: 'a', name: 'A', category: 'sun', status: 'own', savedAt: '2026-12-01' };
assert.deepEqual(parseSaved([old, old, null]), [old]); // 옛 저장값은 그대로, 중복은 하나로
assert.deepEqual(parseSaved([{ ...old, openedAt: '2026-02-30', months: -3 }]), [old]);
assert.deepEqual(parseSaved([{ ...old, openedAt: '2026-02-03', months: 6 }]), [{ ...old, openedAt: '2026-02-03', months: 6 }]);
console.log('ok: 개봉일, 달력, 저장값 검증');
