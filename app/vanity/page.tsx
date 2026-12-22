import type { Metadata } from 'next';
import VanityApp from '@/components/VanityApp';
import { HomeReport } from '@/components/Report';

export const metadata: Metadata = {
  title: '내 화장대 열기 | AI가 꼽은 화장품을 내 피부에 맞춰',
  description: '피부 타입과 고민을 고르고, 클렌징부터 립까지 AI 6곳이 꼽은 제품을 맞춤, 핫한, 새로 뜬, 가성비로 골라 화장대에 담아요.',
  alternates: { canonical: '/vanity' },
};

export default function VanityPage() {
  return <VanityApp report={<HomeReport />} />;
}
