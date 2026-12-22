/** 랜딩 페이지에 보여 줄 실제 데이터 (서버에서만 씁니다). 지어낸 예시 없이 data/catalog.json에서 고릅니다. */
import rawCatalog from '@/data/catalog.json';
import { CATEGORIES, FIT_RULES, TABS, VALUE_SLUGS, categoryLabel } from './config';
import { recommend, shortQ, type Rec } from './recommend';
import type { Catalog, Category, Profile, SavedItem, Tab } from './types';

const catalog = rawCatalog as Catalog;

/** 예시로 쓰는 프로필: 건성, 수분 부족 */
export const SAMPLE_PROFILE: Profile = { skin: 'dry', concern: 'water', first: 'fit' };

export type TabSample = { tab: Tab; label: string; rec: Rec; source?: string };

/** 네 탭 모두 제품이 있는 첫 종류를 골라, 탭마다 첫 제품을 돌려줍니다. */
export function tabSamples(): { category: Category; samples: TabSample[] } | null {
  const order: Category[] = ['serum', 'cream', 'toner', 'sun', 'cleansing', 'lip', 'eye', 'base'];
  for (const category of order) {
    const samples = TABS.map((t) => {
      const r = recommend(catalog, category, t.id, SAMPLE_PROFILE);
      const source = r.source?.kind === 'question' ? r.source.slug : undefined;
      return r.items[0] ? { tab: t.id, label: t.label, rec: r.items[0], source } : null;
    });
    if (samples.every(Boolean)) return { category, samples: samples as TabSample[] };
  }
  return null;
}

/** 이번 주 AI 3곳 이상이 함께 꼽은 제품 이름 (흐르는 띠에 씀) */
export function weeklyNames(limit = 18) {
  const best = new Map<string, number>();
  for (const q of Object.values(catalog.questions))
    for (const i of q.items) if (i.aiCount >= 3) best.set(i.productId, Math.max(best.get(i.productId) ?? 0, i.aiCount));
  return [...best.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => ({ id, name: (catalog.products[id]?.name ?? id).replace(/\s[–—-]\s/g, ' '), category: catalog.products[id]?.category }))
    .filter((p): p is { id: string; name: string; category: Category } => !!p.category);
}

/** '질문에 따라 답이 갈린' 발견 하나 */
export function splitStory() {
  for (const c of CATEGORIES) {
    const d = catalog.discoveries?.[c.id]?.find((x) => x.kind === 'split');
    if (d?.kind !== 'split') continue;
    const qa = catalog.questions[d.a.slug];
    const qb = catalog.questions[d.b.slug];
    const p = catalog.products[d.productId];
    if (!qa || !qb || !p) continue;
    return {
      category: c.id,
      label: categoryLabel(c.id),
      productId: d.productId,
      name: p.name,
      slug: p.slug,
      a: { slug: d.a.slug, text: shortQ(qa.text), count: d.a.aiCount, total: d.a.aiTotal },
      b: { slug: d.b.slug, text: shortQ(qb.text), count: 0, total: d.b.aiTotal },
    };
  }
  return null;
}

/** 종류별로 GenRank에서 읽는 질문 수 */
export function questionCount(c: Category) {
  return new Set([...FIT_RULES[c].map((r) => r.slug), ...(VALUE_SLUGS[c] ? [VALUE_SLUGS[c]!] : [])]).size;
}

export const totalQuestions = Object.keys(catalog.questions).length;
export const totalProducts = Object.keys(catalog.products).length;

/** 히어로 3D 화장대에 올려 둘 예시 제품: 예시 프로필의 맞춤 1위를 종류마다 하나씩 (트레이는 6칸) */
export function demoSaved(): SavedItem[] {
  const order: Category[] = ['serum', 'cream', 'toner', 'lip', 'sun', 'cleansing'];
  const out: SavedItem[] = [];
  for (const category of order) {
    const r = recommend(catalog, category, 'fit', SAMPLE_PROFILE).items[0];
    if (r) out.push({ productId: r.productId, name: r.name, category, status: 'want', savedAt: '2026-12-20T00:00:00.000Z' });
  }
  return out;
}
