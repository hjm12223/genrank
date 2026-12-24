'use client';
/**
 * 랜딩의 움직이는 부분만 모은 클라이언트 컴포넌트입니다. 나머지는 서버에서 그립니다.
 * '동작 줄이기'를 켠 사용자에게는 모두 멈춘 상태로 보입니다(MotionConfig reducedMotion="user").
 */
import Image from 'next/image';
import { MotionConfig } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import Hero3D from './Hero3D';
import type { SavedItem } from '@/lib/types';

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
