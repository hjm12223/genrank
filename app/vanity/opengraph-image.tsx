import { OG_SIZE, ogImage } from '@/lib/og';
import { weekText } from '@/components/Report';

export const alt = '한 겹 화장대: 살 제품과 가진 제품을 고르면 답과 다시 볼 날을 알려 줍니다';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogImage({
    eyebrow: '내 화장대',
    title: '있는 것부터 쓰고, 다시 볼 날을 정해요',
    sub: '가진 화장품을 올려 두면 살 제품과 바로 비교하고, 다 쓸 무렵에 다시 알려 줘요.',
    week: weekText,
  });
}
