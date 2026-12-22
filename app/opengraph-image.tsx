import { OG_SIZE, ogImage } from '@/lib/og';
import { weekText } from '@/components/Report';

export const alt = '내 화장대: AI가 꼽은 화장품을 내 피부에 맞춰 골라 담는 화장대';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogImage({
    eyebrow: '내 화장대',
    title: 'AI 6곳이 꼽은 화장품을 내 피부에 맞춰',
    sub: '피부 타입과 고민을 고르면 클렌징부터 립까지 맞춤 추천을 골라 담아요.',
    week: weekText,
  });
}
