/**
 * 서버에서 그리는 보고 영역. 첫 HTML에 데이터와 GenRank.com 링크가 들어가게 합니다 (검색 노출, 링크 확인용).
 * 화면 위쪽의 화장대와 추천은 브라우저에서 움직이고, 이 영역은 같은 데이터를 글로 정리합니다.
 */
import rawCatalog from '@/data/catalog.json';
import { CATEGORIES, FIT_RULES, MIN_AI, VALUE_SLUGS, categoryLabel } from '@/lib/config';
import { discoveriesFor, type DiscoveryView } from '@/lib/discoveries';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/genrank-links';
import { shortQ } from '@/lib/recommend';
import { isStale, weekText } from '@/lib/week';
import { overlaps } from '@/lib/check';
export { isStale, weekText };
import type { Catalog, Category } from '@/lib/types';
import { ProductArt, productTone } from './art/ProductArt';

const catalog = rawCatalog as Catalog;

export function categoryQuestions(c: Category) {
  const slugs = [...new Set([...FIT_RULES[c].map((r) => r.slug), ...(VALUE_SLUGS[c] ? [VALUE_SLUGS[c]!] : [])])];
  return slugs.map((slug) => catalog.questions[slug]).filter((q) => !!q);
}

function Discovery({ d, category }: { d: DiscoveryView; category: Category }) {
  const p = catalog.products[d.productId];
  return (
    <li className="finding">
      <span className="finding-art" style={{ ['--tone' as string]: productTone(category, d.productId) }}>
        <ProductArt category={category} id={d.productId} size={30} />
      </span>
      <div>
        <h3>{d.title}</h3>
        <p>{d.body}</p>
        <p className="finding-links">
          근거:{' '}
          {d.questions.map((q, i) => (
            <span key={q.slug}>
              {i > 0 && ', '}
              <a href={`/q/${q.slug}`}>‘{q.text}’ 답 모아 보기</a> (
              <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noopener">
                GenRank.com 질문
              </a>
              )
            </span>
          ))}
          {', '}
          <a href={genrankEntityUrl(p?.slug)} target="_blank" rel="noopener">
            GenRank.com 제품 페이지
          </a>
          . <span className="week">{weekText}</span>
        </p>
      </div>
    </li>
  );
}

export function CategoryReport({ category }: { category: Category }) {
  const label = categoryLabel(category);
  const findings = discoveriesFor(catalog, category);
  const questions = categoryQuestions(category);
  const overlap = overlaps(catalog).find((o) => o.category === category);
  const moved = [...(catalog.hot[category] ?? []), ...(catalog.rising[category] ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 6);

  return (
    <section className="report" aria-labelledby="report-title">
      <h2 id="report-title">{label}, 하나 더 사도 될까요?</h2>
      {overlap && (
        <p className="report-lead">
          이번 주 AI 2곳 이상이 꼽은 {label} 제품을 둘씩 짝지으면 {overlap.pairs}쌍 중 <strong>{overlap.shared}쌍</strong>이 같은 질문의 답이었어요. 이런 짝은 하나만
          있어도 된다고 봐요.{category === 'eye' && ' 아이는 마스카라 질문만 있어 비율이 높게 나와요.'} <a href="/vanity">내가 가진 것과 겹치는지 확인하기</a>
        </p>
      )}
      {isStale() && <p className="warn">이 데이터는 {catalog.weekStart} 주 측정이에요. 새 주 데이터로 아직 갱신되지 않았어요.</p>}
      {findings.length ? (
        <ul className="findings">
          {findings.map((d) => (
            <Discovery key={d.productId} d={d} category={category} />
          ))}
        </ul>
      ) : (
        <p className="report-empty">이번 주 {label} 질문은 서로 견줄 만큼 많지 않아 따로 찾은 것이 없어요. 아래 질문별 답을 확인해 보세요.</p>
      )}

      <div className="report-grid">
        <div>
          <h3 className="report-h">AI에게 물어본 {label} 질문</h3>
          <ul className="qlist">
            {questions.map((q) => {
              const n = q.items.filter((i) => i.aiCount >= MIN_AI).length;
              return (
                <li key={q.slug}>
                  <a href={`/q/${q.slug}`}>‘{shortQ(q.text)}’</a>
                  <span className="muted"> AI 2곳 이상이 꼽은 제품 {n}개</span>
                  <a className="ext" href={genrankQuestionUrl(q.slug)} target="_blank" rel="noopener">
                    GenRank.com
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <h3 className="report-h">분야 순위에서 움직인 {label}</h3>
          {moved.length ? (
            <ol className="qlist">
              {moved.map((r) => (
                <li key={r.productId}>
                  <a href={genrankEntityUrl(catalog.products[r.productId]?.slug)} target="_blank" rel="noopener">
                    {catalog.products[r.productId]?.name}
                  </a>
                  <span className="muted">
                    {' '}
                    {r.previousRank == null ? '이번 주 새로 들어옴' : r.previousRank > 50 ? '50위 밖에서 올라옴' : `${r.previousRank - r.rank}계단 오름`}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="report-empty">이번 주에는 눈에 띄게 움직인 제품이 없어요.</p>
          )}
          <p className="finding-links">
            <a href={genrankCategoryUrl(category)} target="_blank" rel="noopener">
              GenRank.com {label} 분야 순위 전체 보기
            </a>{' '}
            <span className="week">{weekText}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

export function HomeReport() {
  const rows = CATEGORIES.flatMap((c) => discoveriesFor(catalog, c.id).slice(0, 1).map((d) => ({ c: c.id, d })));
  return (
    <section className="report" aria-labelledby="report-title">
      <h2 id="report-title">이번 주 AI 답에서 찾은 것</h2>
      {isStale() && <p className="warn">이 데이터는 {catalog.weekStart} 주 측정이에요. 새 주 데이터로 아직 갱신되지 않았어요.</p>}
      <ul className="findings">
        {rows.map(({ c, d }) => (
          <Discovery key={`${c}-${d.productId}`} d={d} category={c} />
        ))}
      </ul>
      <p className="finding-links">
        종류별로 더 보기:{' '}
        {CATEGORIES.map((c, i) => (
          <span key={c.id}>
            {i > 0 && ', '}
            <a href={`/c/${c.id}`}>{c.label}</a>
          </span>
        ))}
      </p>
    </section>
  );
}
