import { OG_SIZE, ogImage } from '@/lib/og';
import rawCatalog from '@/data/catalog.json';
import { categoryLabel, questionCategory } from '@/lib/config';
import { findRun, follow, headline, unitOf } from '@/lib/followed';
import type { Catalog } from '@/lib/types';
import { weekText } from '@/components/Report';

export const alt = '한 겹: 화장품을 사기 전에 가진 것과 겹치는지 확인하는 화장대';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  const { start } = headline(rawCatalog as Catalog);
  const c = questionCategory(start.slug);
  const { bought } = follow(findRun(start.slug, start.ai)!);
  return ogImage({
    eyebrow: '이 화장품, 사도 될까요?',
    title: `AI 말대로 8주 동안 샀다면 ${categoryLabel(c)} ${bought.length}${unitOf(c)}`,
    sub: `${start.ai}가 맨 먼저 꼽은 제품: ${bought.map((b) => b.name.split(' ')[0]).join(', ')}. 사기 전에, 집에 있는 것부터 확인하세요.`,
    week: weekText,
  });
}
