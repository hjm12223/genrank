// npx tsx tests/followed.test.ts — 'AI 말대로 샀더라면' 세는 규칙과 자료 검증
import assert from 'node:assert/strict';
import raw from '../data/catalog.json';
import { ais, findRun, follow, followed, headline, lastAgainst, questions, summary } from '../lib/followed';
import type { Catalog } from '../lib/types';

const run = (first: string[][]) => follow({ slug: 'q', ai: 'a', first }, first.map((_, i) => `w${i}`));
// 이미 산 것, 이름이 거의 같은 것은 다시 사지 않음
assert.equal(run([['가나 수분 크림'], ['가나 수분크림'], ['가나 수분 크림 EX'], ['다라 진정 크림']]).bought.length, 2);
// 공동 1번에 이미 산 것이 있으면 사지 않음
assert.equal(run([['가나 수분 크림'], ['다라 진정 크림', '가나 수분 크림']]).bought.length, 1);
// 모르는 주는 사지 않고 모른다고 남김
assert.deepEqual(run([[], ['가나 수분 크림'], []]).steps.map((s) => [s.kind, s.total]), [['unknown', 0], ['new', 1], ['unknown', 1]]);

const catalog = raw as Catalog;
assert.equal(followed.weeks.length, 8);
assert.equal(followed.weeks.at(-1), catalog.weekStart);
assert.equal(followed.runs.length, questions.length * ais.length);
for (const r of followed.runs) {
  const { steps, bought } = follow(r);
  assert.equal(steps.length, 8);
  assert.equal(steps.at(-1)!.total, bought.length);
  assert.ok(new Set(bought.map((b) => b.name)).size === bought.length);
  lastAgainst(catalog, r);
}
// 첫 화면의 예는 무엇을 눌러도 분명한 답이 나와야 합니다
const { start, other } = headline(catalog);
assert.ok(lastAgainst(catalog, findRun(start.slug, start.ai)!)!.rows.every((r) => r.result && r.result.verdict !== 'unsure'));
assert.equal(follow(findRun(other!.slug, other!.ai)!).bought.length, 1);
console.log(`followed ok: ${summary.runs}가지, 평균 ${summary.average.toFixed(2)}개, 3개 이상 ${summary.three}, 1개 ${summary.one}`);
