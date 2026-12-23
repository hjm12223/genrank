import rawCatalog from '@/data/catalog.json';
import { CATEGORY_IDS, categoryLabel, isCategory } from '@/lib/config';
import { discoveriesFor } from '@/lib/discoveries';
import { OG_SIZE, ogImage } from '@/lib/og';
import type { Catalog } from '@/lib/types';
import { weekText } from '@/components/Report';

export const alt = '종류별로 AI가 꼽은 화장품과 겹치는 비율';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const generateStaticParams = () => CATEGORY_IDS.map((category) => ({ category }));

export default async function Image({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const c = isCategory(category) ? category : 'serum';
  const d = discoveriesFor(rawCatalog as Catalog, c)[0];
  return ogImage({
    eyebrow: `${categoryLabel(c)}, 하나 더 사기 전에`,
    title: d ? d.title : `피부 타입별로 AI가 꼽은 ${categoryLabel(c)}`,
    sub: d ? d.body.slice(0, 90) + (d.body.length > 90 ? '…' : '') : '맞춤, 핫한, 새로 뜬, 가성비로 나눠 보여 드려요.',
    week: weekText,
  });
}
