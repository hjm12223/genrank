/** 랜딩 페이지에 보여 줄 실제 데이터 (서버에서만 씁니다). 지어낸 예시 없이 data/catalog.json에서 고릅니다. */
import rawCatalog from '@/data/catalog.json';
import { FIT_RULES, VALUE_SLUGS } from './config';
import { recommend } from './recommend';
import { checkPurchase, overlaps, topProducts } from './check';
import { pickQuotes } from './quotes';
import { readQuotes } from './quotes.server';
import type { Catalog, Category, Profile, SavedItem } from './types';

const catalog = rawCatalog as Catalog;

/** 예시로 쓰는 프로필: 건성, 수분 부족 */
export const SAMPLE_PROFILE: Profile = { skin: 'dry', concern: 'water', first: 'fit' };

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

/** 첫 화면의 발견: 가장 겹치기 쉬운 종류와 가장 덜 겹치는 종류. 짝이 10쌍은 되는 종류만 견줍니다. */
export function overlapStory() {
  const rows = overlaps(catalog).filter((o) => o.pairs >= 10);
  if (rows.length < 2) return null;
  // 질문이 3개 이상인 종류 가운데 가장 높은 것을 제목으로 씁니다 (질문이 1~2개면 겹치는 것이 당연해서)
  const top = rows.find((o) => o.questions.length >= 3) ?? rows[0];
  return { rows, top, low: rows[rows.length - 1] };
}

/** 실제 데이터로 만든 판단 예시, 답마다 하나씩: 겹치는 짝, 쓰임이 다른 짝, 근거가 모자라 비교하지 못하는 짝 */
export function checkSamples() {
  const find = (order: Category[], reason: 'covered' | 'different' | 'thin') => {
    for (const category of order) {
      const top = topProducts(catalog, category, 8);
      // 근거가 모자란 제품은 상위 목록 밖에 있습니다
      for (const item of reason === 'thin' ? topProducts(catalog, category, 40) : top)
        for (const o of top) {
          if (o.productId === item.productId) continue;
          const own: SavedItem = { ...o, status: 'own', savedAt: '' };
          const result = checkPurchase(catalog, item, [own], null);
          if (result.reason !== reason || !result.evidence) continue;
          const quotes = readQuotes(result.evidence.slug);
          const ids = reason === 'covered' ? [item.productId, own.productId] : [item.productId];
          // 근거를 끝까지 보여 줄 수 있는 짝만: 한 AI가 둘 다 꼽았고, 제품마다 원문 문장이 있음
          if (!quotes || (reason === 'covered' && !result.evidence.both) || pickQuotes(quotes, ids).lead.length < ids.length) continue;
          return { item, own, result, quotes, quoted: reason === 'covered' ? [item, own] : [item] };
        }
    }
    return null;
  };
  return [find(['sun', 'cream', 'base'], 'covered'), find(['serum', 'toner', 'cream'], 'different'), find(['cream', 'base', 'sun'], 'thin')].filter((x) => x !== null);
}
