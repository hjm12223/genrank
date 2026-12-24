// npx tsx tests/later.test.ts — 미루고 다시 볼 날, 달력, 저장값 검증
import assert from 'node:assert/strict';
import { dueText, laterGoogleUrl, laterIcs, nextMeasure, planLater, roughly } from '../lib/later';
import { parseLater } from '../lib/storage';

const T = '2026-12-25';
// 60일 써서 절반 남음 → 60일 뒤 다 씀, 다시 볼 날은 그 7일 전
assert.deepEqual(planLater(T, 60, 'half'), { due: '2027-02-16', empty: '2027-02-23', capped: false });
// 80일 써서 거의 다 씀 → 20일 뒤
assert.deepEqual(planLater(T, 80, 'little'), { due: '2027-01-07', empty: '2027-01-14', capped: false });
// 속도를 알 수 없으면 다 쓸 날을 지어내지 않음
assert.equal(planLater(T, 60, 'most').empty, null);
assert.equal(planLater(T, 3, 'half').empty, null);
// 권장 사용 기간이 먼저 끝나면 그날까지
assert.deepEqual(planLater(T, 200, 'half', '2027-02-01'), { due: '2027-01-25', empty: '2027-02-01', capped: true });
// 다시 볼 날은 늘 오늘보다 뒤
for (const used of [7, 10, 20, 400]) for (const left of ['little', 'half', 'most'] as const) for (const until of [undefined, T, '2026-12-28']) assert.ok(planLater(T, used, left, until).due > T);

assert.deepEqual(['2027-02-10', '2027-02-11', '2027-02-21'].map(roughly), ['2월 초', '2월 중순', '2월 말']);
assert.equal(nextMeasure('2026-12-20', T), '2026-12-29');
assert.equal(nextMeasure('2026-12-01', T), '2027-01-01'); // 갱신이 밀려도 지난 날을 권하지 않음
assert.equal(dueText('2026-12-27', T), '12월 27일, 2일 뒤');
assert.equal(dueText(T, T), '오늘 다시 볼 날이에요');

const l = { productId: 'a', name: '선크림, 새것', category: 'sun' as const, verdict: 'use' as const, week: '2026-12-20', due: '2027-02-16' };
const ics = laterIcs(l, 'https://example.com/#check=a');
assert.ok(ics.includes('DTSTART;VALUE=DATE:20270216') && ics.includes('TRIGGER:PT9H') && ics.includes('선크림\\, 새것'));
assert.ok(new URL(laterGoogleUrl(l, 'https://example.com')).searchParams.get('dates') === '20270216/20270217');

assert.deepEqual(parseLater([l, { ...l, productId: 'b', due: '2027-02-30' }, { ...l, productId: 'c', due: undefined }, null, 3]), [l]);
assert.deepEqual(parseLater('x'), []);
console.log('later ok');
