// npx tsx tests/stay.test.ts — 최근 측정 기록: 세는 규칙과 화면에 쓰는 자료 검증
import assert from 'node:assert/strict';
import raw from '../data/catalog.json';
import { stayRates } from '../scripts/history';
import { seen, stay, weekly, weeklyBoth } from '../lib/stay';
import type { Catalog } from '../lib/types';

const catalog = raw as Catalog;
// 세는 규칙: 두 주 모두 답한 AI만 본다
const w = (ok: number, picks: Record<string, number>) => ({ q: { ok, picks } });
const h = { models: ['a', 'b', 'c', 'd'], weeks: { '1': w(0b1111, { x: 0b0001, y: 0b0011, z: 0b0111, only4: 0b1000 }), '2': w(0b0111, { x: 0b0001, z: 0b0100 }) } };
assert.deepEqual(stayRates(h, ['1', '2'], 0b1111, 1), [
  { ai: 1, from: 1, stayed: 1 }, // x. only4는 둘째 주에 답하지 않은 AI라 세지 않음
  { ai: 2, from: 1, stayed: 0 },
  { ai: 3, from: 1, stayed: 1 },
]);

// 화면 자료
assert.equal(stay.weeks.length, 8);
assert.equal(stay.weeks.at(-1), catalog.weekStart);
assert.deepEqual(Object.keys(stay.products).sort(), Object.values(catalog.questions).map((q) => q.slug).sort());
for (const r of [...stay.next, ...stay.last]) assert.ok(r.stayed <= r.from && r.from >= 20, `표본이 너무 적음: ${JSON.stringify(r)}`);
// 이번 주 AI 수는 원래 자료의 수를 넘지 않는다 (8번 모두 잰 AI만 세므로 같거나 적다)
for (const q of Object.values(catalog.questions))
  for (const i of q.items) assert.ok(weekly(q.slug, i.productId)!.at(-1)! <= i.aiCount, `${q.slug} ${i.productId}`);
const q = Object.values(catalog.questions)[0];
const [a, b] = q.items;
assert.ok(weeklyBoth(q.slug, a.productId, b.productId)!.every((n, i) => n === null || n <= Math.min(weekly(q.slug, a.productId)![i]!, weekly(q.slug, b.productId)![i]!)));
assert.equal(weeklyBoth(q.slug, a.productId, '없는 제품'), null);
assert.deepEqual(seen([1, 0, null, 2]), { hit: 2, of: 3 });
console.log('stay ok');
