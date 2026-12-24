'use client';

import { Component, useCallback, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { flushSync } from 'react-dom';
import dynamic from 'next/dynamic';
import {
  ArrowSquareOut,
  BagSimple,
  CaretLeft,
  CaretRight,
  CheckCircle,
  PencilSimple,
  ShoppingBagOpen,
  ListChecks,
  MagnifyingGlass,
  ShareNetwork,
  Trash,
  X,
} from '@phosphor-icons/react';
import rawCatalog from '@/data/catalog.json';
import {
  CATEGORIES,
  CONCERN_LABEL,
  FIRST_LABEL,
  SKIN_LABEL,
  TABLE_LIMIT,
  TABS,
  categoryLabel,
  shoppingUrl,
} from '@/lib/config';
import { recommend } from '@/lib/recommend';
import { useProfile, useSaved } from '@/lib/storage';
import type { Catalog, Category, Concern, First, Help, Profile, SavedItem, Skin, Tab } from '@/lib/types';
import { ProductArt, productTone } from './art/ProductArt';
import { Compare, Routine, SharedVanity } from './Features';
import { Checker } from './Checker';
import { Opened } from './Opened';
import { Logo } from './Logo';
import { ProductDetail } from './ProductDetail';
import { SkinMap } from './SkinMap';
import type { Answer } from './Vanity3D';
import { shelfItems, trayItems, type ShelfItem } from '@/lib/detail';
import { helpLine, HELP_LABEL } from '@/lib/benefits';
import { checkPurchase, isCustom, type Candidate } from '@/lib/check';
import { todayLocal, usage, usageText } from '@/lib/usage';
import { decodeShare, encodeShare, type Shared } from '@/lib/share';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/genrank-links';
import { isStale } from '@/lib/week';

/** 3D 장면에서 오류가 나면(모델 파일을 못 받음 등) 2D 화장대로 바꿉니다. */
class StageBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('3D 화장대 오류', error, info.componentStack);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const catalog = rawCatalog as Catalog;
type View = 'detail' | 'check' | 'rec' | 'saved' | 'profile' | 'routine' | 'compare' | 'shared';

const MOBILE = '(max-width: 767px)';
const Vanity3D = dynamic(() => import('./Vanity3D'), { ssr: false, loading: () => <div className="stage-loading" aria-hidden /> });
const hasWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};
const isMobile = () => typeof window !== 'undefined' && window.matchMedia(MOBILE).matches;
const spring = { type: 'spring', duration: 0.35, bounce: 0.1 } as const;
const weekLabel = (() => {
  const [, m, d] = catalog.weekStart.split('-').map(Number);
  return `${m}월 ${d}일`;
})();
/** 데이터에 나온 AI 수 (질문마다 답한 AI 수 중 가장 큰 값) */
const AI_COUNT = Math.max(0, ...Object.values(catalog.questions).flatMap((q) => q.items.map((i) => i.aiTotal)));

export default function VanityApp({ initialCategory, report, example, exampleItem }: { initialCategory?: Category; report?: React.ReactNode; example?: React.ReactNode; exampleItem?: Candidate }) {
  const [profile, setProfile, profileReady] = useProfile();
  const [saved, setSaved] = useSaved();
  const [category, setCategory] = useState<Category>(initialCategory ?? 'cleansing');
  // 내 정보가 없어도 처음부터 제품이 보이는 탭을 엽니다
  const [tab, setTab] = useState<Tab>(
    () => TABS.find((t) => recommend(catalog, initialCategory ?? 'cleansing', t.id, null).items.length)?.id ?? 'fit',
  );
  const [view, setView] = useState<View>(initialCategory ? 'rec' : 'check');
  const [sheetOpen, setSheetOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; y: number; t: number } | null>(null);
  const [mobile, setMobile] = useState(false);
  const [three, setThree] = useState<boolean | null>(null);
  const [seedSkin, setSeedSkin] = useState<Profile['skin'] | null>(null);
  const [stage, setStage] = useState<'loading' | 'slow' | 'ready'>('loading');
  const [stageNote, setStageNote] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  useEffect(() => setStale(isStale()), []);
  useEffect(() => {
    if (!three || stage !== 'loading') return;
    const t = setTimeout(() => setStage('slow'), 8000);
    return () => clearTimeout(t);
  }, [three, stage]);
  const fallback2D = useCallback((why: string) => {
    setThree(false);
    setStageNote(why);
  }, []);
  const onStageReady = useCallback(() => setStage('ready'), []);
  const [dark, setDark] = useState(false);
  const reduced = !!useReducedMotion();
  useEffect(() => {
    setThree(hasWebGL());
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setDark(m.matches);
    sync();
    m.addEventListener('change', sync);
    return () => m.removeEventListener('change', sync);
  }, []);
  const [checking, setChecking] = useState<Candidate | null>(null);
  /** 지금 보이는 판정. 화장대의 전구와 트레이가 여기에 반응합니다. */
  const [answer, setAnswer] = useState<Answer | null>(null);
  /** 내 고민 지도에서 고른 고민을 맡은 제품 */
  const [glow, setGlow] = useState<string[]>([]);
  useEffect(() => {
    if (view !== 'saved') setGlow([]);
  }, [view]);
  /** 내 정보를 고친 뒤 돌아갈 화면 */
  const [profileFrom, setProfileFrom] = useState<'rec' | 'detail' | 'saved'>('rec');
  const editProfile = (from: 'rec' | 'detail' | 'saved') => {
    setProfileFrom(from);
    setView('profile');
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  /** 확대해서 보는 제품. trayId는 화장대 위에 놓인 것을 눌렀을 때 */
  const detailFrom = useRef<'rec' | 'check'>('check');
  const [detail, setDetail] = useState<(ShelfItem & { trayId?: string }) | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [shared, setShared] = useState<Shared | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const m = window.matchMedia(MOBILE);
    const sync = () => setMobile(m.matches);
    sync();
    m.addEventListener('change', sync);
    return () => m.removeEventListener('change', sync);
  }, []);
  /** 휴대폰에서 상세를 열면 위쪽 절반에 확대한 제품이 보이게 창을 낮춥니다 */
  const peek = view === 'detail' && !!detail && (!mobile || sheetOpen);
  const focus = useMemo(() => (peek && detail ? { category: detail.category, trayId: detail.trayId } : null), [peek, detail]);
  /** 휴대폰에서 아래 창이 열리면 뒤 화면은 누르거나 읽을 수 없게(inert) 하고 스크롤을 잠급니다. */
  const modal = mobile && sheetOpen;
  useEffect(() => {
    if (!modal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [modal]);

  useEffect(() => {
    if (!profileReady) return;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    // #skin=dry로 들어오면 그 값을 골라 둔 채 내 정보 화면을 엽니다 (예전 링크)
    const skin = hash.get('skin');
    if (!profile && (skin === 'dry' || skin === 'oily' || skin === 'sens')) {
      setSeedSkin(skin);
      setView('profile');
      if (isMobile()) setSheetOpen(true);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (profile) setTab(profile.first);
    const openShared = () => {
      const code = new URLSearchParams(window.location.hash.slice(1)).get('share');
      if (!code) return;
      const fromLink = decodeShare(code, catalog);
      if (fromLink) {
        setShared(fromLink);
        setView('shared');
        if (isMobile()) setSheetOpen(true);
      } else setToast('공유 링크를 읽지 못했어요. 링크가 잘렸는지 확인해 주세요.');
    };
    openShared();
    // 이미 열린 화장대에서 공유 링크를 열면 주소의 # 뒤만 바뀝니다
    window.addEventListener('hashchange', openShared);
    return () => window.removeEventListener('hashchange', openShared);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileReady]);

  const open = (next: View, trigger?: HTMLElement | null) => {
    returnFocus.current = trigger ?? (document.activeElement as HTMLElement);
    setView(next);
    setSheetOpen(true);
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const openCheck = (el: HTMLElement) => {
    setChecking(null);
    open('check', el);
  };
  const openDetail = (item: ShelfItem & { trayId?: string }, trigger?: HTMLElement | null) => {
    if (view !== 'detail') detailFrom.current = view === 'rec' && (sheetOpen || !isMobile()) ? 'rec' : 'check';
    setDetail(item);
    setCategory(item.category);
    if (isMobile()) document.querySelector('.stage')?.scrollIntoView({ block: 'start' });
    open('detail', trigger);
  };
  const leaveDetail = () => {
    // 추천 목록에서 열었으면 그 목록으로 돌아갑니다
    const back = detailFrom.current;
    if (isMobile() && back !== 'rec') return closeSheet();
    setView(back);
    requestAnimationFrame(() => (returnFocus.current?.isConnected ? returnFocus.current : headingRef.current)?.focus({ preventScroll: true }));
  };
  const closeSheet = () => {
    // 뒤 화면의 inert가 풀린 다음에야 포커스를 돌려줄 수 있습니다
    flushSync(() => setSheetOpen(false));
    (returnFocus.current?.isConnected ? returnFocus.current : document.querySelector<HTMLElement>('.shelf-item, .drawer'))?.focus();
  };

  /** 휴대폰: 창 위쪽 손잡이를 아래로 끌거나 튕기면 닫힙니다. 덜 끌면 제자리로 돌아갑니다. */
  const dragStart = (e: React.PointerEvent<HTMLElement>) => {
    if (drag.current || (e.target as Element).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp };
    panelRef.current!.style.transition = 'none';
  };
  const dragMove = (e: React.PointerEvent) => {
    if (drag.current?.id === e.pointerId) panelRef.current!.style.transform = `translateY(${Math.max(0, e.clientY - drag.current.y)}px)`;
  };
  const dragEnd = (e: React.PointerEvent) => {
    const from = drag.current;
    if (from?.id !== e.pointerId) return;
    drag.current = null;
    const panel = panelRef.current!;
    const dy = e.clientY - from.y;
    const flick = dy > 24 && dy / (e.timeStamp - from.t) > 0.4;
    const close = e.type === 'pointerup' && (flick || dy > panel.offsetHeight * 0.3);
    panel.style.transition = '';
    panel.style.transform = '';
    if (close) closeSheet();
  };

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isMobile()) closeSheet();
      else if (view === 'detail') leaveDetail();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetOpen, view]);

  /** 화장대를 쓰기 시작하면 거울 조명이 켜집니다 */
  const lit = !!profile || saved.length > 0;
  const savedIds = useMemo(() => new Set(saved.map((s) => s.productId)), [saved]);
  const countBy = useMemo(() => {
    const m = new Map<Category, SavedItem>();
    for (const s of saved) if (!m.has(s.category)) m.set(s.category, s);
    return m;
  }, [saved]);

  const onShelf = useMemo(() => shelfItems(catalog, saved), [saved]);
  /** 확대한 채로 옆 칸 제품으로 넘어갑니다 */
  const stepDetail = (dir: 1 | -1) => {
    const order = SHELF_ROWS.flat();
    const next = onShelf[order[(order.indexOf(detail!.category) + dir + order.length) % order.length]];
    if (!next) return;
    setDetail(next);
    setCategory(next.category);
  };

  const addItems = (items: SavedItem[]) =>
    setSaved((prev) => {
      const have = new Set(prev.map((x) => x.productId));
      const now = new Date().toISOString();
      return [...items.filter((x) => !have.has(x.productId)).map((x) => ({ ...x, savedAt: now })), ...prev];
    });
  const closeShared = () => {
    setShared(null);
    history.replaceState(null, '', window.location.pathname + window.location.search);
    setView('saved');
  };
  const shareVanity = async () => {
    const url = `${window.location.origin}/vanity#share=${encodeShare(profile, saved)}`;
    try {
      if (navigator.share && isMobile()) {
        try {
          await navigator.share({ title: '한 겹', text: '내 화장대에 담은 화장품이에요', url });
          return;
        } catch (e) {
          if ((e as Error)?.name === 'AbortError') return;
          // 공유 창을 열 수 없으면 아래에서 링크를 복사합니다
        }
      }
      await navigator.clipboard.writeText(url);
      setToast('공유 링크를 복사했어요. 받은 사람은 내 화장대를 보고 제품을 담을 수 있어요.');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setToast('링크를 복사하지 못했어요. 브라우저 권한을 확인해 주세요.');
    }
  };

  /** 살 것만 담고 뺍니다. 가진 제품은 개봉일이 함께 지워지지 않게 여기서 빼지 않습니다. */
  const toggleSave = (productId: string) => {
    const p = catalog.products[productId];
    if (!p) return;
    setSaved((prev) =>
      prev.some((s) => s.productId === productId)
        ? prev.filter((s) => s.productId !== productId || s.status === 'own')
        : [{ productId, name: p.name, category: p.category, status: 'want', savedAt: new Date().toISOString() }, ...prev],
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app" data-ready={profileReady || undefined}>
        <a className="skip" href="#panel-heading" onClick={() => open(view)}>
          본문으로 건너뛰기
        </a>
        <header className="top" inert={modal || undefined}>
          <div className="brand-wrap">
            <a href="/" className="brand">
              <Logo />
            </a>
            <h1 className="tagline">
              {initialCategory ? `${categoryLabel(initialCategory)} 사기 전에, 가진 것과 겹치는지 AI ${AI_COUNT}곳의 답으로 확인하기` : `AI ${AI_COUNT}곳의 답으로, 사기 전에 가진 것부터 확인하는 화장대`}
            </h1>
          </div>
          <div className="top-actions">
          <button
            className="top-saved"
            onClick={(e) => openCheck(e.currentTarget)}
          >
            <MagnifyingGlass size={18} weight="bold" aria-hidden />
            <span className="top-saved-label">사기 전 확인</span>
          </button>
          <button className="top-saved" onClick={(e) => open('routine', e.currentTarget)}>
            <ListChecks size={18} weight="bold" aria-hidden />
            <span className="top-saved-label">내 루틴</span>
          </button>
          <button className="top-saved" onClick={(e) => open('saved', e.currentTarget)}>
            <BagSimple size={18} weight="bold" aria-hidden />
            <span className="top-saved-label">담은 제품</span> <strong>{saved.length}</strong>
            <span className="sr">개</span>
          </button>
          </div>
        </header>
        {catalog.sample && (
          <p className="sample" role="note">
            샘플 데이터로 보는 화면이에요. 실제 제품은 <code>npm run sync</code>로 받아 와요.
          </p>
        )}

        {stale && (
          <p className="warn" role="status">
            지금 보이는 답은 {catalog.weekStart} 주 측정이에요. 새 주 데이터로 아직 갱신되지 않아 최신 AI 답과 다를 수 있어요.
          </p>
        )}
        <main className="layout">
          {three ? (
            <section className="scene scene3d" aria-label="내 화장대" inert={modal || undefined}>
              <div className={`stage ${focus ? 'focused' : ''}`}>
                <StageBoundary onError={() => fallback2D('3D 화장대를 불러오지 못해 간단한 화장대로 보여 드려요. 기능은 똑같이 쓸 수 있어요.')}>
                <Vanity3D
                  onReady={onStageReady}
                  intro
                  answer={answer}
                  glow={glow}
                  onLost={() => fallback2D('그래픽 메모리가 부족해 간단한 화장대로 바꿨어요. 기능은 똑같이 쓸 수 있어요.')}
                  saved={saved}
                  items={onShelf}
                  focus={focus}
                  onBlur={leaveDetail}
                  current={view === 'rec' ? category : null}
                  lit={lit}
                  mobile={mobile}
                  dark={dark}
                  reduced={reduced}
                  onPick={(c) => {
                    const item = onShelf[c];
                    const trigger = document.querySelector<HTMLElement>(`[data-shelf="${c}"]`);
                    if (item) return openDetail(item, trigger);
                    setCategory(c);
                    open('rec', trigger);
                  }}
                  onOpenSaved={(s) => openDetail({ productId: s.productId, name: s.name, category: s.category, trayId: s.productId }, document.querySelector<HTMLElement>('.drawer'))}
                  mirrorContent={
                    mobile ? undefined : (
                      <div className={`mirror-card ${lit ? 'lit' : ''}`}>
                        <MirrorText saved={saved} profile={profile} onCheck={openCheck} />
                      </div>
                    )
                  }
                />
                </StageBoundary>
                {stage !== 'ready' && (
                  <p className="stage-status" role="status">
                    {stage === 'loading'
                      ? '3D 화장대를 불러오는 중이에요'
                      : '연결이 느려 3D 화장대가 늦어지고 있어요. 아래 버튼으로 먼저 골라도 돼요.'}
                  </p>
                )}
                {stage === 'ready' && !mobile && !focus && <p className="stage-hint">제품을 누르면 가까이에서 성분까지 볼 수 있어요</p>}
                {focus && detail && !mobile && (
                  <div className="stage-nav">
                    <button className="icon-btn" onClick={() => stepDetail(-1)} aria-label="이전 제품">
                      <CaretLeft size={18} weight="bold" />
                    </button>
                    <span>{categoryLabel(detail.category)}</span>
                    <button className="icon-btn" onClick={() => stepDetail(1)} aria-label="다음 제품">
                      <CaretRight size={18} weight="bold" />
                    </button>
                  </div>
                )}
              </div>
              {mobile && (
                <div className={`mirror-card mobile ${lit ? 'lit' : ''}`}>
                  <MirrorText saved={saved} profile={profile} onCheck={openCheck} />
                </div>
              )}
              <ShelfChips
                current={view === 'rec' ? category : null}
                filledBy={countBy}
                onPick={(c, el) => {
                  setCategory(c);
                  open('rec', el);
                }}
              />
              <button className="drawer drawer3d" onClick={(e) => open('saved', e.currentTarget)}>
                담은 제품 {saved.length}개 보기
              </button>
            </section>
          ) : (
          <section className="scene" aria-label="내 화장대" inert={modal || undefined}>
            {stageNote && (
              <p className="stage-note" role="status">
                {stageNote}
              </p>
            )}
            <div className="niche">
              <Mirror lit={lit} saved={saved} profile={profile} onCheck={openCheck} />
              <Etagere
                current={view === 'rec' ? category : null}
                filledBy={countBy}
                onPick={(c, el) => {
                  setCategory(c);
                  open('rec', el);
                }}
              />
            </div>
            <Console saved={saved} matchId={answer?.verdict === 'use' ? answer.ownId : undefined} glow={glow} onOpen={(el) => open('saved', el)} />
            <p className="shelf-hint">선반의 제품을 누르면 종류별로 둘러볼 수 있어요</p>
          </section>
          )}

          <AnimatePresence>
            {sheetOpen && (
              <motion.button
                className={`backdrop ${view === 'detail' ? 'clear' : ''}`}
                aria-label="닫기"
                tabIndex={-1}
                onClick={closeSheet}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            )}
          </AnimatePresence>
          <section
            ref={panelRef}
            className={`panel ${sheetOpen ? 'open' : ''} ${view === 'detail' && three ? 'half' : ''}`}
            aria-labelledby="panel-heading"
            {...(modal ? { role: 'dialog', 'aria-modal': true } : {})}
          >
            <div className="sheet-bar" onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
              <span className="grip" aria-hidden />
              <button className="icon-btn" onClick={closeSheet} aria-label="닫기">
                <X size={20} weight="bold" />
              </button>
            </div>
            {view === 'detail' && detail && (
              <ProductDetail
                headingRef={headingRef}
                item={detail}
                saved={saved.find((s) => s.productId === detail.productId)}
                profile={profile}
                onEditProfile={() => editProfile('detail')}
                onBack={leaveDetail}
                onBrowse={() => {
                  setView('rec');
                  requestAnimationFrame(() => headingRef.current?.focus());
                }}
                onCheck={() => {
                  setChecking({ productId: detail.productId, name: detail.name, category: detail.category });
                  setView('check');
                  requestAnimationFrame(() => headingRef.current?.focus());
                }}
                onToggle={() => toggleSave(detail.productId)}
              />
            )}
            {view === 'profile' && (
              <ProfileForm
                headingRef={headingRef}
                profile={profile}
                seedSkin={seedSkin}
                onChange={(p) => {
                  const first = !profile;
                  setProfile(p);
                  if (first || p.first !== profile?.first) setTab(p.first);
                }}
                back={profileFrom !== 'rec'}
                onDone={() => {
                  setView(profileFrom);
                  requestAnimationFrame(() => headingRef.current?.focus());
                }}
              />
            )}
            {view === 'check' && (
              <>
                <h2 id="panel-heading" ref={headingRef} tabIndex={-1} className="panel-title">
                  사기 전에 확인하기
                </h2>
                <Checker key={checking?.productId ?? 'new'} initial={checking} example={example} exampleItem={exampleItem} saved={saved} setSaved={setSaved} profile={profile} onAnswer={setAnswer} />
              </>
            )}
            {view === 'saved' && (
              <SavedList
                headingRef={headingRef}
                saved={saved}
                profile={profile}
                onEditProfile={() => editProfile('saved')}
                onGlow={setGlow}
                setSaved={setSaved}
                onBrowse={() => {
                  setChecking(null);
                  setView('check');
                }}
                onCompare={(ids) => {
                  setCompareIds(ids);
                  setView('compare');
                  requestAnimationFrame(() => headingRef.current?.focus());
                }}
                onShare={shareVanity}
                onRoutine={() => setView('routine')}
              />
            )}
            {view === 'compare' && (
              <Compare headingRef={headingRef} ids={compareIds} saved={saved} profile={profile} onBack={() => setView('saved')} />
            )}
            {view === 'routine' && (
              <Routine
                headingRef={headingRef}
                saved={saved}
                onFill={(c) => {
                  setCategory(c);
                  setTab('fit');
                  setView('rec');
                  requestAnimationFrame(() => headingRef.current?.focus());
                }}
              />
            )}
            {view === 'shared' && shared && (
              <SharedVanity
                headingRef={headingRef}
                shared={shared}
                savedIds={savedIds}
                onAdd={(item) => addItems([item])}
                onAddAll={() => {
                  addItems(shared.items);
                  setToast(`${shared.items.filter((x) => !savedIds.has(x.productId)).length}개를 내 화장대에 담았어요.`);
                }}
                onClose={closeShared}
              />
            )}
            {view === 'rec' && (
              <Recommendations
                headingRef={headingRef}
                category={category}
                tab={tab}
                setTab={setTab}
                profile={profile}
                savedIds={savedIds}
                saved={saved}
                onCheck={(c) => {
                  setChecking(c);
                  open('check');
                }}
                onToggle={toggleSave}
                onDetail={openDetail}
                onEditProfile={() => editProfile('rec')}
              />
            )}
          </section>
        </main>

        <div className="toast-wrap" aria-live="polite">
          <AnimatePresence>
            {toast && (
              <motion.p className="toast" role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
                {toast}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
        {report && (
          <div className="report-wrap" inert={modal || undefined}>
            {report}
          </div>
        )}
        <footer className="foot" inert={modal || undefined}>
          <p>
            출처: <a href="https://www.genrank.com">GenRank.com</a>, 기준 주 {catalog.weekStart} (매주 일요일 갱신). GenRank의
            AI 답변 데이터를 바탕으로 이 서비스가 정한 규칙에 따라 고른 결과이며, GenRank의 공식 추천이 아니에요.
          </p>
          <nav aria-label="종류별로 둘러보기">
            {CATEGORIES.map((c) => (
              <a key={c.id} href={`/c/${c.id}`}>
                {c.label}
              </a>
            ))}
          </nav>
        </footer>
      </div>
    </MotionConfig>
  );
}

/* ---------------- 장면: 아치 벽감 안의 거울과 유리 선반, 그 아래 떠 있는 화장대 ---------------- */

function Mirror({ lit, ...text }: { lit: boolean; saved: SavedItem[]; profile: Profile | null; onCheck: (el: HTMLElement) => void }) {
  return (
    <div className={`mirror ${lit ? 'lit' : ''}`}>
      <div className="glass">
        <span className="glare" aria-hidden />
        <MirrorText {...text} />
      </div>
    </div>
  );
}

/** 거울: 먼저 쓸 제품이 있으면 알려 주고, 언제나 '살 제품 확인하기'로 이어집니다. */
function MirrorText({ saved, profile, onCheck }: { saved: SavedItem[]; profile: Profile | null; onCheck: (el: HTMLElement) => void }) {
  const own = saved.filter((s) => s.status === 'own');
  const today = todayLocal();
  const urgent = own
    .map((s) => ({ s, u: usage(s, today) }))
    .filter((x) => x.u && x.u.state !== 'ok')
    .sort((a, b) => a.u!.daysLeft - b.u!.daysLeft)[0];
  return (
    <>
      <motion.div key={own.length ? 'own' : 'none'} className="reflection" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <p className="reflection-title">{own.length ? `내 화장대에 ${own.length}개 있어요` : '사기 전에 여기서 확인하세요'}</p>
        {urgent ? (
          <p className="reflection-pick">
            <strong>{urgent.s.name}</strong> {usageText(urgent.u!)}
          </p>
        ) : (
          <p className="reflection-sub">{own.length ? '새로 사려는 제품이 있나요?' : '가진 것과 겹치는지 알려 드려요'}</p>
        )}
        {profile && (
          <ul className="chips" aria-label="내 정보">
            <li>{SKIN_LABEL[profile.skin]} 피부</li>
            <li>{CONCERN_LABEL[profile.concern]} 고민</li>
          </ul>
        )}
      </motion.div>
      <button className="btn glass-btn" onClick={(e) => onCheck(e.currentTarget)}>
        <MagnifyingGlass size={15} weight="bold" aria-hidden />
        살 제품 확인하기
      </button>
    </>
  );
}

/** 3D 화장대와 같은 동작을 하는 버튼 줄. 키보드와 화면 낭독기로도 쓸 수 있게 합니다. */
function ShelfChips({
  current,
  filledBy,
  onPick,
}: {
  current: Category | null;
  filledBy: Map<Category, SavedItem>;
  onPick: (c: Category, el: HTMLElement) => void;
}) {
  return (
    <nav className="shelf-chips" aria-label="제품 종류">
      {SHELF_ROWS.flat().map((c) => {
        const item = filledBy.get(c);
        return (
          <button
            key={c}
            data-shelf={c}
            className={item ? 'filled' : ''}
            aria-pressed={current === c}
            onClick={(e) => onPick(c, e.currentTarget)}
            style={{ ['--tone' as string]: productTone(c, item?.productId ?? c) }}
          >
            <ProductArt category={c} id={item?.productId ?? c} size={18} ghost={!item} />
            {categoryLabel(c)}
            <span className="sr"> 추천 보기{item ? ', 담은 제품 있음' : ''}</span>
          </button>
        );
      })}
    </nav>
  );
}

/** 유리 선반 4단에 2개씩. 스킨케어 5종, 메이크업 3종 순서. */
const SHELF_ROWS: Category[][] = [
  ['cleansing', 'toner'],
  ['serum', 'cream'],
  ['sun', 'base'],
  ['eye', 'lip'],
];

function Etagere({
  current,
  filledBy,
  onPick,
}: {
  current: Category | null;
  filledBy: Map<Category, SavedItem>;
  onPick: (c: Category, el: HTMLElement) => void;
}) {
  return (
    <nav className="etagere" aria-label="제품 종류 선반">
      {SHELF_ROWS.map((row, r) => (
        <div className="glass-shelf" key={r}>
          {row.map((c) => {
            const item = filledBy.get(c);
            return (
              <button
                key={c}
                className={`shelf-item ${item ? 'filled' : ''}`}
                aria-pressed={current === c}
                onClick={(e) => onPick(c, e.currentTarget)}
                style={{ ['--tone' as string]: productTone(c, item?.productId ?? c) }}
              >
                <span className="shelf-art">
                  <ProductArt category={c} id={item?.productId ?? c} size={30} ghost={!item} />
                </span>
                <span className="shelf-label">
                  {categoryLabel(c)}
                  <span className="sr"> 추천 보기{item ? ', 담은 제품 있음' : ''}</span>
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Console({ saved, matchId, glow, onOpen }: { matchId?: string; glow: string[]; saved: SavedItem[]; onOpen: (el: HTMLElement) => void }) {
  const onTable = trayItems(saved, TABLE_LIMIT, matchId);
  return (
    <div className="console">
      <div className="slab">
        <div className="tray">
          <ul className="table-items" aria-label="화장대 위에 올린 제품">
            <AnimatePresence initial={false}>
              {onTable.map((s) => (
                <motion.li
                  key={s.productId}
                  layout
                  className={`table-item ${s.status} ${s.productId === matchId || glow.includes(s.productId) ? 'match' : ''}`}
                  initial={{ opacity: 0, y: -36, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.85 }}
                  transition={spring}
                >
                  <ProductArt category={s.category} id={s.productId} size={30} />
                  <span className="sr">
                    {s.name}, {s.status === 'own' ? '가지고 있어요' : '살 거예요'}
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
            {saved.length > TABLE_LIMIT && <li className="more">+{saved.length - TABLE_LIMIT}</li>}
          </ul>
          {!onTable.length && <p className="table-empty">담은 제품이 여기에 놓여요</p>}
        </div>
      </div>
      <div className="fluted">
        <button className="drawer" onClick={(e) => onOpen(e.currentTarget)}>
          담은 제품 {saved.length}개 보기
        </button>
      </div>
    </div>
  );
}

/* ---------------- 추천 ---------------- */

function Recommendations({
  headingRef,
  category,
  tab,
  setTab,
  profile,
  savedIds,
  saved,
  onCheck,
  onToggle,
  onDetail,
  onEditProfile,
}: {
  onDetail: (item: ShelfItem, trigger: HTMLElement) => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  category: Category;
  tab: Tab;
  setTab: (t: Tab) => void;
  profile: Profile | null;
  savedIds: Set<string>;
  saved: SavedItem[];
  onCheck: (c: Candidate) => void;
  onToggle: (id: string) => void;
  onEditProfile: () => void;
}) {
  const result = recommend(catalog, category, tab, profile);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = TABS.length;
    const next =
      e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <>
      <div className="panel-head">
        <motion.div key={category} className="panel-art" style={{ viewTransitionName: `product-${category}` }} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring}>
          <ProductArt category={category} id={category} size={28} />
        </motion.div>
        <div>
          <h2 id="panel-heading" ref={headingRef} tabIndex={-1} className="panel-title">
            {categoryLabel(category)} 둘러보기
          </h2>
          <p className="panel-sub">가진 것과 비교한 답을 함께 보여 드려요</p>
          {profile && (
            <button className="profile-edit" onClick={onEditProfile}>
              <PencilSimple size={13} weight="bold" aria-hidden /> {SKIN_LABEL[profile.skin]}, {CONCERN_LABEL[profile.concern]} 기준
            </button>
          )}
        </div>
      </div>

      <LayoutGroup id="tabs">
        <div role="tablist" aria-label={`${categoryLabel(category)} 고르는 기준`} className="tabs">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="tabpanel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {tab === t.id && <motion.span layoutId="tab-pill" className="tab-pill" transition={spring} />}
              <span className="tab-text">{t.label}</span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <p className="sr" aria-live="polite">
        {`${categoryLabel(category)} ${TABS.find((t) => t.id === tab)!.label} 제품 ${result.items.length}개`}
      </p>
      <div role="tabpanel" id="tabpanel" aria-labelledby={`tab-${tab}`} className="tabpanel">
          <motion.div
            key={`${category}-${tab}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            {result.note && <p className="note">{result.note}</p>}
            {result.items.length > 0 ? (
              <ol className="recs">
                {result.items.map((r) => {
                  const isSaved = savedIds.has(r.productId);
                  const isOwn = saved.some((s) => s.productId === r.productId && s.status === 'own');
                  const candidate = { productId: r.productId, name: r.name, category };
                  const check = checkPurchase(catalog, candidate, saved, profile, todayLocal());
                  return (
                    <li key={r.productId} className="rec">
                      <div className="rec-thumb" style={{ ['--tone' as string]: productTone(category, r.productId) }}>
                        <ProductArt category={category} id={r.productId} size={34} />
                      </div>
                      <div className="rec-body">
                        <div className="rec-tags">
                          <span className="stat">{r.badge}</span>
                          {r.alsoFit && <span className="badge">내 조건에도 나온 제품</span>}
                        </div>
                        <h3>{r.name}</h3>
                        <p>{r.reason}</p>
                        {helpLine(r.productId, category) && <p className="help-line">{helpLine(r.productId, category)}</p>}
                        <button className={`rec-check ${check.verdict}`} onClick={() => onCheck(candidate)}>
                          {check.reason === 'empty' ? '사기 전에 내 화장대 확인' : `내 화장대 기준: ${check.title}`}
                        </button>
                        <p className="rec-links">
                          <button onClick={(e) => onDetail(candidate, e.currentTarget)}>성분과 상세 보기</button>
                          <a href={genrankEntityUrl(catalog.products[r.productId]?.slug)} target="_blank" rel="noopener">
                            GenRank.com에서 이 제품 보기
                          </a>
                        </p>
                      </div>
                      <button
                        className={`btn ${isSaved ? 'done' : 'primary'}`}
                        aria-pressed={isSaved}
                        aria-label={isOwn ? `${r.name}, 가지고 있어요` : `${r.name} 담기`}
                        disabled={isOwn}
                        onClick={() => onToggle(r.productId)}
                      >
                        {isSaved ? <CheckCircle size={18} weight="fill" aria-hidden /> : <BagSimple size={18} weight="bold" aria-hidden />}
                        {isOwn ? '가지고 있어요' : isSaved ? '담았어요' : '담기'}
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="empty">
                <ProductArt category={category} size={36} ghost />
                <p>
                  {!profile && tab === 'fit'
                    ? '피부 타입을 고르면 내 조건에 맞는 질문의 답으로 좁혀 드려요. 고르지 않아도 다른 탭은 볼 수 있어요.'
                    : result.empty}
                </p>
                {!profile && tab === 'fit' && (
                  <button className="btn primary" onClick={onEditProfile}>
                    내 정보 고르기
                  </button>
                )}
              </div>
            )}
          </motion.div>
        <p className="source">
          출처:{' '}
          {result.source?.kind === 'question' ? (
            <>
              GenRank.com 질문{' '}
              <a href={genrankQuestionUrl(result.source.slug)} target="_blank" rel="noopener">
                ‘{result.source.text}’
              </a>{' '}
              (<a href={`/q/${result.source.slug}`}>이 질문의 AI 답 모아 보기</a>)
            </>
          ) : (
            <>
              <a href={genrankCategoryUrl(category)} target="_blank" rel="noopener">
                GenRank.com {categoryLabel(category)} 분야 순위
              </a>
            </>
          )}
          , {weekLabel} 주간 측정. GenRank 데이터를 바탕으로 한 겹이 직접 고른 결과예요.
        </p>
      </div>
    </>
  );
}

/* ---------------- 내 정보 ---------------- */

function Choice<T extends string>({
  legend,
  hint,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  hint?: string;
  name: string;
  options: Record<T, string>;
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice" aria-describedby={hint ? `${name}-hint` : undefined}>
      <legend>{legend}</legend>
      {hint && (
        <p className="hint small" id={`${name}-hint`}>
          {hint}
        </p>
      )}
      <div className="options">
        {(Object.keys(options) as T[]).map((k) => (
          <label key={k} className={value === k ? 'on' : ''}>
            <input type="radio" name={name} value={k} checked={value === k} onChange={() => onChange(k)} />
            {options[k]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ProfileForm({
  headingRef,
  profile,
  seedSkin,
  back,
  onChange,
  onDone,
}: {
  /** 보던 화면으로 돌아가는지 */
  back: boolean;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  profile: Profile | null;
  seedSkin?: Profile['skin'] | null;
  onChange: (p: Profile) => void;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState<Partial<Profile>>(profile ?? (seedSkin ? { skin: seedSkin } : {}));
  useEffect(() => setDraft(profile ?? (seedSkin ? { skin: seedSkin } : {})), [profile, seedSkin]);

  const update = (patch: Partial<Profile>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (next.skin && next.concern && next.first) onChange(next as Profile);
  };
  const done = [draft.skin, draft.concern, draft.first].filter(Boolean).length;

  return (
    <div className="profile">
      <h2 id="panel-heading" ref={headingRef} tabIndex={-1} className="panel-title">
        내 정보
      </h2>
      <p className="hint">가입 없이 이 브라우저에만 저장돼요. 고르지 않아도 사기 전 확인은 쓸 수 있어요.</p>
      <div className="steps" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i < done ? 'on' : ''} />
        ))}
      </div>
      <Choice<Skin> legend="피부 타입" hint="복합성 피부는 맞는 질문이 없어 아직 고를 수 없어요." name="skin" options={SKIN_LABEL} value={draft.skin} onChange={(skin) => update({ skin })} />
      <Choice<Concern> legend="가장 큰 고민" name="concern" options={CONCERN_LABEL} value={draft.concern} onChange={(concern) => update({ concern })} />
      <Choice<First> legend="먼저 볼 기준" name="first" options={FIRST_LABEL} value={draft.first} onChange={(first) => update({ first })} />
      <fieldset className="choice" aria-describedby="wants-hint">
        <legend>함께 신경 쓰이는 것 (선택)</legend>
        <p className="hint small" id="wants-hint">
          여러 개 골라도 돼요. 가진 제품의 성분과 맞춰 보여 드려요.
        </p>
        <div className="options">
          {(Object.keys(HELP_LABEL) as Help[])
            .filter((h) => h !== draft.concern)
            .map((h) => {
              const on = !!draft.wants?.includes(h);
              return (
                <label key={h} className={on ? 'on' : ''}>
                  <input type="checkbox" checked={on} onChange={() => update({ wants: on ? draft.wants!.filter((x) => x !== h) : [...(draft.wants ?? []), h] })} />
                  {HELP_LABEL[h]}
                </label>
              );
            })}
        </div>
      </fieldset>
      <fieldset className="choice">
        <legend>향 성분 (선택)</legend>
        <div className="options">
          <label className={draft.noScent ? 'on' : ''}>
            <input type="checkbox" checked={!!draft.noScent} onChange={() => update({ noScent: draft.noScent ? undefined : true })} />
            향 성분은 피하고 싶어요
          </label>
        </div>
      </fieldset>
      <button className="btn primary wide" disabled={done < 3} onClick={onDone}>
        {done < 3 ? `${3 - done}개 더 고르면 맞춤 제품을 볼 수 있어요` : back ? '보던 화면으로 돌아가기' : '맞춤 제품 보기'}
      </button>
    </div>
  );
}

/* ---------------- 담은 제품 ---------------- */

function SavedList({
  headingRef,
  saved,
  profile,
  onEditProfile,
  onGlow,
  setSaved,
  onBrowse,
  onCompare,
  onShare,
  onRoutine,
}: {
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  saved: SavedItem[];
  profile: Profile | null;
  onEditProfile: () => void;
  onGlow: (ids: string[]) => void;
  setSaved: (fn: (prev: SavedItem[]) => SavedItem[]) => void;
  onBrowse: () => void;
  onCompare: (ids: string[]) => void;
  onShare: () => void;
  onRoutine: () => void;
}) {
  const [filter, setFilter] = useState<'all' | 'want' | 'own'>('all');
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const togglePick = (id: string) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : chosen.length >= 3 ? prev : [...chosen, id]));
  const shown = saved.filter((s) => filter === 'all' || s.status === filter);
  /** 고른 뒤에 뺀 제품은 비교에서 제외 */
  const chosen = picked.filter((id) => saved.some((s) => s.productId === id));
  const count = (st: 'want' | 'own') => saved.filter((s) => s.status === st).length;

  return (
    <div className="saved">
      <h2 id="panel-heading" ref={headingRef} tabIndex={-1} className="panel-title">
        담은 제품
      </h2>
      {saved.length > 0 && (
        <div className="saved-tools">
          <button className="btn small" aria-pressed={picking} onClick={() => { setPicking((v) => !v); setPicked([]); }}>
            <ListChecks size={16} weight="bold" aria-hidden />
            {picking ? '비교 그만하기' : '비교하기'}
          </button>
          <button className="btn small" onClick={onRoutine}>
            내 루틴 보기
          </button>
          <button className="btn small" onClick={onShare}>
            <ShareNetwork size={16} weight="bold" aria-hidden />
            화장대 공유
          </button>
        </div>
      )}
      {picking && (
        <div className="pick-bar" role="status">
          <span>비교할 제품을 2~3개 골라 주세요 ({chosen.length}/3)</span>
          <button className="btn small primary" disabled={chosen.length < 2} onClick={() => onCompare(chosen)}>
            {chosen.length}개 비교
          </button>
        </div>
      )}
      <SkinMap saved={saved} profile={profile} onEdit={onEditProfile} onGlow={onGlow} />
      <div className="filter" role="group" aria-label="보기">
        {(
          [
            ['all', `전체 ${saved.length}`],
            ['want', `살 거예요 ${count('want')}`],
            ['own', `가지고 있어요 ${count('own')}`],
          ] as const
        ).map(([k, label]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
            {label}
          </button>
        ))}
      </div>
      {shown.length ? (
        <motion.ul layout className="saved-list">
          <AnimatePresence initial={false}>
            {shown.map((s) => (
              <motion.li
                layout
                key={s.productId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={spring}
              >
                {picking ? (
                  <label className="pick">
                    <input
                      type="checkbox"
                      checked={picked.includes(s.productId)}
                      disabled={!picked.includes(s.productId) && chosen.length >= 3}
                      onChange={() => togglePick(s.productId)}
                    />
                    <span className="rec-thumb" style={{ ['--tone' as string]: productTone(s.category, s.productId) }}>
                      <ProductArt category={s.category} id={s.productId} size={30} />
                    </span>
                    <span className="sr">{s.name} 비교에 넣기</span>
                  </label>
                ) : (
                  <div className="rec-thumb" style={{ ['--tone' as string]: productTone(s.category, s.productId) }}>
                    <ProductArt category={s.category} id={s.productId} size={30} />
                  </div>
                )}
                <div className="saved-main">
                  <span className="saved-cat">{categoryLabel(s.category)}</span>
                  <h3>{s.name}</h3>
                  {helpLine(s.productId, s.category) && <p className="help-line">{helpLine(s.productId, s.category)}</p>}
                  <div className="saved-actions">
                    <div className="seg" role="group" aria-label={`${s.name} 상태`}>
                      {(['want', 'own'] as const).map((st) => (
                        <button
                          key={st}
                          aria-pressed={s.status === st}
                          onClick={() => setSaved((prev) => prev.map((x) => (x.productId === s.productId ? { ...x, status: st } : x)))}
                        >
                          {st === 'want' ? '살 거예요' : '가지고 있어요'}
                        </button>
                      ))}
                    </div>
                    {!isCustom(s.productId) && (
                    <a className="btn small" href={shoppingUrl(s.name)} target="_blank" rel="noopener noreferrer">
                      <ShoppingBagOpen size={16} weight="bold" aria-hidden />
                      쇼핑 검색
                      <ArrowSquareOut size={12} aria-hidden />
                      <span className="sr"> (새 창)</span>
                    </a>
                    )}
                    <button
                      className="icon-btn"
                      aria-label={`${s.name} 빼기`}
                      onClick={() => setSaved((prev) => prev.filter((x) => x.productId !== s.productId))}
                    >
                      <Trash size={18} />
                    </button>
                  </div>
                  {s.status === 'own' && (
                    <Opened item={s} onChange={(p) => setSaved((prev) => prev.map((x) => (x.productId === s.productId ? { ...x, ...p } : x)))} />
                  )}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <div className="empty">
          <ProductArt category="cream" size={36} ghost />
          <p>{saved.length ? '이 보기에 해당하는 제품이 없어요.' : '아직 담은 제품이 없어요. 살 제품을 확인하면서 가진 것을 넣어 보세요.'}</p>
          <button className="btn primary" onClick={onBrowse}>
            살 제품 확인하기
          </button>
        </div>
      )}
    </div>
  );
}
