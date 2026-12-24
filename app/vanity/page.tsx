import type { Metadata } from 'next';
import VanityApp from '@/components/VanityApp';
import { ExampleCard } from '@/components/ExampleCard';
import { checkSamples } from '@/lib/landing';
import { HomeReport } from '@/components/Report';

export const metadata: Metadata = {
  title: '사기 전에 확인하기 | 한 겹',
  description: '살 화장품과 가진 화장품을 고르면 있는 것부터 쓸지, 사도 될지 답해요. AI 6곳의 답변 원문을 근거로 보여 주고, 개봉일을 넣으면 남은 사용 기간도 알려 줘요.',
  alternates: { canonical: '/vanity' },
};

export default function VanityPage() {
  const [sample] = checkSamples();
  return <VanityApp report={<HomeReport />} example={sample && <ExampleCard sample={sample} />} exampleItem={sample?.item} />;
}
