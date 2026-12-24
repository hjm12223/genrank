'use client';
/**
 * 사기 전에 확인하기. 살 제품을 고르고, 같은 종류로 가진 것을 알려 주면 바로 답합니다.
 * 첫 화면(/)과 화장대(/vanity)가 함께 씁니다. 판단 규칙은 lib/check.ts에 있습니다.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowCounterClockwise, BagSimple, MagnifyingGlass, Plus, ShoppingBagOpen, X } from '@phosphor-icons/react';
import rawCatalog from '@/data/catalog.json';
import { CATEGORIES, categoryLabel, shoppingUrl } from '@/lib/config';
import { addOwned, checkPurchase, type CheckResult, customItem, isCustom, ownSuggestions, recheck, searchProducts, topProducts, type Candidate } from '@/lib/check';
import { genrankEntityUrl, genrankQuestionUrl } from '@/lib/genrank-links';
import { dueText } from '@/lib/later';
import { weeklyBoth } from '@/lib/stay';
import { useChecks, useLater, useProfile, useSaved } from '@/lib/storage';
import { todayLocal } from '@/lib/usage';
import { compareTraits, traitsOf } from '@/lib/traits';
import type { Catalog, Category, Profile, SavedItem } from '@/lib/types';
import { weekText } from '@/lib/week';
import { ProductArt, productTone } from './art/ProductArt';
import { Opened } from './Opened';
import { Postpone } from './Postpone';
import { TogetherRecord } from './Weeks';
import type { Answer } from './Vanity3D';
import { Evidence, QuoteList } from './Quotes';
import { QuoteStatus, useQuotes } from './QuoteStatus';

const catalog = rawCatalog as Catalog;
/** 바로 눌러 볼 예시: 많이 사는 네 종류에서, 권하는 가진 제품과 모두 비교할 수 있는 것 가운데 이번 주 가장 많이 꼽힌 제품 */
const EXAMPLES = (['sun', 'cream', 'serum', 'lip'] as Category[]).flatMap((c) => {
  const top = topProducts(catalog, c, 8);
  const clear = (p: Candidate) => ownSuggestions(catalog, p).every((o) => checkPurchase(catalog, p, [{ ...o, status: 'own', savedAt: '' }], null).verdict !== 'unsure');
  return (top.find(clear) ? [top.find(clear)!] : top.slice(0, 1));
});

/** 단계가 바뀐 다음 옮겨 갈 곳 */
type Goal = 'title' | 'search' | 'step' | 'undo';

type SetSaved = (fn: (prev: SavedItem[]) => SavedItem[]) => void;

/** 첫 화면용: 이 브라우저에 저장된 화장대를 읽어 씁니다. example은 서버에서 그린 완성된 판정입니다. */
export function HomeChecker({ example, exampleItem }: { example?: ReactNode; exampleItem?: Candidate }) {
  const [profile] = useProfile();
  const [saved, setSaved] = useSaved();
  return <Checker saved={saved} setSaved={setSaved} profile={profile} example={example} exampleItem={exampleItem} compact />;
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
          <p>
            <b>‘{text.trim()}’ 검색 결과가 없어요.</b> 브랜드 이름만 넣거나 낱말을 줄여 보세요.{' '}
            {category ? '그래도 없으면 종류만 넣어도 되지만, 쓰임까지는 비교하지 못해요.' : '그래도 없으면 종류를 골라 주세요. 같은 종류를 이미 가지고 있는지 확인해 드려요.'}
          </p>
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

export function Checker({ saved, setSaved, profile, initial, example, exampleItem, compact, onAnswer }: { /** 판정이 바뀔 때마다 알립니다 (화장대가 함께 반응). 판정이 없으면 null */ onAnswer?: (a: Answer | null) => void; saved: SavedItem[]; setSaved: SetSaved; profile: Profile | null; initial?: Candidate | null; example?: ReactNode; /** 예시 카드의 살 제품 */ exampleItem?: Candidate; /** 해 볼 제품을 그림 없이 짧게 */ compact?: boolean }) {
  const [later, setLater] = useLater();
  const [log, setLog] = useChecks();
  const [item, setItem] = useState<Candidate | null>(initial ?? null);
  /** 이 종류를 가지고 있지 않다고 답했는지 */
  const [none, setNone] = useState(false);
  const [adding, setAdding] = useState(false);
  const [undo, setUndo] = useState<SavedItem | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const goal = useRef<Goal | null>(null);
  const today = todayLocal();

  const owned = item ? saved.filter((s) => s.status === 'own' && s.category === item.category) : [];
  const ownedIds = useMemo(() => new Set(saved.filter((s) => s.status === 'own').map((s) => s.productId)), [saved]);
  const answered = !!item && (owned.length > 0 || none);
  const result = answered ? checkPurchase(catalog, item, saved, profile, today) : null;
  const verdict = result?.verdict;
  const ownId = result?.own?.productId;
  const askedId = item?.productId;
  useEffect(() => {
    if (!onAnswer) return;
    onAnswer(verdict && askedId ? { key: `${askedId}-${ownId}-${verdict}`, verdict, ownId } : null);
    return () => onAnswer(null);
  }, [onAnswer, verdict, ownId, askedId]);
  const quotes = useQuotes(result?.evidence?.slug, catalog.weekStart);
  const ownQuotes = useQuotes(result?.ownEvidence?.slug, catalog.weekStart);
  const wanted = !!item && saved.some((s) => s.productId === item.productId && s.status === 'want');
  const waiting = useMemo(() => recheck(catalog, [...later].sort((a, b) => a.due.localeCompare(b.due)), saved, profile, today), [later, saved, profile, today]);
  const history = useMemo(() => recheck(catalog, log.filter((l) => !later.some((x) => x.productId === l.productId)), saved, profile, today), [log, later, saved, profile, today]);
  const dueOf = (id: string) => later.find((l) => l.productId === id);

  /** 누른 버튼이 사라져도 길을 잃지 않게, 다음에 볼 곳으로 포커스를 옮기고 화면 밖이면 보이는 곳까지 스크롤합니다. */
  useEffect(() => {
    const to = goal.current;
    const root = rootRef.current;
    if (!to || !root) return;
    goal.current = null;
    const el = root.querySelector<HTMLElement>(`[data-goal='${to}']`) ?? root.querySelector<HTMLElement>("input[type='search']");
    if (!el) return;
    el.focus({ preventScroll: true });
    const box = el.getBoundingClientRect();
    const panel = root.closest('.panel')?.getBoundingClientRect();
    // 제목이나 검색창이 화면 위쪽 절반에 있으면 그 아래 내용도 보이므로 그대로 둡니다
    if (box.top >= (panel ? Math.max(panel.top, 0) : 72) && box.top < window.innerHeight * 0.55) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    (to === 'title' || to === 'undo' ? el : root).scrollIntoView({ block: to === 'undo' ? 'center' : 'start', behavior: calm ? 'auto' : 'smooth' });
  });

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
  /** 달력 일정의 주소(#check=)로 돌아오면 그 제품을 고른 채 엽니다. */
  useEffect(() => {
    const read = (e?: Event) => {
      const id = new URLSearchParams(window.location.hash.slice(1)).get('check');
      const p = id ? catalog.products[id] : undefined;
      if (!p) return;
      setItem({ productId: p.id, name: p.name, category: p.category });
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (e) goal.current = 'title';
    };
    read();
    // 첫 화면의 'AI 말대로 샀더라면'에서 가진 것을 고르면 이 주소로 넘어옵니다
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  /** answeredBefore: 지난 기록에서 고르면 '없어요'라고 이미 답한 것으로 봅니다. */
  const pick = ({ productId, name, category }: Candidate, answeredBefore = false) => {
    const x = { productId, name, category };
    setItem(x);
    setNone(answeredBefore);
    setAdding(false);
    setUndo(null);
    const has = saved.some((s) => s.status === 'own' && s.category === x.category);
    if (has) remember(x, saved);
    goal.current = has || answeredBefore ? 'title' : 'step';
  };
  const own = (x: Candidate) => {
    setSaved((prev) => addOwned(prev, x));
    setNone(false);
    setAdding(false);
    setUndo(null);
    if (item) remember(item, addOwned(saved, x));
    goal.current = 'title';
  };
  /** 다 쓴 제품을 화장대에서 뺍니다. 남은 것이 없으면 '없어요'와 같은 상태가 됩니다. */
  const finish = (id: string) => {
    const drop = (list: SavedItem[]) => list.filter((s) => s.productId !== id);
    setUndo(saved.find((s) => s.productId === id) ?? null);
    setSaved(drop);
    setNone(true);
    if (item) {
      remember(item, drop(saved));
      forget(item.productId);
    }
    goal.current = 'undo';
  };
  const restore = (x: SavedItem) => {
    const back = (list: SavedItem[]) => (list.some((s) => s.productId === x.productId) ? list : [x, ...list]);
    setSaved(back);
    setUndo(null);
    if (item) remember(item, back(saved));
    goal.current = 'title';
  };
  const reset = () => {
    setItem(null);
    goal.current = 'search';
  };
  const patch = (id: string, p: Pick<SavedItem, 'openedAt' | 'months'>) => {
    const apply = (list: SavedItem[]) => list.map((s) => (s.productId === id ? { ...s, ...p } : s));
    setSaved(apply);
    if (item) remember(item, apply(saved));
  };
  const forget = (id: string) => setLater((prev) => prev.filter((l) => l.productId !== id));
  /** 다시 볼 날을 저장하고, 살 것에도 담아 둡니다. */
  const postpone = (due: string) => {
    if (!item || !verdict) return;
    setLater((prev) => [{ ...item, verdict, week: catalog.weekStart, due }, ...prev.filter((l) => l.productId !== item.productId)]);
    if (!isCustom(item.productId)) want();
  };
  const want = () =>
    item &&
    setSaved((prev) =>
      prev.some((s) => s.productId === item.productId) ? prev : [{ ...item, status: 'want', savedAt: new Date().toISOString() }, ...prev],
    );

  if (!item)
    return (
      <div className="chk" ref={rootRef}>
        {waiting.length > 0 && (
          <div className="chk-history chk-waiting">
            <h3>미뤄 둔 제품</h3>
            <ul>
              {waiting.map(({ entry, now, changed, newWeek }) => {
                const due = dueOf(entry.productId)!.due;
                return (
                  <li key={entry.productId}>
                    <button onClick={() => pick(entry, true)}>
                      <span>{entry.name}</span>
                      <b className={now.verdict}>{now.title}</b>
                      <small className={due <= today ? 'changed' : ''}>{dueText(due, today)}</small>
                      <small className={changed ? 'changed' : ''}>
                        {changed ? '미룰 때와 답이 달라졌어요' : newWeek ? `${weekText}으로 다시 봐도 같은 답이에요` : '미룰 때와 같은 답이에요'}
                      </small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <Search label="뭘 사려고 하세요?" placeholder="제품이나 브랜드 이름" onPick={(x) => pick(x)} onMissing={(c) => pick(customItem(c))} />
        {!example && <p className="chk-sub">가진 제품은 다음 단계에서 물어볼게요. 가입은 필요 없어요.</p>}
        {history.length + waiting.length === 0 && example && (
          <div className="chk-try">
            {example}
            {exampleItem && (
              <button className="btn" onClick={() => pick(exampleItem)}>
                이 제품으로 직접 해 보기
              </button>
            )}
          </div>
        )}
        <p className="chk-sub">이번 주 AI가 많이 꼽은 제품으로 해 보기</p>
        {compact ? (
          <div className="chk-picks">
            {EXAMPLES.map((p) => (
              <button key={p.productId} onClick={() => pick(p)}>
                <small>{categoryLabel(p.category)}</small>
                <span>{p.name}</span>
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
  const together = result?.evidence?.both != null && result.own ? weeklyBoth(result.evidence.slug, item.productId, result.own.productId) : null;
  return (
    <div className="chk" ref={rootRef}>
      <div className="chk-item">
        <span className="rec-thumb" style={{ ['--tone' as string]: productTone(item.category, item.productId) }}>
          <ProductArt category={item.category} id={item.productId} size={26} />
        </span>
        <div>
          <small>사려는 {label}</small>
          <strong>{item.name}</strong>
        </div>
        <button className="icon-btn" aria-label="다른 제품 확인하기" onClick={reset}>
          <X size={18} weight="bold" />
        </button>
      </div>

      <div data-goal="step" tabIndex={-1} className="chk-step">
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
            <button data-goal="undo" onClick={() => restore(undo)}>되돌리기</button>
          </p>
        )}
        {answered && !adding && (
          <button
            className="chk-more"
            onClick={() => {
              setAdding(true);
              goal.current = 'search';
            }}
          >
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
              {ownSuggestions(catalog, item, 8)
                .filter((p) => !ownedIds.has(p.productId))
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
                    goal.current = 'title';
                  }}
                >
                  없어요
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* 제목은 포커스를 받아 읽히므로, 여기서는 이유만 알립니다 */}
      <p className="sr" role="status">
        {result?.body ?? ''}
      </p>
      <div>
        {result && (
          <div key={`${item.productId}-${result.own?.productId}-${result.reason}`} className={`chk-verdict ${result.verdict}`}>
            <p className="chk-title" data-goal="title" tabIndex={-1}>
              {result.title}
            </p>
            <p className="chk-body">{result.body}</p>
            {result.timing && <p className="chk-timing">{result.timing}</p>}
            <Meet item={item} result={result} />
            <div className="chk-next">
              {result.verdict === 'buy' && !isCustom(item.productId) ? (
                <a className="btn primary" href={shoppingUrl(item.name)} target="_blank" rel="noopener noreferrer">
                  <ShoppingBagOpen size={18} weight="bold" aria-hidden /> 쇼핑 검색으로 가격 보기
                </a>
              ) : result.verdict !== 'buy' ? (
                <Postpone
                  key={item.productId}
                  item={item}
                  result={result}
                  today={today}
                  week={catalog.weekStart}
                  later={dueOf(item.productId)}
                  onSave={postpone}
                  onCancel={() => forget(item.productId)}
                  onFinish={() => result.own && finish(result.own.productId)}
                />
              ) : null}
            </div>
            {result.evidence && (
              <div className="chk-evidence">
                <Evidence item={item.name} result={result} />
                {together && <TogetherRecord weeks={together} />}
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
                  quotes && <QuoteStatus state={quotes} />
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
                <button className="btn" onClick={() => {
                  patch(result.own!.productId, { openedAt: undefined, months: undefined });
                  goal.current = 'title';
                }}>
                  새것으로 바꿨어요
                </button>
              )}
              {result.verdict === 'buy' && !isCustom(item.productId) && !ownedIds.has(item.productId) && (
                <button className="btn" onClick={want} disabled={wanted}>
                  <BagSimple size={18} weight="bold" aria-hidden />
                  {wanted ? '담아 뒀어요' : '살 것에 담기'}
                </button>
              )}
              {result.verdict === 'unsure' && !isCustom(item.productId) && (
                <a className="btn" href={shoppingUrl(item.name)} target="_blank" rel="noopener noreferrer">
                  <ShoppingBagOpen size={18} weight="bold" aria-hidden /> 쇼핑 검색
                </a>
              )}
              <button className="btn" onClick={reset}>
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
