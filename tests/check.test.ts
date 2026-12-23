// npx tsx tests/check.test.ts — 사기 전 확인 규칙
import assert from 'node:assert/strict';
import catalog from '../data/catalog.json' with { type: 'json' };
import { readFileSync } from 'node:fs';
import { addOwned, checkPurchase, customItem, overlaps, recheck, searchProducts, topProducts } from '../lib/check';
import { CATEGORY_IDS } from '../lib/config';
import { decodeShare, encodeShare } from '../lib/share';
import type { Catalog, Category, QuoteFile, SavedItem } from '../lib/types';

// 규칙은 작은 가짜 데이터로 하나씩 확인합니다 (실제 데이터는 매주 바뀌므로)
const P = (id: string, category: Category = 'serum') => ({ id, name: id, category });
const Q = (slug: string, items: [string, number, number[]?][]) => ({
  slug, text: `${slug} 추천해 줘`, items: items.map(([productId, aiCount, by]) => ({ productId, aiCount, aiTotal: 6, mentions4w: 0, by })),
});
const empty = Object.fromEntries(CATEGORY_IDS.map((c) => [c, []])) as unknown as Catalog['hot'];
const fake: Catalog = {
  weekStart: '2026-12-20',
  products: Object.fromEntries(['A', 'B', 'C', 'W', 'N'].map((x) => [x, P(x)])),
  questions: { q1: Q('q1', [['A', 4, [0, 1, 2, 3]], ['B', 3, [2, 3, 4]], ['W', 1, [5]]]), q2: Q('q2', [['C', 4]]) },
  hot: empty,
  rising: empty,
};
const own = (id: string, category: Category = 'serum'): SavedItem => ({ productId: id, name: id, category, status: 'own', savedAt: '' });
const cand = (id: string) => ({ productId: id, name: id, category: 'serum' as const });
const run = (id: string, saved: SavedItem[]) => checkPurchase(fake, cand(id), saved, null);
const is = (r: ReturnType<typeof run>, verdict: string, reason: string) => assert.deepEqual([r.verdict, r.reason], [verdict, reason]);

is(run('A', []), 'buy', 'empty');
is(run('A', [own('X', 'cream')]), 'buy', 'empty'); // 다른 종류는 보지 않음
is(run('A', [{ ...own('B'), status: 'want' }]), 'buy', 'empty'); // 살 예정인 것은 가진 것이 아님
is(run('A', [own('A')]), 'use', 'self');
is(run('A', [own('B')]), 'use', 'covered');
assert.deepEqual(run('A', [own('B')]).evidence, { slug: 'q1', text: 'q1', aiTotal: 6, candidate: 4, own: 3, both: 2 });
is(run('A', [own('W')]), 'use', 'weak'); // 가진 제품은 AI 1곳만 꼽음
assert.equal(run('A', [own('W')]).evidence!.both, 0); // 함께 꼽은 AI가 없으면 그대로 0
is(run('A', [own('W'), own('B')]), 'use', 'covered'); // 근거가 센 쪽이 우선
is(run('A', [own('C')]), 'buy', 'different');
is(run('W', [own('A')]), 'use', 'thin'); // AI 1곳만 꼽음
is(run('N', [own('A')]), 'use', 'thin');
assert.ok(run('N', []).caution); // 살 근거가 적으면 사도 된다고 할 때도 알림
is(run('A', [own('custom:serum')]), 'use', 'unknown');
is(run('A', [own('C'), own('B')]), 'use', 'covered'); // 여러 개면 겹치는 것이 우선

// 권장 사용 기간이 지난 제품은 가진 것으로 세지 않음
const opened = (id: string, openedAt: string) => ({ ...own(id), openedAt, months: 6 });
const on = (saved: SavedItem[], today: string) => checkPurchase(fake, cand('A'), saved, null, today);
is(on([opened('B', '2026-06-23')], '2026-12-23'), 'use', 'covered'); // 마지막 날
assert.match(on([opened('B', '2026-06-23')], '2026-12-23').timing!, /12월 23일까지 쓰고, 그때/);
is(on([opened('B', '2026-06-23')], '2026-12-24'), 'buy', 'expired');
is(on([opened('A', '2026-06-23')], '2026-12-24'), 'buy', 'expired'); // 같은 제품도 마찬가지
is(on([opened('B', '2026-06-23'), own('W')], '2026-12-24'), 'use', 'weak'); // 쓸 수 있는 것이 남음
assert.equal(on([own('B')], '2026-12-24').timing, undefined);

// 목록에 없는 제품을 또 넣어도 먼저 넣은 것과 개봉일이 남음
const two = addOwned([{ ...own('custom:serum'), openedAt: '2026-12-01' }], customItem('serum'));
assert.deepEqual(two.map((s) => [s.productId, s.openedAt]), [['custom:serum:2', undefined], ['custom:serum', '2026-12-01']]);
assert.equal(addOwned(two, customItem('serum'))[0].productId, 'custom:serum:3');
assert.equal(addOwned([{ ...own('B'), openedAt: '2026-12-01' }], cand('B'))[0].openedAt, '2026-12-01');

// 다 쓰면 답이 바뀌고, 지난 기록과 견줘 알려 줌
const log = [{ ...cand('A'), verdict: 'use' as const, week: '2026-12-13' }];
assert.deepEqual(recheck(fake, log, [own('B')], null).map((r) => [r.changed, r.newWeek]), [[false, true]]);
assert.equal(recheck(fake, log, [], null)[0].changed, true);

// 겹침 비율: AB만 같은 질문, AC와 BC는 다름
assert.deepEqual(overlaps(fake).map((o) => [o.category, o.pairs, o.shared]), [['serum', 3, 1]]);

// 목록에 없는 제품은 공유 링크에서 빠짐
const c = catalog as Catalog;
assert.equal(decodeShare(encodeShare(null, [own('custom:serum')]), c)!.missing, 0);

assert.ok(!Buffer.from(encodeShare(null, [{ ...own(Object.keys(c.products)[0]), openedAt: '2026-12-01' }]), 'base64url').toString().includes('2026')); // 개봉일은 공유하지 않음
// 공유 링크: 60개가 넘으면 빠진 수를 알리고, 가짜 ID는 받지 않음
const code = (s: [string, number][]) => Buffer.from(JSON.stringify({ v: 1, s })).toString('base64url');
const ids = Object.keys(c.products).slice(0, 70);
assert.deepEqual([decodeShare(code(ids.map((i) => [i, 1])), c)!].map((s) => [s.items.length, s.missing]), [[60, 10]]);
assert.deepEqual([decodeShare(code([['constructor', 1]]), c)!].map((s) => [s.items.length, s.missing]), [[0, 1]]);

// 원문 파일: 질문마다 있고, 꼽은 AI와 수가 catalog와 같음
let quoted = 0;
for (const q of Object.values(c.questions)) {
  const f = JSON.parse(readFileSync(`public/quotes/${q.slug}.json`, 'utf8')) as QuoteFile;
  assert.equal(f.week, c.weekStart);
  for (const i of q.items) {
    assert.equal(i.by!.length, i.aiCount);
    assert.deepEqual(f.picks[i.productId].map((x) => x.m).sort((a, b) => a - b), i.by);
    for (const x of f.picks[i.productId]) {
      assert.ok(c.models![x.m]);
      if (x.q) assert.ok(++quoted && x.q.length <= 140 && !/https?:|\*\*|\]\(/.test(x.q), x.q);
    }
  }
}

// 실제 데이터: 종류마다 상위 제품끼리 모두 판단해도 문장이 온전함
let n = 0;
for (const cat of CATEGORY_IDS) {
  const top = topProducts(c, cat, 15);
  assert.ok(top.length > 0, cat);
  for (const x of [...top, customItem(cat)])
    for (const o of [null, customItem(cat), ...top])
      for (const profile of [null, { skin: 'dry', concern: 'water', first: 'fit' } as const]) {
        const r = checkPurchase(c, x, o ? [{ ...o, status: 'own', savedAt: '' }] : [], profile);
        assert.ok(r.title && r.body && !/undefined|NaN|‘’/.test(r.body + (r.caution ?? '')), r.body);
        if (r.evidence) assert.ok(c.questions[r.evidence.slug]);
        n++;
      }
}
const name = topProducts(c, 'cream', 1)[0].name;
assert.equal(searchProducts(c, name)[0]?.name, name);
assert.deepEqual(searchProducts(c, '없는제품이름zzz'), []);
for (const o of overlaps(c)) assert.ok(o.ratio >= 0 && o.ratio <= 1);
console.log(`ok: 사기 전 확인 규칙, 실제 데이터 조합 ${n}개, 원문 문장 ${quoted}개`);
