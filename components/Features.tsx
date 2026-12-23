'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, BagSimple, CheckCircle, Moon, Sun } from '@phosphor-icons/react';
import rawCatalog from '@/data/catalog.json';
import { CONCERN_LABEL, FIRST_LABEL, SKIN_LABEL, categoryLabel } from '@/lib/config';
import { compareSummary, EVENING, insight, MORNING, routine } from '@/lib/insights';
import type { Shared } from '@/lib/share';
import type { Catalog, Category, Profile, SavedItem } from '@/lib/types';
import { ProductArt, productTone } from './art/ProductArt';

const catalog = rawCatalog as Catalog;
type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

function Heading({ headingRef, children }: { headingRef: HeadingRef; children: React.ReactNode }) {
  return (
    <h2 id="panel-heading" ref={headingRef} tabIndex={-1} className="panel-title">
      {children}
    </h2>
  );
}

function Thumb({ category, id, size = 30 }: { category: Category; id: string; size?: number }) {
  return (
    <div className="rec-thumb" style={{ ['--tone' as string]: productTone(category, id) }}>
      <ProductArt category={category} id={id} size={size} />
    </div>
  );
}

/* ---------------- 담은 제품 비교 ---------------- */

const changeText = (rank: number | null, change: number | null) =>
  rank == null ? '-' : change == null ? '새로 진입' : change > 0 ? `+${change}계단` : change < 0 ? `${change}계단` : '그대로';

export function Compare({
  headingRef,
  ids,
  saved,
  profile,
  onBack,
}: {
  headingRef: HeadingRef;
  ids: string[];
  saved: SavedItem[];
  profile: Profile | null;
  onBack: () => void;
}) {
  const list = ids.map((id) => insight(catalog, id, profile, saved.find((s) => s.productId === id)));
  const summary = compareSummary(list);
  const rows: { label: string; value: (x: (typeof list)[number]) => React.ReactNode }[] = [
    { label: 'AI 합의', value: (x) => (x.best ? `AI ${x.best.aiTotal}곳 중 ${x.best.aiCount}곳` : '-') },
    { label: '내 조건 질문', value: (x) => (profile ? (x.inMyFit ? '나왔어요' : '안 나왔어요') : '내 정보 필요') },
    { label: '이번 주 분야 순위', value: (x) => (x.rank ? `${x.rank}위` : '100위 밖') },
    { label: '지난주 대비', value: (x) => changeText(x.rank, x.change) },
    { label: '최근 4주 언급', value: (x) => (x.mentions4w ? `${x.mentions4w}번` : '-') },
    { label: '가장 많이 꼽힌 질문', value: (x) => (x.mentions[0] ? `‘${x.mentions[0].text}’` : '-') },
  ];

  return (
    <div className="compare">
      <button className="back" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        담은 제품
      </button>
      <Heading headingRef={headingRef}>담은 제품 비교</Heading>
      <ul className="summary">
        {summary.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <div className="compare-grid" style={{ ['--n' as string]: list.length }} role="table" aria-label="담은 제품 비교">
        <div role="row" className="compare-head">
          <span role="columnheader" className="sr">
            항목
          </span>
          {list.map((x) => (
            <div role="columnheader" key={x.productId} className="compare-product">
              <Thumb category={x.category} id={x.productId} size={28} />
              <span className="saved-cat">{categoryLabel(x.category)}</span>
              <strong>{x.name}</strong>
            </div>
          ))}
        </div>
        {rows.map((r) => (
          <div role="row" key={r.label} className="compare-row">
            <span role="rowheader" className="compare-label">
              {r.label}
            </span>
            {list.map((x) => (
              <span role="cell" key={x.productId} className="compare-cell">
                <span className="compare-cell-label" aria-hidden>
                  {r.label}
                </span>
                {r.value(x)}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="source">AI 합의와 언급 수는 이번 주 GenRank 질문 답변, 순위는 GenRank 분야 순위 기준이에요.</p>
    </div>
  );
}

/* ---------------- 내 루틴 ---------------- */

export function Routine({
  headingRef,
  saved,
  onFill,
}: {
  headingRef: HeadingRef;
  saved: SavedItem[];
  onFill: (c: Category) => void;
}) {
  const [time, setTime] = useState<'am' | 'pm'>('am');
  const steps = routine(saved, time === 'am' ? MORNING : EVENING);
  const filled = steps.filter((s) => s.item).length;

  return (
    <div className="routine">
      <Heading headingRef={headingRef}>내 루틴</Heading>
      <p className="hint">담은 제품을 바르는 순서대로 놓았어요. 빈 단계는 종류별로 둘러보고 채울 수 있어요.</p>
      <div className="seg seg-wide" role="group" aria-label="루틴 시간">
        <button aria-pressed={time === 'am'} onClick={() => setTime('am')}>
          <Sun size={16} weight="bold" aria-hidden /> 아침
        </button>
        <button aria-pressed={time === 'pm'} onClick={() => setTime('pm')}>
          <Moon size={16} weight="bold" aria-hidden /> 저녁
        </button>
      </div>
      <div className="progress" aria-label={`${steps.length}단계 중 ${filled}단계 채움`}>
        <span style={{ width: `${(filled / steps.length) * 100}%` }} />
      </div>
      <p className="progress-text">
        {time === 'am' ? '아침' : '저녁'} 루틴 {steps.length}단계 중 {filled}단계를 채웠어요
      </p>
      <ol className="steps-list">
        {steps.map((s, i) => (
          <motion.li
            key={`${time}-${s.category}`}
            className={s.item ? 'done' : ''}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
          >
            <span className="step-no" aria-hidden>
              {i + 1}
            </span>
            <span className="step-art">
              <ProductArt category={s.category} id={s.item?.productId ?? s.category} size={22} ghost={!s.item} />
            </span>
            <div className="step-body">
              <span className="saved-cat">{s.label}</span>
              {s.item ? (
                <strong>
                  {s.item.name}
                  {s.item.status === 'want' && <span className="chip-want">살 거예요</span>}
                </strong>
              ) : (
                <span className="step-empty">비어 있어요</span>
              )}
            </div>
            {!s.item && (
              <button className="btn small" onClick={() => onFill(s.category)}>
                {s.label} 둘러보기
              </button>
            )}
          </motion.li>
        ))}
      </ol>
      <p className="source">단계 순서는 일반적인 바르는 순서예요. 피부 상태에 따라 빼거나 바꿔도 돼요.</p>
    </div>
  );
}

/* ---------------- 공유받은 화장대 ---------------- */

export function SharedVanity({
  headingRef,
  shared,
  savedIds,
  onAdd,
  onAddAll,
  onClose,
}: {
  headingRef: HeadingRef;
  shared: Shared;
  savedIds: Set<string>;
  onAdd: (item: SavedItem) => void;
  onAddAll: () => void;
  onClose: () => void;
}) {
  const left = shared.items.filter((x) => !savedIds.has(x.productId)).length;
  return (
    <div className="shared">
      <Heading headingRef={headingRef}>공유받은 화장대</Heading>
      {shared.profile ? (
        <ul className="chips chips-left" aria-label="공유한 사람의 정보">
          <li>{SKIN_LABEL[shared.profile.skin]} 피부</li>
          <li>{CONCERN_LABEL[shared.profile.concern]} 고민</li>
          <li>{FIRST_LABEL[shared.profile.first]} 위주로 보기</li>
        </ul>
      ) : null}
      <p className="hint">마음에 드는 제품을 내 화장대에 담을 수 있어요. 내 화장대의 다른 제품은 그대로예요.</p>
      {shared.missing > 0 && <p className="note">이번 주 데이터에 없는 제품 {shared.missing}개는 빠졌어요.</p>}
      {shared.items.length ? (
        <ul className="saved-list">
          {shared.items.map((s) => {
            const has = savedIds.has(s.productId);
            return (
              <li key={s.productId} className="shared-item">
                <Thumb category={s.category} id={s.productId} />
                <div className="saved-main">
                  <span className="saved-cat">
                    {categoryLabel(s.category)} · {s.status === 'own' ? '쓰는 중' : '살 예정'}
                  </span>
                  <h3>{s.name}</h3>
                </div>
                <button
                  className={`btn small ${has ? 'done' : ''}`}
                  aria-pressed={has}
                  aria-label={`${s.name} 담기`}
                  disabled={has}
                  onClick={() => onAdd(s)}
                >
                  {has ? <CheckCircle size={16} weight="fill" aria-hidden /> : <BagSimple size={16} weight="bold" aria-hidden />}
                  {has ? '담았어요' : '담기'}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="empty">
          <p>공유받은 링크에 담긴 제품이 없어요.</p>
        </div>
      )}
      <div className="row-actions">
        {left > 0 && (
          <button className="btn primary" onClick={onAddAll}>
            {left}개 모두 담기
          </button>
        )}
        <button className="btn" onClick={onClose}>
          내 화장대로 돌아가기
        </button>
      </div>
    </div>
  );
}
