import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import rawCatalog from '@/data/catalog.json';
import { Logo } from '@/components/Logo';
import { Followed } from '@/components/landing/Followed';
import { categoryLabel, questionCategory } from '@/lib/config';
import { ais, bySlug, follow, findRun, followed, questions, unitOf } from '@/lib/followed';
import { genrankQuestionUrl } from '@/lib/genrank-links';
import { shortDate } from '@/lib/later';
import { shortQ } from '@/lib/recommend';
import type { Catalog } from '@/lib/types';
import { weekText } from '@/lib/week';
import '../../landing.css';

const catalog = rawCatalog as Catalog;
export const dynamicParams = false;
export const generateStaticParams = () => questions.map((slug) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const q = catalog.questions[slug];
  if (!q) return {};
  const top = bySlug(slug)[0];
  const unit = unitOf(questionCategory(slug));
  return {
    title: `‘${shortQ(q.text)}’ AI 말대로 8주 동안 샀다면 | 한 겹`,
    description: `${top.ai}가 맨 먼저 꼽은 제품을 매주 샀다면 ${top.n}${unit}. AI ${ais.length}곳의 8주 기록을 견줘 봐요. GenRank.com 측정 기준.`,
    alternates: { canonical: `/if/${slug}` },
  };
}

export default async function IfPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const q = catalog.questions[slug];
  if (!q || !questions.includes(slug)) notFound();
  const category = questionCategory(slug);
  const label = categoryLabel(category);
  const list = bySlug(slug);
  return (
    <div className="landing">
      <header className="l-nav">
        <a href="/" className="l-brand" aria-label="한 겹 처음 화면">
          <Logo />
        </a>
        <a className="l-cta small" href="/">
          사기 전에 확인하기
        </a>
      </header>
      <main className="if-main">
        <h1>‘{shortQ(q.text)}’</h1>
        <Followed start={{ slug, ai: list[0].ai }} page />
        <h2>AI마다 쌓인 {label}</h2>
        <ul className="if-list">
          {list.map(({ ai, n }) => (
            <li key={ai}>
              <p>
                {ai}
                <b>
                  {n}
                  {unitOf(category)}
                </b>
              </p>
              <small>{follow(findRun(slug, ai)!).bought.map((b) => b.name).join(', ')}</small>
            </li>
          ))}
        </ul>
        <p className="fol-note">
          {shortDate(followed.weeks[0])} 주부터 {weekText}까지 8번. 많이 쌓였다고 나쁜 AI라는 뜻도, 적다고 더 좋은 제품이라는 뜻도 아니에요. <a href={`/q/${slug}`}>이번 주 AI 답 모아 보기</a>{' '}
          <a href={genrankQuestionUrl(slug)} target="_blank" rel="noopener">
            GenRank.com 질문
          </a>
        </p>
      </main>
    </div>
  );
}
