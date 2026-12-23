/** 배경이 투명한 제품 사진에서 여백을 잘라 제품 윤곽만 보여 줍니다. 값은 640x800 사진 안의 제품 위치(px)입니다. */
import Image from 'next/image';
import type { Category } from '@/lib/types';

const W = 640;
const H = 800;
const BOX: Record<Category, [left: number, top: number, right: number, bottom: number]> = {
  cleansing: [217, 74, 421, 757],
  toner: [221, 74, 417, 757],
  serum: [212, 74, 426, 757],
  cream: [48, 230, 591, 756],
  sun: [182, 74, 456, 757],
  base: [167, 75, 472, 756],
  eye: [269, 74, 369, 757],
  lip: [238, 75, 400, 756],
};

/** 제품 윤곽의 가로 ÷ 세로 */
export function cutoutRatio(c: Category) {
  const [l, t, r, b] = BOX[c];
  return (r - l) / (b - t);
}

export function Cutout({ category, sizes, priority }: { category: Category; sizes: string; priority?: boolean }) {
  const [l, t, r, b] = BOX[category];
  const w = r - l;
  const h = b - t;
  return (
    <span className="cut" style={{ aspectRatio: `${w} / ${h}` }}>
      <Image
        src={`/landing/product-${category}.webp`}
        alt=""
        width={W}
        height={H}
        sizes={sizes}
        priority={priority}
        style={{ width: `${(W / w) * 100}%`, left: `${(-l / w) * 100}%`, top: `${(-t / h) * 100}%` }}
      />
    </span>
  );
}
