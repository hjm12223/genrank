import rawCatalog from '@/data/catalog.json';
import { ALL_QUESTION_SLUGS, MIN_AI } from '@/lib/config';
import { OG_SIZE, ogImage } from '@/lib/og';
import { shortQ } from '@/lib/recommend';
import type { Catalog } from '@/lib/types';
import { weekText } from '@/components/Report';

const catalog = rawCatalog as Catalog;
export const alt = '질문 하나에 AI들이 꼽은 화장품';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const generateStaticParams = () => [...new Set(ALL_QUESTION_SLUGS)].filter((s) => catalog.questions[s]).map((slug) => ({ slug }));

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const q = catalog.questions[slug];
  const top = q?.items.filter((i) => i.aiCount >= MIN_AI).slice(0, 3) ?? [];
  return ogImage({
    eyebrow: 'AI에게 물었어요',
    title: q ? `‘${shortQ(q.text)}’` : '질문',
    sub: top.map((i) => `${catalog.products[i.productId]?.name} (AI ${i.aiCount}곳)`).join(', ') || '이번 주 답을 모았어요.',
    week: weekText,
  });
}
