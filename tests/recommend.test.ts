// npx tsx tests/recommend.test.ts — 선반 8칸 × 탭 4개 × 모든 프로필에서 제품이나 안내 문구가 나오는지 확인
import assert from 'node:assert/strict';
import catalog from '../data/catalog.json' with { type: 'json' };
import { CATEGORY_IDS, CONCERN_LABEL, SKIN_LABEL, TABS, TAB_LIMIT } from '../lib/config';
import { recommend, splitRankings } from '../lib/recommend';
import type { Catalog, Concern, Profile, Skin } from '../lib/types';

const c = catalog as Catalog;
let n = 0;
const profiles: (Profile | null)[] = [null];
for (const skin of Object.keys(SKIN_LABEL) as Skin[])
  for (const concern of Object.keys(CONCERN_LABEL) as Concern[])
    for (const first of ['fit', 'value'] as const) profiles.push({ skin, concern, first });

for (const p of profiles)
  for (const cat of CATEGORY_IDS)
    for (const t of TABS) {
      const r = recommend(c, cat, t.id, p);
      assert.ok(r.items.length > 0 || !!r.empty, `${cat}/${t.id}/${JSON.stringify(p)} 비어 있음`);
      assert.ok(r.items.length <= TAB_LIMIT);
      for (const i of r.items) assert.ok(i.reason && i.name);
      n++;
    }

assert.ok(recommend(c, 'base', 'value', null).empty?.includes('가성비 데이터가 없어요'));
const s = splitRankings([
  { productId: 'a', rank: 5, previousRank: 9 },
  { productId: 'b', rank: 5, previousRank: 6 },
  { productId: 'c', rank: 31, previousRank: 40 },
  { productId: 'd', rank: 20, previousRank: null },
  { productId: 'e', rank: 49, previousRank: 51 },
  { productId: 'f', rank: 10, previousRank: 52 },
]);
assert.deepEqual(s.hot.map((x) => x.productId), ['a']);
assert.deepEqual(s.rising.map((x) => x.productId), ['d', 'e', 'f']);
console.log(`ok: ${n}개 조합 확인`);
