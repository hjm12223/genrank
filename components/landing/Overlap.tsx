'use client';
/**
 * 겹치는 비율을 눈으로 보는 장면. 같은 종류의 제품 두 개가 실제 비율만큼 포개집니다.
 * 두 판의 너비가 100%이고, 겹친 부분의 너비가 '같은 질문의 답인 짝'의 비율입니다.
 */
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Category } from '@/lib/types';
import { Cutout, cutoutRatio } from './Cutout';
import { useSeen } from './Motion';

export type OverlapRow = { category: Category; label: string; pairs: number; shared: number; ratio: number };

/** 판 하나의 너비 (장면 너비의 %) */
const PANE = 44;
const spring = { type: 'spring', duration: 0.7, bounce: 0.1 } as const;

function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(value);
  const reduced = useReducedMotion();
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (!ref.current) return;
    if (reduced || start === value) {
      ref.current.textContent = `${value}%`;
      return;
    }
    const run = animate(start, value, {
      duration: 0.7,
      ease: 'easeOut',
      onUpdate: (v) => {
        from.current = v;
        if (ref.current) ref.current.textContent = `${Math.round(v)}%`;
      },
    });
    return () => run.stop();
  }, [value, reduced]);
  // 글자는 위에서 직접 바꿉니다. React가 다시 그려도 덮어쓰지 않도록 첫 값만 넘깁니다.
  const [first] = useState(value);
  return <span ref={ref}>{first}%</span>;
}

export function OverlapStage({ rows, lead }: { rows: OverlapRow[]; lead: Category }) {
  const [picked, setPicked] = useState<Category>(lead);
  const [ref, phase] = useSeen<HTMLDivElement>(0.45);
  const [barsRef, barsPhase] = useSeen<HTMLUListElement>(0.2);
  const row = rows.find((r) => r.category === picked) ?? rows[0];
  const pct = Math.round(row.ratio * 100);
  // 화면에 들어오기 전에는 떨어져 있다가, 보이면 실제 비율만큼 다가옵니다
  const r = phase === 'wait' ? 0 : row.ratio;
  const shift = (1 - r) * 50;

  return (
    <div className="l-meet">
      <div className="l-meet-stage" ref={ref} aria-hidden>
        {[-1, 1].map((side) => (
          <motion.div key={side} className="l-meet-pane" style={{ width: `${PANE}%` }} initial={false} animate={{ x: `${-50 + side * shift}%` }} transition={spring} />
        ))}
        <motion.div className="l-meet-both" initial={false} animate={{ width: `${r * PANE}%` }} transition={spring} />
        {/* 두 제품끼리만 비쳐 보이도록 바탕과 나눕니다 */}
        <div className="l-meet-items">
          {[-1, 1].map((side) => (
            <motion.div
              key={side}
              className={`l-meet-item${side > 0 ? ' front' : ''}`}
              style={{ width: `${PANE}%` }}
              initial={false}
              animate={{ x: `${-50 + side * shift}%`, rotate: phase === 'wait' ? side * 5 : 0 }}
              transition={spring}
            >
              <AnimatePresence initial={false}>
                <motion.div
                  key={row.category}
                  className="l-meet-art"
                  // 넓은 제품(크림)은 너비에, 나머지는 높이에 맞춥니다
                  style={{ width: `${Math.min(78, 92 * cutoutRatio(row.category))}%` }}
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
                  transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                >
                  <Cutout category={row.category} sizes="240px" />
                </motion.div>
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </div>
      <div className="l-meet-caption">
        <b aria-hidden>
          <CountUp value={pct} />
        </b>
        <p aria-live="polite">
          <span className="sr">{pct}%. </span>
          {row.label} {row.pairs}쌍 중 {row.shared}쌍이 같은 질문에서 추천됐어요.
          <br />
          <a href={`/c/${row.category}`}>{row.label} 제품 보기</a>
        </p>
      </div>
      <ul className="l-bars" ref={barsRef} data-seen={barsPhase} aria-label="종류별로 같은 질문의 답인 짝의 비율">
        {rows.map((o, i) => (
          <li key={o.category} style={{ '--i': i } as CSSProperties}>
            <button type="button" aria-pressed={o.category === row.category} onClick={() => setPicked(o.category)}>
              <span className="l-bar-name">{o.label}</span>
              <span className="l-bar" aria-hidden>
                <i style={{ width: `${Math.round(o.ratio * 100)}%` }} />
              </span>
              <b>{Math.round(o.ratio * 100)}%</b>
              <small>
                {o.pairs}쌍 중 {o.shared}쌍
              </small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
