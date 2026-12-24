import { OG_SIZE, ogImage } from '@/lib/og';
import { weekText } from '@/components/Report';

export const alt = '한 겹: 화장품을 사기 전에 가진 것과 겹치는지 확인하는 화장대';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogImage({
    eyebrow: '화장품 사기 전 겹침 확인',
    title: '이 화장품, 사도 될까요?',
    sub: '집에 있는 것과 겹치는지 보고, 있는 것부터 쓸지 사도 될지 답해요.',
    week: weekText,
  });
}
