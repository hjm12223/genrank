// npx tsx tests/detail.test.ts — 제품 상세: 선반에 놓을 제품, 성분표 출처
import assert from 'node:assert/strict';
import catalogJson from '../data/catalog.json' with { type: 'json' };
import ingredients from '../data/ingredients.json' with { type: 'json' };
import { CATEGORY_IDS } from '../lib/config';
import { featured, ingredientGroups, productFacts, shelfItems, type IngredientSheet } from '../lib/detail';
import type { Catalog, SavedItem } from '../lib/types';

const catalog = catalogJson as unknown as Catalog;
const top = featured(catalog);
for (const c of CATEGORY_IDS) {
  assert.ok(top[c], `${c} 선반에 놓을 제품이 없음`);
  assert.equal(catalog.products[top[c]!].category, c);
  assert.ok(productFacts(catalog, top[c]!).questions.length > 0);
}

// 담은 제품이 대표 제품보다 먼저
const mine: SavedItem = { productId: 'custom-x', name: '내 크림', category: 'cream', status: 'own', savedAt: '' };
assert.equal(shelfItems(catalog, [mine]).cream?.name, '내 크림');
assert.equal(shelfItems(catalog, [mine]).lip?.productId, top.lip);

// 성분표에는 출처와 확인한 날이 꼭 있고, 같은 성분이 두 번 나오지 않음
// (제품은 매주 바뀌므로 이번 주 데이터에 없는 제품이 있어도 괜찮음)
const sheets = Object.values(ingredients.products) as IngredientSheet[];
for (const s of sheets) {
  assert.match(s.url, /^https:\/\//);
  assert.match(s.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Set(s.items).size, s.items.length, s.listedAs);
  for (const g of ingredientGroups(s.items)) assert.ok(g.items.every((i) => s.items.includes(i)));
}
assert.deepEqual(ingredientGroups(['정제수']), []);
console.log(`ok: 선반 ${CATEGORY_IDS.length}칸, 성분표 ${sheets.length}개`);
