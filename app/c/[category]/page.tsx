import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import VanityApp from '@/components/VanityApp';
import { CategoryReport } from '@/components/Report';
import { overlaps } from '@/lib/check';
import { CATEGORY_IDS, categoryLabel, isCategory } from '@/lib/config';
import catalog from '@/data/catalog.json';
import type { Catalog } from '@/lib/types';

export const dynamicParams = false;
export const generateStaticParams = () => CATEGORY_IDS.map((category) => ({ category }));

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const label = categoryLabel(category);
  const o = overlaps(catalog as Catalog).find((x) => x.category === category);
  const fact = o ? `${o.pairs}쌍 중 ${o.shared}쌍이 겹쳐요` : '가진 것부터 확인해요';
  return {
    title: `${label}, 하나 더 사도 될까? ${fact} | 내 화장대`,
    description: `이번 주 AI 2곳 이상이 꼽은 ${label} 제품을 둘씩 짝지어, 같은 질문의 답인지 셌어요. 사려는 ${label} 제품이 가진 것과 겹치는지도 바로 확인해요. ${(catalog as Catalog).weekStart} 주 GenRank.com 데이터 기준.`,
    alternates: { canonical: `/c/${category}` },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  return <VanityApp initialCategory={category} report={<CategoryReport category={category} />} />;
}
