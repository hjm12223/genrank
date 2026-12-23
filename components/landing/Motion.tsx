'use client';
/**
 * 랜딩의 움직이는 부분만 모은 클라이언트 컴포넌트입니다. 나머지는 서버에서 그립니다.
 * 움직임마다 이유가 있습니다: 제목은 읽는 순서, 쓰는 법은 지금 보는 단계, 겹침 장면(./Overlap.tsx)은 실제 비율.
 * '동작 줄이기'를 켠 사용자에게는 모두 멈춘 상태로 보입니다(MotionConfig reducedMotion="user").
 */
import Image from 'next/image';
import { MotionConfig, motion, useInView } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import Hero3D from './Hero3D';
import type { SavedItem } from '@/lib/types';

const ease = [0.16, 1, 0.3, 1] as const;

export function LandingMotion({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * 화면에 처음 들어온 때를 알려 줍니다.
 * 'idle'은 완성된 모습입니다. 서버에서 그린 HTML, 이미 보이는 자리, '동작 줄이기'에서는 계속 idle이라 내용이 숨지 않습니다.
 */
export type Phase = 'idle' | 'wait' | 'seen';
export function useSeen<T extends Element>(amount = 0.4): [RefObject<T | null>, Phase] {
  const ref = useRef<T>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    setPhase('wait');
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setPhase('seen');
        io.disconnect();
      },
      { threshold: amount },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [amount]);
  return [ref, phase];
}

/** 안쪽 CSS가 data-seen을 보고 움직입니다 (예: AI 수 막대가 하나씩 켜짐). */
export function Seen({ children, className }: { children: ReactNode; className?: string }) {
  const [ref, phase] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={className} data-seen={phase}>
      {children}
    </div>
  );
}

/** 구역 제목. 히어로 제목처럼 가림막 아래에서 올라옵니다. */
export function Headline({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  const [ref, phase] = useSeen<HTMLHeadingElement>(0.6);
  return (
    <h2 id={id} ref={ref} className={`l-headline ${className ?? ''}`} data-seen={phase}>
      <span>{children}</span>
    </h2>
  );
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
        height={1200}
        sizes="(max-width: 767px) 92vw, 50vw"
      />
      <Hero3D saved={saved} chips={chips} />
    </div>
  );
}

export type Step = { img: string; alt: string; title: string; body: string; extra?: ReactNode };

/** 넓은 화면: 왼쪽 그림이 고정되고, 오른쪽 글을 읽는 단계에 맞춰 다음 그림이 아래에서 덮고 올라옵니다. 휴대폰: 단계마다 그림이 위에 붙습니다. */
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
            animate={{ clipPath: i <= active ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)', scale: i < active ? 1.06 : 1 }}
            transition={{ duration: 0.8, ease }}
          >
            <Image src={s.img} alt="" width={1000} height={800} sizes="40vw" />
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
  // 화면 가운데 선에 걸친 단계 하나만 고릅니다 (세 단계가 한 화면에 다 보여도 차례대로 바뀝니다)
  const inView = useInView(ref, { margin: '-50% 0px -50% 0px' });
  useEffect(() => {
    if (inView) onActive();
  }, [inView, onActive]);
  return (
    <article ref={ref} className={`l-step${inView ? ' on' : ''}`}>
      <div className="l-step-img-m">
        <Image src={step.img} alt={step.alt} width={1000} height={800} sizes="92vw" />
      </div>
      <h3>{step.title}</h3>
      <p>{step.body}</p>
      {step.extra}
    </article>
  );
}
