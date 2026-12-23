/** AI가 제품에 붙인 말: 뒤집는 문장과 여러 제품을 함께 말한 문장은 세지 않는지 확인 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { compareTraits, traitsOf } from '../lib/traits';
import type { QuoteFile } from '../lib/types';

const file = (q: string, shared = false) => ({ week: '', slug: '', picks: { A: [{ m: 0, rank: 1, q, ...(shared ? { shared } : {}) }] } }) as QuoteFile;
assert.deepEqual(traitsOf(file('저자극 무기자차로 진정에 좋습니다'), 'A'), ['진정', '순함', '무기자차']);
assert.deepEqual(traitsOf(file('무기자차는 아니지만 수분감이 좋아요'), 'A'), []);
assert.deepEqual(traitsOf(file('커버력은 약한 편입니다'), 'A'), []);
assert.deepEqual(traitsOf(file('모두 보습에 좋습니다', true), 'A'), []);
assert.deepEqual(traitsOf(null, 'A'), []);
assert.deepEqual(compareTraits(['진정', '순함'], ['순함', '보습·수분']), { both: ['순함'], onlyA: ['진정'], onlyB: ['보습·수분'] });

let n = 0;
for (const name of readdirSync('public/quotes')) {
  const f = JSON.parse(readFileSync(`public/quotes/${name}`, 'utf8')) as QuoteFile;
  for (const id of Object.keys(f.picks)) if (traitsOf(f, id).length) n++;
}
assert.ok(n > 0);
console.log(`ok: AI가 붙인 말, 제품과 질문 ${n}쌍`);
