import rawCatalog from '@/data/catalog.json';
import { categoryLabel, questionCategory } from '@/lib/config';
import { bySlug, questions, unitOf } from '@/lib/followed';
import { OG_SIZE, ogImage } from '@/lib/og';
import { shortQ } from '@/lib/recommend';
import type { Catalog } from '@/lib/types';
import { weekText } from '@/lib/week';

export const alt = 'AI가 맨 먼저 꼽은 제품을 8주 동안 매번 샀다면 쌓이는 수';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const generateStaticParams = () => questions.map((slug) => ({ slug }));

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = questions.includes(slug) ? slug : questions[0];
  const c = questionCategory(s);
  const [top] = bySlug(s);
  return ogImage({
    eyebrow: `‘${shortQ((rawCatalog as Catalog).questions[s].text)}’`,
    title: `${top.ai} 말대로 8주 동안 샀다면 ${categoryLabel(c)} ${top.n}${unitOf(c)}`,
    sub: '맨 먼저 꼽은 제품을 매번 샀다고 가정하고 셌어요. 사기 전에, 집에 있는 것부터 확인하세요.',
    week: weekText,
  });
}
