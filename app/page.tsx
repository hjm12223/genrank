import type { Metadata } from 'next';
import Landing from '@/components/landing/Landing';
import { SITE, jsonLd } from '@/lib/site';
import './landing.css';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          '@type': 'WebApplication',
          name: '내 화장대',
          url: SITE,
          inLanguage: 'ko',
          applicationCategory: 'LifestyleApplication',
          operatingSystem: 'Web',
          isAccessibleForFree: true,
          description: '화장품을 사기 전에 이미 가진 제품과 쓰임이 겹치는지 확인하는 웹앱',
        })}
      />
      <Landing />
    </>
  );
}
