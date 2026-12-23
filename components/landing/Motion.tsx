'use client';
/**
 * 랜딩의 움직이는 부분만 모은 클라이언트 컴포넌트입니다. 나머지는 서버에서 그립니다.
 * 움직임마다 이유가 있습니다: 제목은 읽는 순서, 쓰는 법은 지금 보는 단계.
 * '동작 줄이기'를 켠 사용자에게는 모두 멈춘 상태로 보입니다(MotionConfig reducedMotion="user").
 */
import Image from 'next/image';
import { MotionConfig, motion, useInView } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Hero3D from './Hero3D';
import type { SavedItem } from '@/lib/types';

const ease = [0.16, 1, 0.3, 1] as const;

export function LandingMotion({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** 화면에 들어올 때 아래에서 떠오릅니다. */
export function Reveal({ children, delay = 0, className, as = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' }) {
  const M = as === 'li' ? motion.li : motion.div;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.7, delay, ease }}
    >
      {children}
    </M>
  );
}

/** 줄마다 가림막 아래에서 올라오는 제목 */
export function HeroTitle({ lines }: { lines: ReactNode[] }) {
  return (
    <h1 className="l-hero-title">
      {lines.map((line, i) => (
        <span className="l-line" key={i}>
          <motion.span
            className="l-line-in"
            initial={{ y: '105%' }}
            animate={{ y: 0 }}
            transition={{ duration: 0.9, delay: 0.1 + i * 0.12, ease }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </h1>
  );
}

/** 3D 화장대. 3D가 준비되기 전과 휴대폰에서는 같은 구도의 그림을 보여 줍니다. */
export function VanityVisual({ saved, chips }: { saved: SavedItem[]; chips: string[] }) {
  return (
    <div className="l-hero-frame">
      <Image
        src="/landing/hero.webp"
        alt="벽 앞의 화장대. 거울 조명이 켜져 있고 유리 선반과 트레이에 화장품이 놓여 있어요."
        width={1200}
        height={1440}
        sizes="(max-width: 767px) 92vw, 50vw"
      />
      <Hero3D saved={saved} chips={chips} />
    </div>
  );
}

export type Step = { img: string; alt: string; title: string; body: string; extra?: ReactNode };

/** 넓은 화면: 왼쪽 그림이 고정되고, 오른쪽 글을 읽는 단계에 맞춰 그림이 바뀝니다. 휴대폰: 단계마다 그림이 위에 붙습니다. */
export function StepsScroller({ steps }: { steps: Step[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="l-steps">
      <div className="l-steps-pin" aria-hidden>
        {steps.map((s, i) => (
          <motion.div
            key={s.img}
            className="l-steps-img"
            initial={false}
            animate={{ opacity: active === i ? 1 : 0, scale: active === i ? 1 : 1.04 }}
            transition={{ duration: 0.6, ease }}
          >
            <Image src={s.img} alt="" width={1000} height={1000} sizes="40vw" />
          </motion.div>
        ))}
        <ol className="l-steps-dots">
          {steps.map((s, i) => (
            <li key={s.img} className={active === i ? 'on' : ''} />
          ))}
        </ol>
      </div>
      <div className="l-steps-text">
        {steps.map((s, i) => (
          <StepBlock key={s.img} step={s} onActive={() => setActive(i)} />
        ))}
      </div>
    </div>
  );
}

function StepBlock({ step, onActive }: { step: Step; onActive: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.6 });
  useEffect(() => {
    if (inView) onActive();
  }, [inView, onActive]);
  return (
    <article ref={ref} className={`l-step${inView ? ' on' : ''}`}>
      <div className="l-step-img-m">
        <Image src={step.img} alt={step.alt} width={1000} height={1000} sizes="92vw" />
      </div>
      <h3>{step.title}</h3>
      <p>{step.body}</p>
      {step.extra}
    </article>
  );
}
