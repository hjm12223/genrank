/**
 * 제품에 든 성분이 어떤 때, 어떤 피부에 도움이 되는지 모읍니다.
 * 근거는 data/ingredient-facts.json의 논문과 학회 글이고, 제품을 직접 시험한 결과가 아닙니다.
 * 사기 전 판정(lib/check.ts)에는 쓰지 않습니다.
 */
import rawFacts from '@/data/ingredient-facts.json';
import rawSheets from '@/data/ingredients.json';
import { CONCERN_LABEL } from './config';
import type { Category, Concern, Help, Profile, SavedItem, Skin } from './types';

export type Fact = { id: string; label: string; names: string[]; helps?: Help[]; skins: Skin[]; text: string; limit: string; sources: { title: string; url: string }[] };

export const HELP_LABEL: Record<Help, string> = {
  water: '수분 부족',
  barrier: '약해진 피부 장벽',
  calm: '진정',
  spot: '잡티',
  oil: '번들거림',
  uv: '자외선 차단',
};

export const FACTS = rawFacts.facts as Fact[];
export const CAUTIONS = rawFacts.cautions as Fact[];
export const FACTS_CHECKED_AT = rawFacts.checkedAt;
const sheets = rawSheets.products as Record<string, { items: string[] }>;

/** 얼굴에 바르고 두는 제품으로 시험한 결과라, 이 종류에만 적용합니다 */
const LEAVE_ON: Category[] = ['toner', 'serum', 'cream', 'sun', 'base'];

export type Benefits = {
  /** 성분 연구를 이 종류에 적용할 수 있는지 */
  applies: boolean;
  /** 도움이 되는 때와 그 성분. 성분이 많은 순 */
  helps: { id: Help; label: string; by: string[] }[];
  /** 맞는 피부 타입. 주의할 성분이 있는 타입은 뺍니다 */
  skins: Skin[];
  facts: Fact[];
  cautions: Fact[];
};

export function benefitsOf(items: string[], category: Category): Benefits {
  const has = (f: Fact) => f.names.some((n) => items.includes(n));
  const applies = LEAVE_ON.includes(category);
  const facts = applies ? FACTS.filter(has) : [];
  const cautions = CAUTIONS.filter(has);
  const careful = new Set(cautions.flatMap((c) => c.skins));
  const helps = (Object.keys(HELP_LABEL) as Help[])
    .map((id) => ({ id, label: HELP_LABEL[id], by: facts.filter((f) => f.helps?.includes(id)).map((f) => f.label) }))
    .filter((h) => h.by.length)
    // 자외선 차단은 선크림을 쓰는 까닭이므로 먼저 보여 줍니다
    .sort((a, b) => Number(b.id === 'uv') - Number(a.id === 'uv') || b.by.length - a.by.length);
  const skins = (['dry', 'oily', 'sens'] as Skin[]).filter((s) => !careful.has(s) && facts.some((f) => f.skins.includes(s)));
  return { applies, helps, skins, facts, cautions };
}

/** 전성분을 확인한 제품만. 없으면 null */
export function productBenefits(productId: string, category: Category): Benefits | null {
  const sheet = sheets[productId];
  return sheet ? benefitsOf(sheet.items, category) : null;
}

/** 목록에 한 줄로 보여 줄 말. 말할 것이 없으면 null */
export function helpLine(productId: string, category: Category): string | null {
  const b = productBenefits(productId, category);
  return b?.helps.length ? `${b.helps.slice(0, 2).map((h) => h.label).join(', ')}에 도움이 될 수 있는 성분이 있어요` : null;
}

/** 내가 고른 고민. known이 false면 모은 성분 근거가 없는 고민(모공, 탄력) */
export function goalsOf(profile: Profile): { id: string; label: string; known: boolean }[] {
  const ids = [...new Set<string>([profile.concern, ...(profile.wants ?? [])])];
  return ids.map((id) => (id in HELP_LABEL ? { id, label: HELP_LABEL[id as Help], known: true } : { id, label: CONCERN_LABEL[id as Concern], known: false }));
}

/** 가진 제품이 내 고민을 어떻게 나눠 맡고 있는지 */
export function coverage(profile: Profile, saved: SavedItem[]) {
  const own = saved.filter((s) => s.status === 'own').map((item) => ({ item, b: productBenefits(item.productId, item.category) }));
  return {
    rows: goalsOf(profile).map((g) => ({
      ...g,
      items: own.flatMap(({ item, b }) => {
        const help = b?.helps.find((h) => h.id === g.id);
        return help ? [{ item, by: help.by }] : [];
      }),
    })),
    /** 전성분을 확인하지 못한 제품 */
    unknown: own.filter((x) => !x.b).map((x) => x.item),
    /** 성분 연구를 적용하지 않는 종류 */
    skipped: own.filter((x) => x.b && !x.b.applies).map((x) => x.item),
    /** 향을 피하거나 민감성일 때만 알립니다 */
    scented: profile.noScent || profile.skin === 'sens' ? own.filter((x) => x.b?.cautions.some((c) => c.id === 'fragrance')).map((x) => x.item) : [],
  };
}
