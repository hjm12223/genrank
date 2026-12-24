/**
 * 제품 상세: 화장대에서 제품을 눌렀을 때 보여 줄 정보를 모읍니다.
 * 성분은 data/ingredients.json에 출처와 함께 넣은 것만 보여 주고, 없으면 없다고 말합니다.
 */
import { CATEGORY_IDS } from './config';
import { shortQ } from './recommend';
import type { Catalog, Category, SavedItem } from './types';

export type IngredientSheet = {
  /** 출처 페이지에 적힌 제품 이름 */
  listedAs: string;
  volume: string;
  note?: string;
  source: string;
  url: string;
  checkedAt: string;
  items: string[];
};

/** 이름을 보면 배합 목적을 알 수 있는 흔한 성분만 묶습니다. 효과나 함량을 말하지 않습니다. */
const GROUPS: { label: string; match: RegExp }[] = [
  { label: '보습', match: /^(글리세린|부틸렌글라이콜|판테놀|베타인|트레할로오스|만니톨|자일리톨)$|하이알루로/ },
  { label: '피부 장벽 지질', match: /^(세라마이드|콜레스테롤$|피토스핑고신$|스핑고리피드$|스쿠알란$)/ },
  { label: '진정 목적', match: /^(병풀추출물|마데카소사이드|마데카식애씨드|알란토인|쇠비름추출물|약모밀추출물)$/ },
  { label: '자외선 차단', match: /^(징크옥사이드|티타늄디옥사이드)$/ },
  { label: '향', match: /^(향료|리모넨|리날룰|시트로넬올)$|^(라벤더|라반딘|센티드제라늄꽃|레몬껍질|멕시칸주니퍼)오일$/ },
  { label: '색소', match: /^(적색|황색|청색).*호$|산화철$/ },
];

export function ingredientGroups(items: string[]) {
  return GROUPS.map((g) => ({ label: g.label, items: items.filter((i) => g.match.test(i)) })).filter((g) => g.items.length);
}

/** 종류마다 이번 주 AI가 가장 많이 꼽은 제품. 담은 제품이 없는 선반 자리에 놓습니다. */
export function featured(catalog: Catalog): Partial<Record<Category, string>> {
  const best = new Map<string, { ai: number; mentions: number }>();
  for (const q of Object.values(catalog.questions))
    for (const i of q.items) {
      const b = best.get(i.productId) ?? { ai: 0, mentions: 0 };
      best.set(i.productId, { ai: Math.max(b.ai, i.aiCount), mentions: b.mentions + i.mentions4w });
    }
  const sorted = [...best].sort((a, b) => b[1].ai - a[1].ai || b[1].mentions - a[1].mentions);
  return Object.fromEntries(
    CATEGORY_IDS.flatMap((c) => {
      const hit = sorted.find(([id]) => catalog.products[id]?.category === c);
      return hit ? [[c, hit[0]]] : [];
    }),
  );
}

export type ShelfItem = { productId: string; name: string; category: Category };

/** 선반에 놓을 제품: 담은 제품이 먼저, 없으면 이번 주 대표 제품 */
export function shelfItems(catalog: Catalog, saved: SavedItem[]): Partial<Record<Category, ShelfItem>> {
  const top = featured(catalog);
  return Object.fromEntries(
    CATEGORY_IDS.flatMap((category) => {
      const own = saved.find((s) => s.category === category);
      const id = own?.productId ?? top[category];
      if (!id) return [];
      return [[category, { productId: id, name: own?.name ?? catalog.products[id].name, category }]];
    }),
  );
}

/** 이 제품을 꼽은 질문 (AI 수가 많은 순)과 분야 순위 */
export function productFacts(catalog: Catalog, productId: string) {
  const questions = Object.values(catalog.questions)
    .flatMap((q) => {
      const hit = q.items.find((i) => i.productId === productId);
      return hit ? [{ slug: q.slug, text: shortQ(q.text), aiCount: hit.aiCount, aiTotal: hit.aiTotal, mentions4w: hit.mentions4w }] : [];
    })
    .sort((a, b) => b.aiCount - a.aiCount || b.mentions4w - a.mentions4w);
  return { questions, rank: catalog.ranks?.[productId] ?? null };
}

/** 화장대 위에 올릴 제품. 판정이 가리킨 제품이 자리 밖이면 마지막 자리에 놓습니다. */
export function trayItems(saved: SavedItem[], limit: number, ownId?: string): SavedItem[] {
  const first = saved.slice(0, limit);
  const extra = saved.slice(limit).find((s) => s.productId === ownId);
  return extra ? [...first.slice(0, -1), extra] : first;
}
