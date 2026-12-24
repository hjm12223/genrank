import type { Metadata } from 'next';
import Landing from '@/components/landing/Landing';
import { SITE, jsonLd } from '@/lib/site';
import rawCatalog from '@/data/catalog.json';
import { categoryLabel, questionCategory } from '@/lib/config';
import { findRun, follow, headline, unitOf } from '@/lib/followed';
import type { Catalog } from '@/lib/types';
import './landing.css';

const { start } = headline(rawCatalog as Catalog);
const kind = questionCategory(start.slug);
const pile = `${categoryLabel(kind)} ${follow(findRun(start.slug, start.ai)!).bought.length}${unitOf(kind)}`;
const description = `AI가 맨 먼저 꼽은 화장품을 8주 동안 매번 샀다면 몇 개가 쌓일까요? ${start.ai}의 한 질문에서는 ${pile}이었어요. 사기 전에, 집에 있는 것과 쓰임이 겹치는지 확인하세요.`;

export const metadata: Metadata = {
  title: `이 화장품, 사도 될까요? AI 말대로 8주 샀다면 ${pile} | 한 겹`,
  description,
  alternates: { canonical: '/' },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          '@type': 'WebApplication',
          name: '한 겹',
          url: SITE,
          inLanguage: 'ko',
          applicationCategory: 'LifestyleApplication',
          operatingSystem: 'Web',
          isAccessibleForFree: true,
          description,
        })}
      />
      <Landing />
    </>
  );
}
