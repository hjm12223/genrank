'use client';
/** 화장대에서 제품을 눌러 확대했을 때 옆에 나오는 상세: 성분표, 순위, AI가 꼽은 질문과 원문 */
import { useEffect, useState, type RefObject } from 'react';
import { ArrowLeft, ArrowSquareOut, BagSimple, CheckCircle, MagnifyingGlass, Warning } from '@phosphor-icons/react';
import rawCatalog from '@/data/catalog.json';
import rawIngredients from '@/data/ingredients.json';
import { isCustom } from '@/lib/check';
import { benefitsOf, FACTS_CHECKED_AT, type Fact } from '@/lib/benefits';
import { categoryLabel, shoppingUrl, SKIN_LABEL } from '@/lib/config';
import { ingredientGroups, productFacts, type IngredientSheet, type ShelfItem } from '@/lib/detail';
import { genrankEntityUrl } from '@/lib/genrank-links';
import type { Catalog, Profile, QuoteFile, SavedItem } from '@/lib/types';
import { todayLocal, usage, usageText } from '@/lib/usage';
import { weekText } from '@/lib/week';
import { QuoteList } from './Quotes';
import { GoalBulbs } from './SkinMap';

const catalog = rawCatalog as Catalog;
const sheets = rawIngredients.products as Record<string, IngredientSheet>;

function useQuoteFile(slug?: string) {
  const [state, setState] = useState<{ slug: string; file: QuoteFile | null } | null>(null);
  useEffect(() => {
    if (!slug) return;
    let live = true;
    fetch(`/quotes/${slug}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<QuoteFile>) : null))
      .then((f) => live && setState({ slug, file: f?.week === catalog.weekStart ? f : null }))
      .catch(() => live && setState({ slug, file: null }));
    return () => {
      live = false;
    };
  }, [slug]);
  return state?.slug === slug ? (state?.file ?? null) : null;
}

function Ingredients({ item }: { item: ShelfItem }) {
  const sheet = sheets[item.productId];
  if (!sheet)
    return (
      <section className="pd-sec" aria-labelledby="pd-ing">
        <h3 id="pd-ing">성분표</h3>
        <p className="pd-none">이 제품의 전성분은 아직 확인하지 못했어요. 용기나 포장의 표시를 확인해 주세요.</p>
        {!isCustom(item.productId) && (
          <a className="pd-link" href={`https://search.naver.com/search.naver?query=${encodeURIComponent(`${item.name} 전성분`)}`} target="_blank" rel="noopener noreferrer">
            전성분 검색하기 <ArrowSquareOut size={13} aria-hidden />
            <span className="sr"> (새 창)</span>
          </a>
        )}
      </section>
    );
  const groups = ingredientGroups(sheet.items);
  const [y, m, d] = sheet.checkedAt.split('-').map(Number);
  return (
    <section className="pd-sec" aria-labelledby="pd-ing">
      <h3 id="pd-ing">
        성분표 <span>{sheet.items.length}개</span>
      </h3>
      <details className="pd-all">
        <summary>전성분 모두 보기</summary>
      {groups.length > 0 && (
        <dl className="pd-groups">
          {groups.map((g) => (
            <div key={g.label}>
              <dt>{g.label}</dt>
              <dd>{g.items.join(', ')}</dd>
            </div>
          ))}
        </dl>
      )}
        <ol>
          {sheet.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ol>
      </details>
      <p className="pd-src">
        {sheet.note && <>{sheet.note} </>}
        출처:{' '}
        <a href={sheet.url} target="_blank" rel="noopener noreferrer">
          {sheet.source} ‘{sheet.listedAs}’
        </a>
        , {y}년 {m}월 {d}일 확인. 묶음은 흔히 쓰는 배합 목적이고 효과나 함량을 뜻하지 않아요. 리뉴얼로 달라질 수 있으니 용기 표시를 함께 확인하세요.
      </p>
    </section>
  );
}

function FactSources({ fact }: { fact: Fact }) {
  return (
    <span className="pd-fact-src">
      출처:{' '}
      {fact.sources.map((s, i) => (
        <span key={s.url}>
          {i > 0 && ', '}
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.title}
          </a>
        </span>
      ))}
    </span>
  );
}

/** 성분 연구로 본, 이 제품이 도움이 될 수 있는 때와 피부 */
function Benefits({ item, profile, onEditProfile }: { item: ShelfItem; profile: Profile | null; onEditProfile: () => void }) {
  const sheet = sheets[item.productId];
  if (!sheet) return null;
  const b = benefitsOf(sheet.items, item.category);
  const goals = new Set<string>(profile ? [profile.concern, ...(profile.wants ?? [])] : []);
  const [y, m, d] = FACTS_CHECKED_AT.split('-').map(Number);
  return (
    <section className="pd-sec" aria-labelledby="pd-help">
      <h3 id="pd-help">이럴 때 도움이 될 수 있어요</h3>
      <GoalBulbs benefits={b} profile={profile} onEdit={onEditProfile} />
      {b.helps.length > 0 ? (
        <dl className="pd-groups">
          {b.helps.map((h) => (
            <div key={h.id} className={goals.has(h.id) ? 'mine' : ''}>
              <dt>{h.label}</dt>
              <dd>{h.by.join(', ')}</dd>
            </div>
          ))}
          {b.skins.length > 0 && (
            <div>
              <dt>맞는 피부</dt>
              <dd>
                {b.skins.map((s) => SKIN_LABEL[s]).join(', ')}
                {profile && b.skins.includes(profile.skin) && <b className="pd-same"> 내 피부 타입이에요</b>}
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="pd-none">
          {b.applies
            ? '효과를 확인한 성분을 찾지 못했어요. 효과가 없다는 뜻은 아니에요.'
            : `성분 연구는 얼굴에 바르고 두는 제품으로 한 것이 대부분이라, ${categoryLabel(item.category)} 제품에는 적용하지 않았어요.`}
        </p>
      )}
      {b.cautions.map((c) => (
        <div key={c.id} className="pd-care">
          <p>
            <Warning size={18} weight="fill" aria-hidden /> {profile?.noScent && c.id === 'fragrance' ? '피하고 싶다고 한 향 성분이 들어 있어요.' : c.text}
          </p>
          <p className="pd-src">
            {c.limit} <FactSources fact={c} />
          </p>
        </div>
      ))}
      {b.facts.length > 0 && (
        <>
          <details className="pd-all">
            <summary>성분별 근거 보기</summary>
            <ul className="pd-why">
              {b.facts.map((f) => (
                <li key={f.id}>
                  <b>{f.label}</b>
                  <p>{f.text}</p>
                  <p className="pd-src">
                    {f.limit} <FactSources fact={f} />
                  </p>
                </li>
              ))}
            </ul>
          </details>
          <p className="pd-src">
            이 제품이 아니라 성분을 다룬 연구예요({y}년 {m}월 {d}일 확인). 제품에 얼마나 들었는지는 알 수 없고, 사람마다 다를 수 있어요. 사기 전 판정에는 쓰지 않아요.
          </p>
        </>
      )}
    </section>
  );
}

export function ProductDetail({
  headingRef,
  item,
  saved,
  profile,
  onEditProfile,
  onBack,
  onBrowse,
  onCheck,
  onToggle,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  item: ShelfItem;
  saved: SavedItem | undefined;
  profile: Profile | null;
  onEditProfile: () => void;
  onBack: () => void;
  onBrowse: () => void;
  onCheck: () => void;
  onToggle: () => void;
}) {
  const { questions, rank } = productFacts(catalog, item.productId);
  const best = questions[0];
  const quotes = useQuoteFile(best?.slug);
  const sheet = sheets[item.productId];
  const own = saved?.status === 'own';
  const left = own ? usage(saved, todayLocal()) : null;
  const mentions = questions.reduce((n, q) => n + q.mentions4w, 0);
  const move = rank?.previousRank != null ? rank.previousRank - rank.rank : null;

  const facts: [string, string][] = [
    ['종류', categoryLabel(item.category)],
    ...(sheet ? ([['용량', sheet.volume]] as [string, string][]) : []),
    ...(best ? ([['꼽은 AI', `${best.aiTotal}곳 중 ${best.aiCount}곳`]] as [string, string][]) : []),
    ...(rank ? ([['분야 순위', `${rank.rank}위${move ? ` (${move > 0 ? '▲' : '▼'}${Math.abs(move)})` : ''}`]] as [string, string][]) : []),
    ...(mentions ? ([['최근 4주 언급', `${mentions}번`]] as [string, string][]) : []),
    ...(left ? ([['사용 기간', usageText(left)]] as [string, string][]) : []),
  ];

  return (
    <article className="pd">
      <button className="pd-back" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden /> 화장대 전체 보기
      </button>
      <h2 id="panel-heading" ref={headingRef} tabIndex={-1} className="panel-title">
        {item.name}
      </h2>
      <p className="pd-status">{own ? '가지고 있어요' : saved ? '살 거예요' : `${best ? '이번 주 AI가 꼽은' : rank ? '분야 순위에 오른' : '목록에 없는'} ${categoryLabel(item.category)}`}</p>
      <dl className="pd-facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {(best || rank) && (
        <p className="pd-src">
          순위와 AI 수의 출처:{' '}
          <a href={genrankEntityUrl(catalog.products[item.productId]?.slug)} target="_blank" rel="noopener">
            GenRank.com
          </a>
          , {weekText}. 3D 모형은 종류를 나타내는 예시라 실제 용기와 달라요.
        </p>
      )}
      <div className="pd-actions">
        <button className="btn primary" onClick={onCheck}>
          <MagnifyingGlass size={17} weight="bold" aria-hidden /> 사기 전 확인
        </button>
        {!own && !isCustom(item.productId) && (
          <button className="btn" aria-pressed={!!saved} onClick={onToggle}>
            {saved ? <CheckCircle size={17} weight="fill" aria-hidden /> : <BagSimple size={17} weight="bold" aria-hidden />}
            {saved ? '담았어요' : '담기'}
          </button>
        )}
        {!isCustom(item.productId) && (
          <a className="btn" href={shoppingUrl(item.name)} target="_blank" rel="noopener noreferrer">
            쇼핑 검색 <ArrowSquareOut size={13} aria-hidden />
            <span className="sr"> (새 창)</span>
          </a>
        )}
      </div>

      <Benefits key={`help-${item.productId}`} item={item} profile={profile} onEditProfile={onEditProfile} />
      <Ingredients key={item.productId} item={item} />

      <section className="pd-sec" aria-labelledby="pd-ai">
        <h3 id="pd-ai">AI가 꼽은 질문</h3>
        {questions.length ? (
          <ul className="pd-qs">
            {questions.map((q) => (
              <li key={q.slug}>
                <a href={`/q/${q.slug}`}>{q.text}</a>
                <b>
                  AI {q.aiTotal}곳 중 {q.aiCount}곳
                </b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pd-none">이번 주에 모은 질문의 답에는 나오지 않았어요.</p>
        )}
        {quotes && <QuoteList key={item.productId} file={quotes} items={[item]} />}
      </section>

      <button className="btn wide" onClick={onBrowse}>
        다른 {categoryLabel(item.category)} 둘러보기
      </button>
    </article>
  );
}
