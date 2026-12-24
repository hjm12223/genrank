import { Logo } from '@/components/Logo';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import rawCatalog from '@/data/catalog.json';
import { ALL_QUESTION_SLUGS, MIN_AI, categoryLabel, questionCategory } from '@/lib/config';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/genrank-links';
import { shortQ } from '@/lib/recommend';
import { SITE, jsonLd } from '@/lib/site';
import type { Catalog } from '@/lib/types';
import { readQuotes } from '@/lib/quotes.server';
import { QuoteList, aiName } from '@/components/Quotes';
import { isStale, weekText } from '@/components/Report';
import { ProductArt, productTone } from '@/components/art/ProductArt';

const catalog = rawCatalog as Catalog;

export const dynamicParams = false;
export const generateStaticParams = () => [...new Set(ALL_QUESTION_SLUGS)].filter((s) => catalog.questions[s]).map((slug) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const q = catalog.questions[slug];
  if (!q) return {};
  const top = q.items.filter((i) => i.aiCount >= MIN_AI).slice(0, 3).map((i) => catalog.products[i.productId]?.name).filter(Boolean);
  return {
    title: `‘${shortQ(q.text)}’ AI 6곳의 답 | 한 겹`,
    description: `‘${q.text}’라고 물었을 때 AI들이 꼽은 제품: ${top.join(', ')}. ${catalog.weekStart} 주 GenRank.com 측정 기준.`,
    alternates: { canonical: `/q/${slug}` },
  };
}

export default async function QuestionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const q = catalog.questions[slug];
  if (!q) notFound();
  const category = questionCategory(slug);
  const label = categoryLabel(category);
  const items = q.items.filter((i) => i.aiCount >= 1);
  const aiTotal = items[0]?.aiTotal ?? 0;
  const quotes = readQuotes(slug);

  return (
    <div className="app qpage" data-ready>
      <header className="top">
        <a className="brand" href="/">
          <Logo />
        </a>
      </header>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          '@type': 'ItemList',
          name: q.text,
          url: `${SITE}/q/${slug}`,
          itemListElement: items
            .filter((i) => i.aiCount >= MIN_AI)
            .map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: catalog.products[i.productId]?.name, url: genrankEntityUrl(catalog.products[i.productId]?.slug) })),
        })}
      />
      <main className="qmain">
        <p className="crumbs">
          <a href="/">한 겹</a> / <a href={`/c/${category}`}>{label}</a>
        </p>
        <h1>‘{q.text}’</h1>
        <p className="lead">
          이 질문을 AI {aiTotal}곳에 물었을 때 꼽힌 제품이에요. 여러 AI가 함께 꼽을수록 위에 놓았어요.{' '}
          <span className="week">출처: GenRank.com, {weekText}</span>
        </p>
        {isStale() && <p className="warn">이 데이터는 {catalog.weekStart} 주 측정이에요. 새 주 데이터로 아직 갱신되지 않았어요.</p>}
        {items.length ? (
          <ol className="qitems">
            {items.map((i) => {
              const p = catalog.products[i.productId];
              return (
                <li key={i.productId} className={i.aiCount >= MIN_AI ? '' : 'weak'}>
                  <span className="finding-art" style={{ ['--tone' as string]: productTone(category, i.productId) }}>
                    <ProductArt category={category} id={i.productId} size={26} />
                  </span>
                  <div>
                    <h2>{p?.name ?? i.productId}</h2>
                    <p>
                      AI {i.aiTotal}곳 중 {i.aiCount}곳이 꼽았어요{i.by ? ` (${i.by.map(aiName).join(', ')})` : ''}
                      {i.mentions4w > 0 ? `, 최근 4주 동안 ${i.mentions4w}번 언급` : ''}.{' '}
                      <a href={genrankEntityUrl(p?.slug)} target="_blank" rel="noopener">
                        GenRank.com 제품 페이지
                      </a>
                    </p>
                    {quotes && <QuoteList file={quotes} items={[{ productId: i.productId, name: p?.name ?? '' }]} />}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="report-empty">이번 주에는 이 질문에서 제품을 꼽은 AI 답이 없어요.</p>
        )}
        <p className="finding-links">
          문장은 AI의 의견이고, 제품을 말한 부분만 옮겼어요. 제품 이름은 GenRank.com이 정리한 기준이에요. 전체 답과 출처:{' '}
          <a href={genrankQuestionUrl(slug)} target="_blank" rel="noopener">
            GenRank.com 질문 페이지
          </a>
          ,{' '}
          <a href={genrankCategoryUrl(category)} target="_blank" rel="noopener">
            GenRank.com {label} 분야 순위
          </a>
          . <span className="week">{weekText}</span>
        </p>
        <p>
          <a className="btn primary" href={`/c/${category}`}>
            {label} 둘러보고 가진 것과 비교하기
          </a>
        </p>
      </main>
    </div>
  );
}
