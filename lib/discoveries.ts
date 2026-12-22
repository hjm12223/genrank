import { shortQ } from './recommend';
import type { Catalog, Category, Discovery } from './types';

export type DiscoveryView = {
  productId: string;
  /** 한 줄 제목 */
  title: string;
  /** 근거 문장 */
  body: string;
  /** 근거가 된 질문 (링크용) */
  questions: { slug: string; text: string }[];
};

const q = (catalog: Catalog, slug: string) => ({ slug, text: shortQ(catalog.questions[slug]?.text ?? slug) });

export function describe(catalog: Catalog, d: Discovery): DiscoveryView | null {
  const p = catalog.products[d.productId];
  if (!p) return null;
  if (d.kind === 'split') {
    const a = q(catalog, d.a.slug);
    const b = q(catalog, d.b.slug);
    return {
      productId: d.productId,
      title: `${p.name}, 질문에 따라 AI의 답이 갈려요`,
      body: `‘${a.text}’ 질문에서는 AI ${d.a.aiTotal}곳 중 ${d.a.aiCount}곳이 꼽았지만, ‘${b.text}’ 질문에서는 AI ${d.b.aiTotal}곳 중 한 곳도 언급하지 않았어요. 내 조건에 맞는 질문으로 골라 봐야 하는 이유예요.`,
      questions: [a, b],
    };
  }
  if (d.kind === 'hidden') {
    const a = q(catalog, d.q.slug);
    return {
      productId: d.productId,
      title: `${p.name}, 순위에는 없지만 AI가 꼽았어요`,
      body: `GenRank 분야 순위 100위 안에는 없지만, ‘${a.text}’ 질문에서는 AI ${d.q.aiTotal}곳 중 ${d.q.aiCount}곳이 꼽았어요.`,
      questions: [a],
    };
  }
  const qs = d.slugs.map((s) => q(catalog, s));
  return {
    productId: d.productId,
    title: `${p.name}, 조건을 가리지 않고 나와요`,
    body: `이번 주 이 종류의 질문 ${d.total}개 중 ${d.hits}개에서 AI 2곳 이상이 꼽았어요. 피부 타입이나 고민이 달라도 함께 나온 제품이에요.`,
    questions: qs,
  };
}

export function discoveriesFor(catalog: Catalog, c: Category): DiscoveryView[] {
  return (catalog.discoveries?.[c] ?? []).map((d) => describe(catalog, d)).filter((x): x is DiscoveryView => !!x);
}
