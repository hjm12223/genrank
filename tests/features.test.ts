// npx tsx tests/features.test.ts — 비교, 루틴, 공유 링크
import assert from 'node:assert/strict';
import catalog from '../data/catalog.json' with { type: 'json' };
import { compareSummary, EVENING, insight, MORNING, routine } from '../lib/insights';
import { decodeShare, encodeShare } from '../lib/share';
import type { Catalog, SavedItem } from '../lib/types';

const c = catalog as Catalog;
const ids = Object.keys(c.products).slice(0, 3);
const saved: SavedItem[] = ids.map((id, i) => ({ productId: id, name: c.products[id].name, category: c.products[id].category, status: i === 0 ? 'own' : 'want', savedAt: '2026-12-22T00:00:00Z' }));
const profile = { skin: 'dry', concern: 'water', first: 'fit' } as const;

// 비교
const list = ids.map((id) => insight(c, id, profile));
for (const x of list) assert.ok(x.name && x.category);
const summary = compareSummary(list);
assert.ok(summary.length >= 1 && summary.every((s) => !s.includes('undefined')));

// 루틴: 단계 수가 맞고, 담은 종류는 채워짐
const am = routine(saved, MORNING);
assert.equal(am.length, MORNING.length);
for (const s of saved) assert.ok(am.find((x) => x.category === s.category)?.item);
assert.equal(routine([], EVENING).filter((x) => x.item).length, 0);

// 공유: 왕복하면 같은 제품과 상태
const code = encodeShare(profile, saved);
const back = decodeShare(code, c)!;
assert.deepEqual(back.profile, profile);
assert.deepEqual(back.items.map((x) => [x.productId, x.status]), saved.map((x) => [x.productId, x.status]));
assert.equal(back.missing, 0);
// 이번 주 데이터에 없는 제품은 빠지고 개수로 알려 줌
const withGone = decodeShare(encodeShare(null, [...saved, { ...saved[0], productId: 'gone-id' }]), c)!;
assert.equal(withGone.missing, 1);
// 잘못된 링크
assert.equal(decodeShare('!!!not-base64', c), null);
assert.equal(decodeShare(btoa('{"v":2}'), c), null);
// 이번 주 발견: 종류마다 문장과 근거 질문이 있고, 근거 질문은 실제 데이터에 있음
import('../lib/discoveries').then(({ discoveriesFor }) => {
  let n = 0;
  for (const cat of ['cleansing', 'toner', 'serum', 'cream', 'sun', 'base', 'eye', 'lip'] as const) {
    for (const d of discoveriesFor(c, cat)) {
      n++;
      assert.ok(d.title && d.body && !/undefined|NaN/.test(d.title + d.body), d.title);
      assert.ok(d.questions.length > 0 && d.questions.every((q) => c.questions[q.slug]));
      assert.ok(c.products[d.productId]?.slug, '제품 slug 없음');
    }
  }
  assert.ok(n > 0, '발견이 하나도 없음');
  console.log(`ok: 비교, 루틴, 공유, 이번 주 발견 ${n}개`);
});
