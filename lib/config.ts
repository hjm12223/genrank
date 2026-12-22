import type { Category, Concern, Profile, Skin, Tab } from './types';

export const CATEGORIES: { id: Category; genrank: string; label: string; group: 'skin' | 'makeup' }[] = [
  { id: 'cleansing', genrank: 'cleansing', label: '클렌징', group: 'skin' },
  { id: 'toner', genrank: 'toner', label: '토너', group: 'skin' },
  { id: 'serum', genrank: 'serum', label: '세럼', group: 'skin' },
  { id: 'cream', genrank: 'moisturizer', label: '크림', group: 'skin' },
  { id: 'sun', genrank: 'suncare', label: '선크림', group: 'skin' },
  { id: 'base', genrank: 'base-makeup', label: '베이스', group: 'makeup' },
  { id: 'eye', genrank: 'eye-makeup', label: '아이', group: 'makeup' },
  { id: 'lip', genrank: 'lip', label: '립', group: 'makeup' },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.id === c)!.label;
export const isCategory = (v: string): v is Category => (CATEGORY_IDS as string[]).includes(v);

export const SKIN_LABEL: Record<Skin, string> = { dry: '건성', oily: '지성', sens: '민감성' };
export const CONCERN_LABEL: Record<Concern, string> = {
  water: '수분 부족',
  pore: '모공',
  spot: '잡티',
  firm: '탄력',
  calm: '진정',
};
export const FIRST_LABEL = { fit: '맞춤', value: '가성비' } as const;

export const TABS: { id: Tab; label: string }[] = [
  { id: 'fit', label: '맞춤' },
  { id: 'hot', label: '핫한' },
  { id: 'rising', label: '새로 뜬' },
  { id: 'value', label: '가성비' },
];

type FitRule = { when: (p: Profile) => boolean; slug: string; general: boolean };
const always = () => true;

/** 맞춤 탭 질문 연결표. 위에서부터 처음 맞는 규칙을 씁니다. */
export const FIT_RULES: Record<Category, FitRule[]> = {
  cleansing: [
    { when: (p) => p.skin === 'oily', slug: 'beauty-cleansing-best-general', general: false },
    { when: (p) => p.skin === 'sens', slug: 'beauty-cleansing-best-general-4', general: false },
    { when: always, slug: 'beauty-cleansing-best-general-2', general: true },
  ],
  toner: [
    { when: (p) => p.concern === 'pore', slug: 'beauty-toner-best-general', general: false },
    { when: (p) => p.concern === 'calm', slug: 'beauty-toner-best-general-4', general: false },
    { when: (p) => p.skin === 'dry', slug: 'beauty-toner-best-general-3', general: false },
    { when: (p) => p.skin === 'sens', slug: 'beauty-toner-best-general-4', general: false },
    { when: always, slug: 'beauty-toner-best-general', general: true },
  ],
  serum: [
    { when: (p) => p.concern === 'water', slug: 'beauty-serum-transactional-general', general: false },
    { when: (p) => p.concern === 'spot', slug: 'beauty-serum-best-general', general: false },
    { when: (p) => p.concern === 'firm', slug: 'beauty-serum-best-general-4', general: false },
    { when: (p) => p.concern === 'calm', slug: 'beauty-serum-best-general-5', general: false },
    { when: always, slug: 'beauty-serum-transactional-general', general: true },
  ],
  cream: [
    { when: (p) => p.skin === 'dry', slug: 'beauty-moisturizer-best-general', general: false },
    { when: (p) => p.skin === 'oily', slug: 'beauty-moisturizer-best-general-3', general: false },
    { when: always, slug: 'skincare-products-sensitive-skin-ko', general: false },
  ],
  sun: [
    { when: (p) => p.skin === 'oily', slug: 'beauty-suncare-best-oily-skin', general: false },
    { when: (p) => p.skin === 'sens', slug: 'sunscreens-sensitive-skin-ko', general: false },
    { when: always, slug: 'sunscreens-ko', general: true },
  ],
  base: [
    { when: (p) => p.skin === 'dry', slug: 'beauty-base-makeup-best-general-4', general: false },
    { when: (p) => p.skin === 'oily', slug: 'beauty-base-makeup-best-general', general: false },
    { when: always, slug: 'beauty-base-makeup-best-general-2', general: true },
  ],
  eye: [{ when: always, slug: 'beauty-eye-makeup-best-general-4', general: true }],
  lip: [
    { when: (p) => p.skin === 'dry', slug: 'beauty-lip-best-general-3', general: true },
    { when: always, slug: 'beauty-lip-best-general', general: true },
  ],
};

/** 가성비 탭 질문. 베이스는 맞는 질문이 없습니다. */
export const VALUE_SLUGS: Record<Category, string | null> = {
  cleansing: 'beauty-cleansing-transactional-general',
  toner: 'beauty-toner-transactional-general',
  serum: 'beauty-serum-transactional-general',
  cream: 'beauty-moisturizer-transactional-general',
  sun: 'sunscreens-offer-value-money-ko',
  base: null,
  eye: 'beauty-eye-makeup-transactional-general',
  lip: 'beauty-lip-transactional-general',
};

/** 질문 slug마다 어느 종류의 제품으로 볼지. 한 질문이 두 종류에 쓰이지 않습니다. */
export function questionCategory(slug: string): Category {
  for (const c of CATEGORY_IDS) {
    if (FIT_RULES[c].some((r) => r.slug === slug) || VALUE_SLUGS[c] === slug) return c;
  }
  throw new Error(`unknown question slug: ${slug}`);
}

export const ALL_QUESTION_SLUGS = [
  ...new Set([
    ...CATEGORY_IDS.flatMap((c) => FIT_RULES[c].map((r) => r.slug)),
    ...CATEGORY_IDS.map((c) => VALUE_SLUGS[c]).filter((s): s is string => !!s),
  ]),
];

export const MIN_AI = 2;
export const TAB_LIMIT = 3;
export const TABLE_LIMIT = 6;

export const shoppingUrl = (name: string) =>
  `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(name)}`;
