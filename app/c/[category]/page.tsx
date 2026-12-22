import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import VanityApp from '@/components/VanityApp';
import { CategoryReport } from '@/components/Report';
import { josa } from '@/lib/josa';
import { CATEGORY_IDS, categoryLabel, isCategory } from '@/lib/config';
import catalog from '@/data/catalog.json';
import type { Catalog } from '@/lib/types';

export const dynamicParams = false;
export const generateStaticParams = () => CATEGORY_IDS.map((category) => ({ category }));

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const label = categoryLabel(category);
  return {
    title: `${label} 추천: 피부 타입별로 AI가 꼽은 ${label} | 내 화장대`,
    description: `건성, 지성, 민감성 피부에 맞춰 AI가 꼽은 ${label}${josa(label, '과', '와')} 이번 주 순위가 오른 ${label}, 새로 뜬 ${label}, 가성비 ${label}${josa(label, '을', '를')} 골라 드려요. ${(catalog as Catalog).weekStart} 주 GenRank 데이터 기준.`,
    alternates: { canonical: `/c/${category}` },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  return <VanityApp initialCategory={category} report={<CategoryReport category={category} />} />;
}
