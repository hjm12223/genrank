/**
 * 히어로의 제품 줄. 제품이 하나씩 선반에 내려앉고, 누르면 그 종류 페이지로 갑니다.
 * 움직임은 CSS뿐이라 자바스크립트를 받기 전에도 보입니다.
 */
import type { CSSProperties } from 'react';
import { CATEGORIES } from '@/lib/config';
import type { Category } from '@/lib/types';
import { Cutout, cutoutRatio } from './Cutout';

/** 가장 큰 제품을 1로 본 실제 크기 비율 */
const SIZE: Record<Category, number> = { cleansing: 1, toner: 1, serum: 0.8, cream: 0.56, sun: 0.9, base: 0.79, eye: 0.82, lip: 0.68 };

export function Lineup() {
  return (
    <ul className="l-lineup">
      {CATEGORIES.map((c, i) => (
        <li key={c.id} style={{ flexGrow: cutoutRatio(c.id) * SIZE[c.id], '--i': i } as CSSProperties}>
          <a href={`/c/${c.id}`} aria-label={`${c.label} 둘러보기`}>
            <span className="l-lineup-art" style={{ viewTransitionName: `product-${c.id}` }}>
              <Cutout category={c.id} sizes="(max-width: 1023px) 25vw, 200px" priority />
            </span>
            <span className="l-lineup-name" aria-hidden>
              {c.label}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
