import { useId } from 'react';
import { Cutout, cutoutRatio } from '../landing/Cutout';
import type { Category } from '@/lib/types';

/**
 * 직접 그린 제품 일러스트. 종류마다 병 모양이 다르고, 제품 id로 색을 골라 같은 종류 안에서도 구분됩니다.
 * viewBox 60x110, 바닥선은 y=102.
 */

const TONES: Record<Category, string[]> = {
  cleansing: ['#9CCFE0', '#B5DFD0', '#F0C3D2'],
  toner: ['#CBE5D6', '#E2D5F0', '#F5DFC4'],
  serum: ['#E8B44A', '#F2A088', '#BFD2F2'],
  cream: ['#F3EDE8', '#F6D6DD', '#D8E7F4'],
  sun: ['#F5AE66', '#FFD46A', '#A6D8DA'],
  base: ['#E5B697', '#D69F7B', '#EFCBB1'],
  eye: ['#5B4B8A', '#3A3546', '#7A5C61'],
  lip: ['#C2415D', '#DE5F7D', '#9E2F49'],
};
const CAPS: Record<Category, string> = {
  cleansing: '#F7F6F8',
  toner: '#2A2730',
  serum: '#2A2730',
  cream: '#BFC3CC',
  sun: '#F7F6F8',
  base: '#2A2730',
  eye: '#2A2730',
  lip: '#2A2730',
};

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const productTone = (category: Category, id = '') => TONES[category][hash(id) % 3];

type Shape = { d?: string; x?: number; y?: number; w?: number; h?: number; r?: number; role: 'body' | 'cap' | 'metal' | 'label' };

/** 종류별 부품. 그리는 순서대로 나열합니다. */
const PARTS: Record<Category, Shape[]> = {
  cleansing: [
    { role: 'cap', x: 20, y: 16, w: 22, h: 9, r: 3 },
    { role: 'cap', x: 38, y: 18, w: 16, h: 4, r: 2 },
    { role: 'cap', x: 27, y: 24, w: 6, h: 11 },
    { role: 'cap', x: 21, y: 34, w: 18, h: 11, r: 2 },
    { role: 'body', x: 10, y: 44, w: 40, h: 58, r: 10 },
    { role: 'label', x: 16, y: 62, w: 28, h: 22, r: 3 },
  ],
  toner: [
    { role: 'cap', x: 22, y: 14, w: 16, h: 18, r: 3 },
    { role: 'body', d: 'M14 52 Q14 40 24 38 L24 31 L36 31 L36 38 Q46 40 46 52 L46 97 Q46 102 41 102 L19 102 Q14 102 14 97 Z' },
    { role: 'label', x: 18, y: 60, w: 24, h: 26, r: 2 },
  ],
  serum: [
    { role: 'cap', d: 'M22 40 L22 22 Q22 9 30 9 Q38 9 38 22 L38 40 Z' },
    { role: 'metal', x: 19, y: 39, w: 22, h: 14, r: 2 },
    { role: 'body', x: 13, y: 52, w: 34, h: 50, r: 7 },
    { role: 'label', x: 17, y: 66, w: 26, h: 20, r: 2 },
  ],
  cream: [
    { role: 'body', x: 5, y: 68, w: 50, h: 34, r: 10 },
    { role: 'metal', x: 3, y: 54, w: 54, h: 16, r: 5 },
    { role: 'label', x: 13, y: 78, w: 34, h: 13, r: 2 },
  ],
  sun: [
    { role: 'body', d: 'M12 14 L48 14 L48 21 Q48 24 46 28 L40 80 L20 80 L14 28 Q12 24 12 21 Z' },
    { role: 'cap', x: 18, y: 79, w: 24, h: 23, r: 4 },
    { role: 'label', x: 20, y: 34, w: 20, h: 30, r: 2 },
  ],
  base: [
    { role: 'cap', x: 20, y: 14, w: 20, h: 26, r: 3 },
    { role: 'metal', x: 23, y: 39, w: 14, h: 9 },
    { role: 'body', x: 10, y: 47, w: 40, h: 55, r: 6 },
    { role: 'label', x: 16, y: 58, w: 28, h: 9, r: 2 },
  ],
  eye: [
    { role: 'cap', x: 20, y: 8, w: 20, h: 38, r: 9 },
    { role: 'metal', x: 19, y: 44, w: 22, h: 5, r: 1 },
    { role: 'body', x: 20, y: 48, w: 20, h: 54, r: 9 },
  ],
  lip: [
    { role: 'body', d: 'M20 52 L20 33 Q20 24 30 17 L40 22 L40 52 Z' },
    { role: 'metal', x: 17, y: 50, w: 26, h: 14, r: 1 },
    { role: 'cap', x: 15, y: 63, w: 30, h: 39, r: 3 },
  ],
};

type ArtProps = { category: Category; id?: string; size?: number; ghost?: boolean; className?: string };

/** 같은 종류 안에서 제품을 구분하는 색조. 실제 용기 색이 아닙니다. */
const HUES = [0, -9, -18];

/** 제품 그림. 알아볼 만한 크기면 사진을, 아주 작거나 빈 칸이면 선으로 그린 그림을 씁니다. */
export function ProductArt(props: ArtProps) {
  const { category, id = '', size = 56, ghost, className } = props;
  if (ghost || size < 26) return <DrawnArt {...props} />;
  const h = Math.round(size * 1.8);
  const w = Math.round(Math.min(h * cutoutRatio(category), size * 1.5));
  return (
    <span className={className} aria-hidden style={{ display: 'block', width: w, filter: `hue-rotate(${HUES[hash(id) % 3]}deg)` }}>
      <Cutout category={category} sizes={`${w * 3}px`} />
    </span>
  );
}

function DrawnArt({
  category,
  id,
  size = 56,
  ghost = false,
  className,
}: {
  category: Category;
  id?: string;
  size?: number;
  ghost?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const tone = productTone(category, id);
  const fills = { body: tone, cap: CAPS[category], metal: `url(#m${uid})`, label: 'rgba(255,255,255,.78)' };

  const draw = (s: Shape, i: number, overlay?: string) => {
    // 빈 칸: 점선 대신 반투명 유리 실루엣
    const fill = overlay ?? (ghost ? 'currentColor' : fills[s.role]);
    const ghostPart = ghost && !overlay;
    const key = `${overlay ? 'o' : 'f'}${i}`;
    const common = {
      fill,
      fillOpacity: ghostPart ? (s.role === 'label' ? 0 : 0.2) : undefined,
      stroke: ghostPart ? 'currentColor' : undefined,
      strokeOpacity: ghostPart ? 0.6 : undefined,
      strokeWidth: ghostPart ? 1.2 : undefined,
    };
    return s.d ? <path key={key} {...common} d={s.d} /> : <rect key={key} {...common} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} />;
  };

  return (
    <svg
      className={className}
      viewBox="0 0 60 110"
      width={size}
      height={(size * 110) / 60}
      aria-hidden
      focusable="false"
    >
      <defs>
        {/* 둥근 몸체 느낌: 가장자리는 어둡게, 왼쪽에 하이라이트 */}
        <linearGradient id={`s${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor="#1b1020" stopOpacity=".22" />
          <stop offset=".18" stopColor="#fff" stopOpacity="0" />
          <stop offset=".28" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".4" stopColor="#fff" stopOpacity="0" />
          <stop offset=".82" stopColor="#1b1020" stopOpacity=".06" />
          <stop offset="1" stopColor="#1b1020" stopOpacity=".28" />
        </linearGradient>
        <linearGradient id={`m${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor="#8E929C" />
          <stop offset=".35" stopColor="#F4F5F7" />
          <stop offset=".6" stopColor="#B4B8C1" />
          <stop offset="1" stopColor="#7C808A" />
        </linearGradient>
        <radialGradient id={`g${uid}`}>
          <stop offset="0" stopColor="#1b1020" stopOpacity=".28" />
          <stop offset="1" stopColor="#1b1020" stopOpacity="0" />
        </radialGradient>
      </defs>
      {!ghost && <ellipse cx="30" cy="103" rx="25" ry="4" fill={`url(#g${uid})`} />}
      {PARTS[category].map((s, i) => draw(s, i))}
      {!ghost && PARTS[category].filter((s) => s.role !== 'label').map((s, i) => draw(s, i, `url(#s${uid})`))}
      {!ghost &&
        PARTS[category]
          .filter((s) => s.role === 'label' && s.w && s.h && s.h >= 12)
          .map((s, i) => (
            <g key={`l${i}`} fill={tone} opacity={0.75}>
              <rect x={s.x! + s.w! * 0.2} y={s.y! + s.h! * 0.35} width={s.w! * 0.6} height={1.6} rx={0.8} />
              <rect x={s.x! + s.w! * 0.3} y={s.y! + s.h! * 0.58} width={s.w! * 0.4} height={1.2} rx={0.6} />
            </g>
          ))}
    </svg>
  );
}
