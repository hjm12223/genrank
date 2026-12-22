'use client';
/**
 * 히어로의 화장대 그림 위에 실제 3D 화장대를 올립니다 (1024px 이상, WebGL이 있을 때만).
 * 3D가 준비될 때까지는 같은 구도의 렌더 그림이 보이고, 준비되면 부드럽게 바뀝니다.
 * 선반의 제품을 누르면 그 종류의 추천 페이지로 갑니다.
 */
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import type { SavedItem } from '@/lib/types';

const Vanity3D = dynamic(() => import('../Vanity3D'), { ssr: false });

export default function Hero3D({ saved, chips }: { saved: SavedItem[]; chips: string[] }) {
  const [go, setGo] = useState(false);
  const [ready, setReady] = useState(false);
  const [env, setEnv] = useState({ dark: false, reduced: false });

  useEffect(() => {
    let ok = false;
    try {
      const c = document.createElement('canvas');
      ok = !!(c.getContext('webgl2') || c.getContext('webgl')) && matchMedia('(min-width: 1024px)').matches;
    } catch {
      ok = false;
    }
    if (!ok) return;
    setEnv({
      dark: matchMedia('(prefers-color-scheme: dark)').matches,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(() => setGo(true));
    else setTimeout(() => setGo(true), 600);
  }, []);

  if (!go) return null;
  return (
    <div className={`l-hero-3d ${ready ? 'ready' : ''}`}>
      <Vanity3D
        saved={saved}
        current={null}
        lit
        mobile={false}
        dark={env.dark}
        reduced={env.reduced}
        zoom={false}
        onReady={() => setReady(true)}
        onLost={() => setGo(false)}
        onPick={(c) => {
          location.href = `/c/${c}`;
        }}
        onOpenSaved={() => {
          location.href = '/vanity';
        }}
        mirrorContent={
          <div className="mirror-card lit">
            <p className="reflection-title">오늘의 나</p>
            <ul className="chips">
              {chips.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="reflection-sub">선반의 제품을 눌러 보세요</p>
          </div>
        }
      />
      {ready && <p className="l-hero-3d-hint">드래그해서 돌려 보고, 선반의 제품을 눌러 보세요</p>}
    </div>
  );
}
