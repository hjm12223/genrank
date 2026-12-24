// npx tsx tests/benefits.test.ts — 성분이 도움이 되는 때와 피부: 출처, 이름, 주의 규칙
import assert from 'node:assert/strict';
import { encodeShare } from '../lib/share';
import { parseProfile } from '../lib/storage';
import type { SavedItem } from '../lib/types';
import sheets from '../data/ingredients.json' with { type: 'json' };
import { benefitsOf, CAUTIONS, coverage, FACTS, goalsOf, helpLine, HELP_LABEL, productBenefits } from '../lib/benefits';

const all = new Set(Object.values(sheets.products).flatMap((p) => p.items));
const names = [...FACTS, ...CAUTIONS].flatMap((f) => f.names);
assert.equal(new Set(names).size, names.length, '같은 이름이 두 성분에 들어 있음');
for (const f of [...FACTS, ...CAUTIONS]) {
  assert.ok(f.sources.length && f.sources.every((s) => /^https:\/\//.test(s.url) && s.title), `${f.id} 출처 없음`);
  assert.ok(f.text && f.limit, `${f.id} 한계 설명 없음`);
  assert.ok(f.names.every((n) => all.has(n)), `${f.id}: 전성분에 없는 이름`);
  assert.ok((f.helps ?? []).every((h) => h in HELP_LABEL));
}

// 향 성분이 있으면 진정 성분이 있어도 민감성에 맞는다고 하지 않음
assert.ok(benefitsOf(['판테놀'], 'toner').skins.includes('sens'));
const scented = benefitsOf(['판테놀', '리모넨'], 'toner');
assert.ok(!scented.skins.includes('sens') && scented.skins.includes('dry') && scented.cautions.length === 1);

// 클렌징, 아이, 립에는 적용하지 않지만 주의는 알림
for (const c of ['cleansing', 'eye', 'lip'] as const) {
  const b = benefitsOf(['글리세린', '향료'], c);
  assert.ok(!b.applies && !b.helps.length && !b.skins.length && b.cautions.length === 1);
}

// 모르는 제품과 모르는 성분에는 아무 말도 하지 않음
assert.equal(productBenefits('없는-제품', 'cream'), null);
assert.equal(helpLine('없는-제품', 'cream'), null);
assert.deepEqual(benefitsOf(['정제수'], 'cream').helps, []);

const dry = { skin: 'dry', concern: 'water', first: 'fit' } as const;
// 고민은 겹치지 않게 모으고, 근거가 없는 고민은 그렇다고 표시
assert.deepEqual(goalsOf({ ...dry, wants: ['water', 'calm'] }).map((g) => g.id), ['water', 'calm']);
assert.deepEqual(goalsOf({ ...dry, concern: 'pore' }), [{ id: 'pore', label: '모공', known: false }]);

// 지도: 가진 것만 세고, 모르는 제품과 적용하지 않는 종류를 따로 알림
const own = (productId: string, category: SavedItem['category'], status: SavedItem['status'] = 'own'): SavedItem => ({ productId, name: productId, category, status, savedAt: '' });
const toner = 'a3076cc4-f4d2-4586-b485-52aef9d3b16d';
const cream = '10729737-1992-40fe-b5b4-af973861e261';
const lip = 'b5cdf759-113b-4464-a1a4-a3485920f0e5';
const shelf = [own(toner, 'toner'), own(cream, 'cream'), own(lip, 'lip'), own('모르는-것', 'serum'), own('46683792-a181-409c-8e47-a7439a659d29', 'serum', 'want')];
const map = coverage({ ...dry, wants: ['spot', 'uv'] }, shelf);
assert.deepEqual(map.rows.map((r) => [r.id, r.items.map((x) => x.item.productId)]), [['water', [toner, cream]], ['spot', [cream]], ['uv', []]]);
assert.deepEqual([map.unknown.length, map.skipped.length, map.scented.length], [1, 1, 0]);
assert.deepEqual(coverage({ ...dry, noScent: true }, shelf).scented.map((s) => s.productId), [toner, lip]);

// 저장: 예전 값은 그대로 읽고, 이상한 값은 버림. 공유 링크에는 새 정보를 넣지 않음
assert.deepEqual(parseProfile(dry), dry);
assert.deepEqual(parseProfile({ ...dry, wants: ['calm', '없는것', 'calm'], noScent: 'x' }), { ...dry, wants: ['calm'] });
assert.equal(encodeShare({ ...dry, wants: ['calm'], noScent: true }, []), encodeShare(dry, []));
console.log(`ok: 성분 ${FACTS.length}종, 주의 ${CAUTIONS.length}종, 출처와 주의 규칙`);
