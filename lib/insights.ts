import { josa } from './josa';
import { FIT_RULES, MIN_AI, VALUE_SLUGS, categoryLabel } from './config';
import type { Catalog, Category, Profile, SavedItem } from './types';

const be = (w: string) => `${w}${josa(w, '이에요', '예요')}`;
const shortQ = (t: string) => t.replace(/\s*(을|를)?\s*(추천|알려)\s*(해)?\s*(줘|주세요|줄래)[.?!]*\s*$/, '').trim() || t;

export type Mention = { slug: string; text: string; aiCount: number; aiTotal: number; mentions4w: number; kind: 'fit' | 'value' };

export type Insight = {
  productId: string;
  name: string;
  category: Category;
  rank: number | null;
  /** 지난주보다 오른 계단 수 (+), 내려가면 (-), 새로 들어왔거나 모르면 null */
  change: number | null;
  /** 이 제품을 꼽은 질문들. AI가 많이 꼽은 순 */
  mentions: Mention[];
  /** 가장 많이 함께 꼽은 질문의 AI 수 */
  best: { aiCount: number; aiTotal: number } | null;
  mentions4w: number;
  inMyFit: boolean;
};

export function insight(catalog: Catalog, productId: string, profile: Profile | null, fallback?: SavedItem): Insight {
  const p = catalog.products[productId];
  const category = p?.category ?? fallback!.category;
  const r = catalog.ranks?.[productId];
  const mentions: Mention[] = [];
  for (const q of Object.values(catalog.questions)) {
    const item = q.items.find((i) => i.productId === productId);
    if (!item) continue;
    const kind = Object.values(VALUE_SLUGS).includes(q.slug) ? 'value' : 'fit';
    mentions.push({ slug: q.slug, text: shortQ(q.text), aiCount: item.aiCount, aiTotal: item.aiTotal, mentions4w: item.mentions4w, kind });
  }
  mentions.sort((a, b) => b.aiCount - a.aiCount || b.mentions4w - a.mentions4w);
  const fitSlug = profile ? FIT_RULES[category].find((x) => x.when(profile))!.slug : null;
  return {
    productId,
    name: p?.name ?? fallback?.name ?? productId,
    category,
    rank: r?.rank ?? null,
    change: r && r.previousRank != null ? r.previousRank - r.rank : null,
    mentions,
    best: mentions[0] ? { aiCount: mentions[0].aiCount, aiTotal: mentions[0].aiTotal } : null,
    mentions4w: Math.max(0, ...mentions.map((m) => m.mentions4w)),
    inMyFit: !!fitSlug && mentions.some((m) => m.slug === fitSlug && m.aiCount >= MIN_AI),
  };
}

/** 비교 결과를 문장 몇 개로 정리합니다. 순위표처럼 숫자를 늘어놓지 않습니다. */
export function compareSummary(list: Insight[]): string[] {
  const out: string[] = [];
  const agreed = list.filter((x) => x.best).sort((a, b) => b.best!.aiCount / b.best!.aiTotal - a.best!.aiCount / a.best!.aiTotal);
  if (agreed.length) {
    const top = agreed[0];
    out.push(`AI가 가장 많이 함께 꼽은 건 ${be(top.name)}. 한 질문에서 AI ${top.best!.aiTotal}곳 중 ${top.best!.aiCount}곳이 꼽았어요.`);
  } else {
    out.push('고른 제품은 이번 주 AI 질문 답변에 함께 나오지 않았어요.');
  }
  const mine = list.filter((x) => x.inMyFit);
  if (mine.length) out.push(`내 조건 질문에도 나온 제품은 ${be(mine.map((x) => x.name).join(', '))}.`);
  const up = list.filter((x) => (x.change ?? 0) > 0).sort((a, b) => b.change! - a.change!);
  if (up.length) out.push(`지난주보다 가장 많이 오른 건 ${be(up[0].name)}.`);
  if (new Set(list.map((x) => x.category)).size > 1) out.push('종류가 서로 달라서 순위는 각자의 분야 안에서 본 거예요.');
  return out;
}

export type RoutineStep = { category: Category; label: string; item: SavedItem | null };

export const MORNING: Category[] = ['cleansing', 'toner', 'serum', 'cream', 'sun', 'base', 'eye', 'lip'];
export const EVENING: Category[] = ['cleansing', 'toner', 'serum', 'cream'];

/** 담은 제품을 단계별로 놓습니다. 가지고 있는 제품을 먼저, 그다음 최근에 담은 제품. */
export function routine(saved: SavedItem[], steps: Category[]): RoutineStep[] {
  return steps.map((category) => {
    const mine = saved.filter((s) => s.category === category);
    const item = mine.find((s) => s.status === 'own') ?? mine[0] ?? null;
    return { category, label: categoryLabel(category), item };
  });
}
