'use client';
/**
 * 사기 전에 확인하기. 살 제품을 고르고, 같은 종류로 가진 것을 알려 주면 바로 답합니다.
 * 첫 화면(/)과 화장대(/vanity)가 함께 씁니다. 판단 규칙은 lib/check.ts에 있습니다.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowCounterClockwise, BagSimple, CheckCircle, HandPalm, Question, MagnifyingGlass, Plus, ShoppingBagOpen, X } from '@phosphor-icons/react';
import rawCatalog from '@/data/catalog.json';
import { CATEGORIES, categoryLabel, shoppingUrl } from '@/lib/config';
import { addOwned, checkPurchase, type CheckResult, customItem, isCustom, recheck, searchProducts, topProducts, type Candidate } from '@/lib/check';
import { genrankEntityUrl, genrankQuestionUrl } from '@/lib/genrank-links';
import { useChecks, useProfile, useSaved } from '@/lib/storage';
import { todayLocal } from '@/lib/usage';
import { compareTraits, traitsOf } from '@/lib/traits';
import type { Catalog, Category, Profile, QuoteFile, SavedItem } from '@/lib/types';
import { weekText } from '@/lib/week';
import { ProductArt, productTone } from './art/ProductArt';
import { Opened } from './Opened';
import { Counts, QuoteList } from './Quotes';

const catalog = rawCatalog as Catalog;
/** 바로 눌러 볼 예시: 많이 사는 네 종류의 이번 주 1위 */
const EXAMPLES = (['serum', 'sun', 'cream', 'lip'] as Category[]).flatMap((c) => topProducts(catalog, c, 1));

type SetSaved = (fn: (prev: SavedItem[]) => SavedItem[]) => void;

/** 첫 화면용: 이 브라우저에 저장된 화장대를 읽어 씁니다. example은 서버에서 그린 완성된 판정입니다. */
export function HomeChecker({ example }: { example?: ReactNode }) {
  const [profile] = useProfile();
  const [saved, setSaved] = useSaved();
  return <Checker saved={saved} setSaved={setSaved} profile={profile} example={example} />;
}

/** 판정을 움직임으로 먼저 보여 줍니다: 겹치면 두 제품이 포개지고, 쓰임이 다르면 떨어져 섭니다. */
const MEET: Record<CheckResult['reason'], 'over' | 'apart' | 'solo' | 'beside'> = {
  self: 'over',
  twin: 'over',
  covered: 'over',
  weak: 'over',
  different: 'apart',
  expired: 'solo',
  empty: 'solo',
  thin: 'beside',
  unknown: 'beside',
  faint: 'beside',
};
const ICON = { use: HandPalm, buy: CheckCircle, unsure: Question };

/** AI가 두 제품에 붙인 말을 나란히 놓습니다. 어느 한쪽이라도 찾지 못하면 보여 주지 않습니다. */
function Traits({ a, b }: { a: string[]; b: string[] }) {
  if (!a.length || !b.length) return null;
  const { both, onlyA, onlyB } = compareTraits(a, b);
  const rows = ([['둘 다', both], ['살 것만', onlyA], ['가진 것만', onlyB]] as const).filter(([, list]) => list.length);
  return (
    <div className="chk-traits">
      <p>AI가 두 제품에 붙인 말</p>
      <dl>
        {rows.map(([k, list]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{list.join(', ')}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
function Meet({ item, result }: { item: Candidate; result: CheckResult }) {
  const how = MEET[result.reason];
  const own = how === 'solo' ? null : result.own;
  return (
    <div className={`chk-meet ${own ? how : 'solo'}`} aria-hidden>
      {own && (
        <span className="own">
          <ProductArt category={item.category} id={own.productId} size={72} />
        </span>
      )}
      <span className="new">
        <ProductArt category={item.category} id={item.productId} size={72} />
      </span>
    </div>
  );
}

function Search({ label, placeholder, category, exclude, onPick, onMissing }: {
  label: string;
  placeholder: string;
  category?: Category;
  exclude?: Set<string>;
  onPick: (c: Candidate) => void;
  onMissing: (c: Category) => void;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const found = useMemo(() => searchProducts(catalog, text, category).filter((p) => !exclude?.has(p.productId)), [text, category, exclude]);
  const typed = text.trim().length > 0;
  return (
    <div className="chk-search">
      <label htmlFor={id}>{label}</label>
      <div className="chk-input">
        <MagnifyingGlass size={18} weight="bold" aria-hidden />
        <input id={id} type="search" autoComplete="off" placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <p className="sr" aria-live="polite">
        {typed ? `검색 결과 ${found.length}개` : ''}
      </p>
      {typed && found.length > 0 && (
        <ul className="chk-results">
          {found.map((p) => (
            <li key={p.productId}>
              <button onClick={() => onPick(p)}>
                <span>{p.name}</span>
                <small>{categoryLabel(p.category)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {typed && !found.length && (
        <div className="chk-missing">
          <p>이번 주 AI 답에 없는 제품이에요. 종류만 골라도 확인할 수 있어요.</p>
          <div className="chk-chips">
            {CATEGORIES.filter((c) => !category || c.id === category).map((c) => (
              <button key={c.id} onClick={() => onMissing(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** 판단에 쓴 질문의 원문. 질문 하나(2~5KB)만 받아 옵니다. */
function useQuotes(slug?: string) {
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
  return state?.slug === slug ? state : null;
}

export function Checker({ saved, setSaved, profile, initial, example }: { saved: SavedItem[]; setSaved: SetSaved; profile: Profile | null; initial?: Candidate | null; example?: ReactNode }) {
  const [log, setLog] = useChecks();
  const [item, setItem] = useState<Candidate | null>(initial ?? null);
  /** 이 종류를 가지고 있지 않다고 답했는지 */
  const [none, setNone] = useState(false);
  const [adding, setAdding] = useState(false);
  const [undo, setUndo] = useState<SavedItem | null>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  const today = todayLocal();

  const owned = item ? saved.filter((s) => s.status === 'own' && s.category === item.category) : [];
  const ownedIds = useMemo(() => new Set(saved.filter((s) => s.status === 'own').map((s) => s.productId)), [saved]);
  const answered = !!item && (owned.length > 0 || none);
  const result = answered ? checkPurchase(catalog, item, saved, profile, today) : null;
  const quotes = useQuotes(result?.evidence?.slug);
  const ownQuotes = useQuotes(result?.ownEvidence?.slug);
  const wanted = !!item && saved.some((s) => s.productId === item.productId && s.status === 'want');
  const history = useMemo(() => recheck(catalog, log, saved, profile, today), [log, saved, profile, today]);

  const remember = (x: Candidate, nextSaved: SavedItem[]) => {
    const r = checkPurchase(catalog, x, nextSaved, profile, today);
    const entry = { productId: x.productId, name: x.name, category: x.category, verdict: r.verdict, week: catalog.weekStart };
    setLog((prev) => [entry, ...prev.filter((l) => l.productId !== x.productId)].slice(0, 8));
  };
  /** 추천 카드에서 열었을 때도 기록에 남깁니다. */
  useEffect(() => {
    if (initial && owned.length) remember(initial, saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** answeredBefore: 지난 기록에서 고르면 '없어요'라고 이미 답한 것으로 봅니다. */
  const pick = ({ productId, name, category }: Candidate, answeredBefore = false) => {
    const x = { productId, name, category };
    setItem(x);
    setNone(answeredBefore);
    setAdding(false);
    setUndo(null);
    if (saved.some((s) => s.status === 'own' && s.category === x.category)) remember(x, saved);
    requestAnimationFrame(() => stepRef.current?.focus());
  };
  const own = (x: Candidate) => {
    setSaved((prev) => addOwned(prev, x));
    setNone(false);
    setAdding(false);
    setUndo(null);
    if (item) remember(item, addOwned(saved, x));
  };
  /** 다 쓴 제품을 화장대에서 뺍니다. 남은 것이 없으면 '없어요'와 같은 상태가 됩니다. */
  const finish = (id: string) => {
    const drop = (list: SavedItem[]) => list.filter((s) => s.productId !== id);
    setUndo(saved.find((s) => s.productId === id) ?? null);
    setSaved(drop);
    setNone(true);
    if (item) remember(item, drop(saved));
  };
  const restore = (x: SavedItem) => {
    const back = (list: SavedItem[]) => (list.some((s) => s.productId === x.productId) ? list : [x, ...list]);
    setSaved(back);
    setUndo(null);
    if (item) remember(item, back(saved));
  };
  const patch = (id: string, p: Pick<SavedItem, 'openedAt' | 'months'>) => {
    const apply = (list: SavedItem[]) => list.map((s) => (s.productId === id ? { ...s, ...p } : s));
    setSaved(apply);
    if (item) remember(item, apply(saved));
  };
  const want = () =>
    item &&
    setSaved((prev) =>
      prev.some((s) => s.productId === item.productId) ? prev : [{ ...item, status: 'want', savedAt: new Date().toISOString() }, ...prev],
    );

  if (!item)
    return (
      <div className="chk">
        <Search label="뭘 사려고 하세요?" placeholder="제품이나 브랜드 이름" onPick={(x) => pick(x)} onMissing={(c) => pick(customItem(c))} />
        {!example && <p className="chk-sub">가진 제품은 다음 단계에서 물어볼게요. 가입은 필요 없어요.</p>}
        {history.length === 0 && example}
        <p className="chk-sub">이번 주 AI가 많이 꼽은 제품으로 해 보기</p>
        {example ? (
          <div className="chk-chips">
            {EXAMPLES.map((p) => (
              <button key={p.productId} onClick={() => pick(p)}>
                <small>{categoryLabel(p.category)}</small> {p.name}
              </button>
            ))}
          </div>
        ) : (
        <div className="chk-examples">
          {EXAMPLES.map((p) => (
            <button key={p.productId} onClick={() => pick(p)}>
              <span className="rec-thumb" style={{ ['--tone' as string]: productTone(p.category, p.productId) }}>
                <ProductArt category={p.category} id={p.productId} size={40} />
              </span>
              <span>
                <small>{categoryLabel(p.category)}</small>
                {p.name}
              </span>
            </button>
          ))}
        </div>
        )}
        {history.length > 0 && (
          <div className="chk-history">
            <h3>지난번에 물어본 제품</h3>
            <ul>
              {history.map(({ entry, now, changed, newWeek }) => (
                <li key={entry.productId}>
                  <button onClick={() => pick(entry, true)}>
                    <span>{entry.name}</span>
                    <b className={now.verdict}>{now.title}</b>
                    {changed ? <small className="changed">지난번과 답이 달라졌어요</small> : newWeek ? <small>새 주 데이터로 다시 봐도 같아요</small> : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );

  const label = categoryLabel(item.category);
  const Icon = ICON[result?.verdict ?? 'unsure'];
  return (
    <div className="chk">
      <div className="chk-item">
        <span className="rec-thumb" style={{ ['--tone' as string]: productTone(item.category, item.productId) }}>
          <ProductArt category={item.category} id={item.productId} size={26} />
        </span>
        <div>
          <small>사려는 {label}</small>
          <strong>{item.name}</strong>
        </div>
        <button className="icon-btn" aria-label="다른 제품 확인하기" onClick={() => setItem(null)}>
          <X size={18} weight="bold" />
        </button>
      </div>

      <div ref={stepRef} tabIndex={-1} className="chk-step">
        {owned.length > 0 && (
          <>
            <p className="chk-q">지금 가진 {label}</p>
            <ul className="chk-owned">
              {owned.map((o) => (
                <li key={o.productId}>
                  <div className="chk-owned-row">
                    <span>{o.name}</span>
                    <button onClick={() => finish(o.productId)} aria-label={`${o.name} 다 썼어요`}>
                      다 썼어요
                    </button>
                  </div>
                  <Opened item={o} onChange={(p) => patch(o.productId, p)} />
                </li>
              ))}
            </ul>
          </>
        )}
        {undo && (
          <p className="chk-undo" role="status">
            {undo.name} 제품을 화장대에서 뺐어요.{' '}
            <button onClick={() => restore(undo)}>되돌리기</button>
          </p>
        )}
        {answered && !adding && (
          <button className="chk-more" onClick={() => setAdding(true)}>
            <Plus size={14} weight="bold" aria-hidden /> {owned.length ? `가진 ${label} 더 넣기` : `가진 ${label} 넣기`}
          </button>
        )}
        {(!answered || adding) && (
          <>
            {!owned.length && <p className="chk-q">지금 가지고 있는 {label}, 있나요?</p>}
            <Search
              label={`가진 ${label} 찾기`}
              placeholder="제품이나 브랜드 이름"
              category={item.category}
              exclude={ownedIds}
              onPick={own}
              onMissing={(c) => own(customItem(c))}
            />
            <div className="chk-chips">
              {topProducts(catalog, item.category, 5)
                .filter((p) => !ownedIds.has(p.productId) && p.productId !== item.productId)
                .slice(0, 3)
                .map((p) => (
                  <button key={p.productId} onClick={() => own(p)}>
                    {p.name}
                  </button>
                ))}
              {!isCustom(item.productId) && !ownedIds.has(item.productId) && <button onClick={() => own(item)}>이 제품이 이미 있어요</button>}
              <button onClick={() => own(customItem(item.category))}>다른 {label} 있어요</button>
              {!owned.length && (
                <button
                  className="none"
                  onClick={() => {
                    setNone(true);
                    setAdding(false);
                    remember(item, saved);
                  }}
                >
                  없어요
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div aria-live="polite">
        {result && (
          <div key={`${item.productId}-${result.own?.productId}-${result.reason}`} className={`chk-verdict ${result.verdict}`}>
            <Meet item={item} result={result} />
            <p className="chk-title">
              <Icon size={26} weight="fill" aria-hidden />
              {result.title}
            </p>
            <p className="chk-body">{result.body}</p>
            {result.timing && <p className="chk-timing">{result.timing}</p>}
            {result.evidence && (
              <div className="chk-evidence">
                <p>‘{result.evidence.text}’</p>
                <Counts item={item.name} own={result.ownEvidence ? undefined : result.own?.name} evidence={result.evidence} />
                {result.ownEvidence && result.own && (
                  <>
                    <p>‘{result.ownEvidence.text}’</p>
                    <Counts own={result.own.name} evidence={{ aiTotal: result.ownEvidence.aiTotal, candidate: 0, own: result.ownEvidence.aiCount, both: null }} />
                  </>
                )}
                {result.own && (
                  <Traits a={traitsOf(quotes?.file, item.productId)} b={traitsOf(result.ownEvidence ? ownQuotes?.file : quotes?.file, result.own.productId)} />
                )}
                {quotes?.file ? (
                  <QuoteList
                    key={item.productId + (result.own?.productId ?? '')}
                    file={quotes.file}
                    items={[item, ...(result.evidence.own && result.own ? [result.own] : [])]}
                  />
                ) : (
                  <p className="quote-none">{quotes ? '답변 원문을 불러오지 못했어요. 숫자만 보여 드려요.' : '답변 원문을 불러오는 중이에요.'}</p>
                )}
                <p className="chk-links">
                  <a href={`/q/${result.evidence.slug}`}>AI 답 모아 보기</a>
                  <a href={genrankQuestionUrl(result.evidence.slug)} target="_blank" rel="noopener">
                    GenRank.com 질문
                  </a>
                  {!isCustom(item.productId) && (
                    <a href={genrankEntityUrl(catalog.products[item.productId]?.slug)} target="_blank" rel="noopener">
                      GenRank.com 제품
                    </a>
                  )}
                </p>
              </div>
            )}
            {result.caution && <p className="chk-caution">{result.caution}</p>}
            <div className="chk-actions">
              {result.reason === 'expired' && result.own && (
                <button className="btn" onClick={() => patch(result.own!.productId, { openedAt: undefined, months: undefined })}>
                  새것으로 바꿨어요
                </button>
              )}
              {!isCustom(item.productId) && !ownedIds.has(item.productId) && (
                <button className="btn" onClick={want} disabled={wanted}>
                  <BagSimple size={18} weight="bold" aria-hidden />
                  {wanted ? '담아 뒀어요' : result.verdict === 'use' ? '다 쓰면 사게 담아 두기' : '살 것에 담기'}
                </button>
              )}
              {result.verdict !== 'use' && !isCustom(item.productId) && (
                <a className={`btn ${result.verdict === 'buy' ? 'primary' : ''}`} href={shoppingUrl(item.name)} target="_blank" rel="noopener noreferrer">
                  <ShoppingBagOpen size={18} weight="bold" aria-hidden /> 쇼핑 검색
                </a>
              )}
              <button className="btn" onClick={() => setItem(null)}>
                <ArrowCounterClockwise size={16} weight="bold" aria-hidden /> 다른 제품 확인
              </button>
            </div>
            <p className="chk-src">출처: GenRank.com, {weekText}. AI의 의견이고, 제품 이름은 GenRank.com이 정리한 기준으로 셌어요. 성분과 사용감은 비교하지 않아요.</p>
          </div>
        )}
      </div>
    </div>
  );
}
