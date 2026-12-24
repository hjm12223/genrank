'use client';

/**
 * Blender로 만든 화장대(public/models/vanity.glb)와 제품(products.glb)을 띄우는 3D 장면.
 * 모델은 scripts/blender/build_vanity.py로 다시 만들 수 있습니다.
 *
 * 화면 낭독기와 키보드 사용자는 캔버스 밖의 HTML 버튼으로 같은 동작을 합니다. 캔버스는 aria-hidden입니다.
 */

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { categoryLabel } from '@/lib/config';
import { trayItems, type ShelfItem } from '@/lib/detail';
import type { Category, SavedItem } from '@/lib/types';
import { productTone } from './art/ProductArt';

const VANITY_URL = '/models/vanity.glb';
const PRODUCTS_URL = '/models/products.glb';
const TRAY_SLOTS = 6;
const CATS: Category[] = ['cleansing', 'toner', 'serum', 'cream', 'sun', 'base', 'eye', 'lip'];
const ACCENT = '#b83a57';
/** 선반이 비어 보이지 않게 모델보다 조금 크게 놓습니다 */
const SHELF_SCALE = 1.6;
const TRAY_SCALE = 1.2;

export type Focus = { category: Category; /** 화장대 위에 놓인 제품을 눌렀을 때 */ trayId?: string };

/** 오른쪽 패널의 판정. 화장대가 이 답에 맞춰 움직입니다. */
export type Answer = { key: string; verdict: 'use' | 'buy' | 'unsure'; /** 겹친다고 본, 이미 가진 제품 */ ownId?: string };

export type Vanity3DProps = {
  answer?: Answer | null;
  /** 내 고민 지도에서 고른 고민을 맡은 제품. 트레이에서 함께 앞으로 나옵니다. */
  glow?: string[];
  /** 처음 열 때 제품이 차례로 놓입니다. 같은 구도의 그림 위에 겹쳐 띄울 때는 끕니다. */
  intro?: boolean;
  saved: SavedItem[];
  /** 선반 칸마다 놓인 제품 (이름표에 씁니다) */
  items?: Partial<Record<Category, ShelfItem>>;
  /** 확대해서 볼 제품. null이면 화장대 전체 */
  focus?: Focus | null;
  /** 확대한 상태에서 빈 곳을 눌렀을 때 */
  onBlur?: () => void;
  current: Category | null;
  lit: boolean;
  mobile: boolean;
  dark: boolean;
  reduced: boolean;
  onPick: (c: Category) => void;
  onOpenSaved: (item: SavedItem) => void;
  /** 거울 속에 띄울 HTML (데스크톱만) */
  mirrorContent?: React.ReactNode;
  /** 모델을 다 불러와 첫 장면을 그렸을 때 */
  onReady?: () => void;
  /** WebGL 컨텍스트를 잃었을 때 (그래픽 메모리 부족 등) */
  onLost?: () => void;
};

type Tip = { label: string; pos: THREE.Vector3 } | null;
type HoverFn = (tip: Tip) => void;

/* ---------------- 공통 ---------------- */

const ease = (reduced: boolean, dt: number, speed = 10) => (reduced ? 1 : 1 - Math.exp(-dt * speed));

function useEnvironment(intensity: number) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, intensity]);
}

const PALETTE = {
  light: { wall: '#8c2b41', niche: '#f4dfd3', flute: '#7d1f37', marble: '#ffffff', tray: '#7d1f37' },
  dark: { wall: '#4a1826', niche: '#8a5a58', flute: '#4a1424', marble: '#b9aeae', tray: '#4a1424' },
};
const BRASS = { color: '#d3a466', metalness: 1, roughness: 0.27 };

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 대리석 무늬. 새로 고쳐도 같은 무늬가 나오게 정해진 난수를 씁니다. */
function marbleTexture() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return canvasTexture(1024, 512, (g) => {
    g.fillStyle = '#f8f3ef';
    g.fillRect(0, 0, 1024, 512);
    for (let v = 0; v < 15; v++) {
      const strong = v % 4 === 0;
      let x = rnd() * 1200 - 200;
      let y = -20;
      const lean = 0.9 + rnd() * 1.1;
      g.strokeStyle = strong ? 'rgba(150,118,108,.34)' : 'rgba(176,150,140,.2)';
      g.shadowColor = 'rgba(160,130,120,.5)';
      g.shadowBlur = strong ? 14 : 6;
      g.beginPath();
      g.moveTo(x, y);
      while (y < 540) {
        x += (lean + rnd() * 2 - 1) * 26;
        y += 10 + rnd() * 24;
        g.lineTo(x, y);
      }
      g.lineWidth = strong ? 2.4 : 1.1;
      g.stroke();
    }
  });
}

/** 가운데가 진하고 가장자리로 사라지는 원. 그림자와 조명 번짐에 씁니다. */
const softDot = (rgb: string) =>
  canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    // 가장자리에 테가 보이지 않게 완만하게 줄입니다
    for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(${rgb},${((1 + Math.cos((Math.PI * i) / 10)) / 2) ** 1.6})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });

function useSoftTextures() {
  const t = useMemo(() => ({ shadow: softDot('70,28,30'), glow: softDot('255,226,190') }), []);
  useEffect(() => () => Object.values(t).forEach((x) => x.dispose()), [t]);
  return t;
}

/* ---------------- 화장대 본체 ---------------- */

function useVanity(dark: boolean, mobile: boolean) {
  const { scene } = useGLTF(VANITY_URL);
  const pal = dark ? PALETTE.dark : PALETTE.light;

  const parts = useMemo(() => {
    let halo: THREE.MeshStandardMaterial | null = null;
    const recolor: Record<string, THREE.MeshStandardMaterial> = {};
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const m = mesh.material as THREE.MeshStandardMaterial;
      const name = m.name;
      mesh.castShadow = !mobile && /^(shelf_|mirror_frame|counter|console|tray|drawer)/.test(mesh.name);
      mesh.receiveShadow = !mobile;
      // 데스크톱에서는 안내 문구가 손잡이와 겹쳐 숨깁니다. 아래 서랍 버튼에 손잡이가 있습니다
      if (mesh.name === 'drawer_handle') mesh.visible = mobile;
      if (name === 'mat_silver' || name === 'mat_mirror_rim') {
        mesh.material = new THREE.MeshStandardMaterial({ name, ...BRASS });
      } else if (name === 'mat_slab_edge') {
        mesh.material = new THREE.MeshStandardMaterial({ name, ...BRASS });
      } else if (name === 'mat_glass_shelf') {
        mesh.material = new THREE.MeshPhysicalMaterial({
          name,
          color: '#fff4ee',
          roughness: 0.06,
          metalness: 0.1,
          transparent: true,
          opacity: 0.5,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
        });
        mesh.castShadow = false;
      } else if (name === 'mat_mirror') {
        mesh.material = new THREE.MeshStandardMaterial({ name, color: dark ? '#a8989b' : '#f6efec', metalness: dark ? 0.85 : 0.45, roughness: 0.16 });
      } else if (name === 'mat_mirror_light') {
        const mat = new THREE.MeshStandardMaterial({ name, color: '#fff1e2', emissive: new THREE.Color('#ffd2a8'), emissiveIntensity: 0.2 });
        mesh.material = mat;
        halo = mat;
        mesh.castShadow = false;
      } else if (name === 'mat_wall' || name === 'mat_niche' || name === 'mat_flute' || name === 'mat_marble' || name === 'mat_tray') {
        recolor[name] = m;
        if (name === 'mat_marble' && !m.map) {
          // 위에서 내려다본 좌표로 무늬를 입힙니다 (모델의 UV는 무늬용이 아님)
          const p = mesh.geometry.attributes.position;
          const uv = new Float32Array(p.count * 2);
          for (let i = 0; i < p.count; i++) {
            uv[i * 2] = p.getX(i) / 1.3 + 0.5;
            uv[i * 2 + 1] = (p.getZ(i) - p.getY(i)) / 0.65 + 1.4;
          }
          mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          m.map = marbleTexture();
          m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
          m.roughness = 0.16;
          m.needsUpdate = true;
        }
        if (name === 'mat_flute') m.roughness = 0.42;
      }
    });
    return { halo: halo as THREE.MeshStandardMaterial | null, recolor };
  }, [scene, mobile, dark]);

  useEffect(() => {
    const map: Record<string, string> = {
      mat_wall: pal.wall,
      mat_niche: pal.niche,
      mat_flute: pal.flute,
      mat_marble: pal.marble,
      mat_tray: pal.tray,
    };
    for (const [name, mat] of Object.entries(parts.recolor)) mat.color.set(map[name]);
  }, [parts, pal]);

  const slots = useMemo(() => {
    scene.updateMatrixWorld(true);
    const at = (name: string) => {
      const o = scene.getObjectByName(name);
      return o ? o.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
    };
    return {
      shelf: Object.fromEntries(CATS.map((c) => [c, at(`slot_shelf_${c}`)])) as Record<Category, THREE.Vector3>,
      tray: Array.from({ length: TRAY_SLOTS }, (_, i) => at(`slot_tray_${i + 1}`)),
      mirror: at('slot_mirror'),
    };
  }, [scene]);

  return { scene, halo: parts.halo, slots };
}

/* ---------------- 제품 ---------------- */

function useProductFactory(mobile: boolean, dark: boolean) {
  const { scene } = useGLTF(PRODUCTS_URL);
  const bodies = useRef(new Map<string, THREE.MeshStandardMaterial>());

  return useMemo(
    () =>
      (category: Category, tone: string) => {
        const src = scene.getObjectByName(`product_${category}`);
        if (!src) return new THREE.Group();
        const obj = src.clone(true);
        obj.position.set(0, 0, 0);
        obj.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = false;
          const m = mesh.material as THREE.MeshStandardMaterial;
          if (m.map) {
            // 사진을 입힌 제품: 장면 조명에 어두워지지 않게 사진 밝기를 조금 살려 둡니다
            if (!m.userData.photo) {
              m.userData.photo = true;
              m.emissive = new THREE.Color('#ffffff');
              m.emissiveMap = m.map;
              m.roughness = 0.38;
              m.needsUpdate = true;
            }
            m.emissiveIntensity = dark ? 0.2 : 0.26;
            return;
          }
          if (m.name === 'mat_body') {
            let body = bodies.current.get(tone);
            if (!body) {
              body = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.3, metalness: 0 });
              bodies.current.set(tone, body);
            }
            mesh.material = body;
          }
        });
        return obj;
      },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, mobile, dark],
  );
}

function ShelfProduct({
  category,
  position,
  item,
  active,
  focused,
  shadow,
  reduced,
  make,
  onPick,
  onHover,
  intro,
}: {
  intro: boolean;
  focused: boolean;
  shadow: THREE.Texture;
  onHover: HoverFn;
  category: Category;
  position: THREE.Vector3;
  item: ShelfItem | undefined;
  active: boolean;
  reduced: boolean;
  make: (c: Category, tone: string) => THREE.Object3D;
  onPick: (c: Category) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const tone = productTone(category, item?.productId ?? category);
  const obj = useMemo(() => make(category, tone), [make, category, tone]);
  /** 처음 한 번, 아래 선반부터 차례로 올라옵니다 */
  const wait = useRef(intro ? CATS.indexOf(category) * 0.06 : 0);

  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    if (wait.current > 0 && !reduced) {
      wait.current -= Math.min(dt, 0.05);
      g.scale.setScalar(0.001);
      return;
    }
    const k = ease(reduced, dt);
    const lift = focused ? 0 : active ? 0.018 : hover ? 0.01 : 0;
    g.position.y += (lift - g.position.y) * k;
    // 사진을 앞에서 입힌 모델이라 한 바퀴 돌리지 않고 좌우로만 천천히 흔듭니다
    const turn = (focused || active) && !reduced ? Math.sin(clock.elapsedTime * 0.8) * 0.38 : 0;
    g.rotation.y += (turn - g.rotation.y) * ease(reduced, dt, 4);
    const s = SHELF_SCALE * ((hover || active) && !focused ? 1.06 : 1);
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k);
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      m.opacity += ((focused ? 0 : active ? 0.85 : hover ? 0.35 : 0) - m.opacity) * k;
    }
  });

  useEffect(() => {
    if (!hover || focused) return;
    document.body.style.cursor = 'pointer';
    onHover({ label: item?.name ?? `${categoryLabel(category)} 둘러보기`, pos: position.clone().add(new THREE.Vector3(0, 0.2, 0)) });
    return () => {
      document.body.style.cursor = '';
      onHover(null);
    };
  }, [hover, focused, onHover, category, item?.name, position]);

  return (
    <group position={position}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.001}>
        <ringGeometry args={[0.052, 0.058, 48]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.0015} scale={[0.14, 0.1, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={shadow} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* 누르기 쉽게 제품보다 큰 보이지 않는 상자 */}
      <mesh
        position-y={0.08}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
        }}
        onPointerOut={() => setHover(false)}
        onClick={(e) => {
          e.stopPropagation();
          onPick(category);
        }}
      >
        <boxGeometry args={[0.17, 0.17, 0.14]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      <group ref={ref}>
        <primitive object={obj} />
      </group>
    </group>
  );
}

/** 떨어지는 데 걸리는 시간(초)과 높이(m) */
const FALL = { time: 0.36, from: 0.3 };
const LEAVE_TIME = 0.24;
/** 판정이 가리킨 제품이 서는 자리: 트레이 안에서 가운데 앞쪽으로 */
const TRAY_CENTER_X = 0.02;
const stepOut = (p: THREE.Vector3) => ({ x: p.x + (TRAY_CENTER_X - p.x) * 0.2, z: p.z + 0.04 });

function TrayProduct({
  item,
  position,
  shadow,
  reduced,
  make,
  onOpen,
  onHover,
  enter,
  match = false,
  leaving = false,
  onGone,
}: {
  shadow: THREE.Texture;
  onHover: HoverFn;
  item: SavedItem;
  position: THREE.Vector3;
  reduced: boolean;
  make: (c: Category, tone: string) => THREE.Object3D;
  onOpen: (item: SavedItem) => void;
  /** 몇 초 뒤에 떨어질지. null이면 처음부터 놓여 있습니다. 처음 나타날 때의 값만 씁니다. */
  enter: number | null;
  /** 판정에서 '있는 것부터 쓰기'로 가리킨 제품 */
  match?: boolean;
  leaving?: boolean;
  onGone?: (id: string) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const shade = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const tone = productTone(item.category, item.productId);
  const obj = useMemo(() => make(item.category, tone), [make, item.category, tone]);
  const [hover, setHover] = useState(false);
  const spin = useMemo(() => ((item.productId.length * 37) % 50) / 100 - 0.25, [item.productId]);
  const fall = useRef(enter === null || reduced ? FALL.time : -enter);
  const left = useRef(0);

  useFrame((_, dt) => {
    const g = ref.current;
    const b = body.current;
    if (!g || !b) return;
    const step = Math.min(dt, 0.05);
    const k = ease(reduced, step, 8);
    let y = b.position.y;
    let size = 1;
    if (leaving) {
      // 다 쓴 제품: 살짝 들리며 작아져 사라집니다
      left.current += step;
      const t = reduced ? 1 : Math.min(1, left.current / LEAVE_TIME);
      y = 0.05 * t;
      size = Math.max(0.001, 1 - t * t);
      if (t === 1) onGone?.(item.productId);
    } else if (fall.current < FALL.time) {
      fall.current += step;
      const t = THREE.MathUtils.clamp(fall.current / FALL.time, 0, 1);
      y = FALL.from * (1 - t * t);
      size = fall.current <= 0 ? 0.001 : Math.min(1, t * 3);
    } else {
      // '동작 줄이기'에서는 앞으로 나서지 않고 바닥의 빛으로만 알립니다
      const lift = match && !reduced ? 0.004 : hover ? 0.012 : 0;
      y += (lift - y) * k;
    }
    b.position.y = y;
    b.scale.setScalar(size);
    const landed = !leaving && fall.current >= FALL.time;
    const to = match && landed && !reduced ? stepOut(position) : position;
    g.position.x += (to.x - g.position.x) * k;
    g.position.z += (to.z - g.position.z) * k;
    if (shade.current) (shade.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * size * Math.max(0, 1 - y / FALL.from);
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      m.opacity += ((match && landed ? 1 : 0) - m.opacity) * ease(false, step, 9);
    }
  });

  useEffect(() => {
    if (!hover) return;
    document.body.style.cursor = 'pointer';
    onHover({ label: item.name, pos: position.clone().add(new THREE.Vector3(0, 0.17, 0)) });
    return () => {
      document.body.style.cursor = '';
      onHover(null);
    };
  }, [hover, onHover, item.name, position]);

  return (
    <group position-y={position.y}>
      <group ref={ref} position={[position.x, 0, position.z]} rotation-y={spin}>
        <group ref={body} position-y={enter === null || reduced ? 0 : FALL.from} scale={enter === null || reduced ? 1 : 0.001}>
          <primitive object={obj} scale={TRAY_SCALE} />
        </group>
        <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.002}>
          <ringGeometry args={[0.036, 0.041, 48]} />
          <meshBasicMaterial color="#ffe9c9" transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={shade} rotation-x={-Math.PI / 2} position-y={0.0015} scale={[0.09, 0.075, 1]}>
          <planeGeometry />
          <meshBasicMaterial map={shadow} transparent opacity={0.5} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh
          position-y={0.06}
          onPointerOver={(e) => {
            e.stopPropagation();
            if (!leaving) setHover(true);
          }}
          onPointerOut={() => setHover(false)}
          onClick={(e) => {
            e.stopPropagation();
            if (!leaving) onOpen(item);
          }}
        >
          <boxGeometry args={[0.075, 0.13, 0.075]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/* ---------------- 장면 ---------------- */

type Overlay = {
  mirrorEl: React.RefObject<HTMLDivElement | null>;
  tipEl: React.RefObject<HTMLSpanElement | null>;
  tip: React.RefObject<Tip>;
  onHover: HoverFn;
  /** 마우스를 올리지 않아도 보이는 이름표 (판정이 가리킨 제품) */
  onPin: HoverFn;
};

/** 3D 좌표를 화면 좌표로 바꿔 HTML 오버레이(거울 카드, 이름표)를 따라 붙입니다. React 상태를 쓰지 않습니다. */
function Tracker({ mirror, overlay, hidden }: { mirror: THREE.Vector3; overlay: Overlay; hidden: boolean }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const place = (el: HTMLElement | null, p: THREE.Vector3) => {
      if (!el) return;
      v.copy(p).project(camera);
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, -50%)`;
    };
    place(overlay.mirrorEl.current, mirror);
    if (overlay.mirrorEl.current) overlay.mirrorEl.current.style.visibility = hidden ? 'hidden' : 'visible';
    const tip = overlay.tip.current;
    if (overlay.tipEl.current) {
      overlay.tipEl.current.style.opacity = tip ? '1' : '0';
      if (tip) place(overlay.tipEl.current, tip.pos);
    }
  });
  return null;
}

/** 선반의 황동 테두리와 선반 아래 간접 조명 */
function ShelfTrim({ glow, dark }: { glow: THREE.Texture; dark: boolean }) {
  return (
    <>
      {[1.01, 1.23, 1.45, 1.67].map((top) => (
        <group key={top} position={[0.27, top, 0]}>
          <mesh position={[0, -0.009, 0.151]}>
            <boxGeometry args={[0.426, 0.007, 0.004]} />
            <meshStandardMaterial {...BRASS} />
          </mesh>
          {/* 제품 뒤 벽을 밝히는 빛. 제품이 배경에서 떠 보입니다 */}
          <mesh position={[0, 0.085, 0.002]} scale={[0.56, 0.27, 1]}>
            <planeGeometry />
            <meshBasicMaterial map={glow} transparent opacity={dark ? 0.34 : 0.45} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* 거울 둘레 (build_vanity.py의 MIRROR와 같은 치수) */
const PILL = { x: -0.25, y: 1.4, r: 0.21, straight: 0.38 };
const BULBS = 24;

function pillShape(r: number) {
  const h = PILL.straight / 2;
  const s = new THREE.Shape();
  s.moveTo(r, -h);
  s.lineTo(r, h);
  s.absarc(0, h, r, 0, Math.PI, false);
  s.lineTo(-r, -h);
  s.absarc(0, -h, r, Math.PI, Math.PI * 2, false);
  return s;
}

const BULB_OFF = new THREE.Color('#c99a8c');
const BULB_ON = new THREE.Color('#fff6e2');

/** 거울 둘레의 전구. 평소에는 은은하고, 화장대를 쓰기 시작하면 아래에서부터 차례로 켜집니다. */
function MirrorBulbs({ lit, start, pulse, dark, reduced, glow }: { /** 처음 밝기 */ start: number; /** 바뀔 때마다 전구가 아래에서부터 다시 켜집니다 */ pulse: string | null; lit: boolean; dark: boolean; reduced: boolean; glow: THREE.Texture }) {
  const plate = useMemo(() => new THREE.ExtrudeGeometry(pillShape(PILL.r + 0.045), { depth: 0.016, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 48 }), []);
  useEffect(() => () => plate.dispose(), [plate]);
  const spots = useMemo(() => {
    const pts = pillShape(PILL.r + 0.023).getSpacedPoints(BULBS).slice(0, BULBS);
    const low = Math.min(...pts.map((p) => p.y));
    const high = Math.max(...pts.map((p) => p.y));
    return pts.map((p) => ({ x: p.x, y: p.y, order: (p.y - low) / (high - low) }));
  }, []);
  const bulbs = useRef<(THREE.Mesh | null)[]>([]);
  const halos = useRef<(THREE.Mesh | null)[]>([]);
  const level = useRef(spots.map(() => start));
  const since = useRef(0);
  useEffect(() => {
    since.current = 0;
  }, [lit]);
  /** 판정이 나온 뒤 지난 시간. 가진 것이 트레이에 내려앉을 때까지 기다렸다가 시작합니다. */
  const swept = useRef(Infinity);
  useEffect(() => {
    swept.current = pulse && !reduced ? -FALL.time : Infinity;
  }, [pulse, reduced]);

  useFrame((_, dt) => {
    since.current += Math.min(dt, 0.05);
    swept.current += Math.min(dt, 0.05);
    const sweep = swept.current;
    spots.forEach((s, i) => {
      const rest = lit && (reduced || since.current > s.order * 0.7) ? 1 : lit ? level.current[i] : 0.35;
      // 내려앉는 동안에는 지금 밝기로 기다립니다. 첫 제품일 때 전구가 두 번 켜지지 않게 합니다
      const goal = sweep <= 0 ? level.current[i] : sweep < 0.12 + s.order * 0.55 ? 0.3 : sweep < Infinity && lit ? 1 : rest;
      level.current[i] += (goal - level.current[i]) * ease(reduced, dt, goal < level.current[i] ? 18 : 12);
      const v = level.current[i];
      (bulbs.current[i]?.material as THREE.MeshBasicMaterial | undefined)?.color.lerpColors(BULB_OFF, BULB_ON, v);
      const h = halos.current[i]?.material as THREE.MeshBasicMaterial | undefined;
      if (h) h.opacity = v * 0.8;
    });
  });

  return (
    <group position={[PILL.x, PILL.y, 0]}>
      <mesh geometry={plate} position-z={0.006} castShadow receiveShadow>
        <meshStandardMaterial color={dark ? PALETTE.dark.flute : PALETTE.light.flute} roughness={0.3} />
      </mesh>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, s.y, 0.034]}>
          <mesh
            ref={(m) => {
              bulbs.current[i] = m;
            }}
          >
            <sphereGeometry args={[0.0105, 20, 14]} />
            <meshBasicMaterial color={BULB_OFF} toneMapped={false} />
          </mesh>
          <mesh
            ref={(m) => {
              halos.current[i] = m;
            }}
            position-z={0.012}
            scale={0.075}
          >
            <planeGeometry />
            <meshBasicMaterial map={glow} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 트레이의 황동 테두리와, 아직 비어 있는 자리 표시 */
function TrayTrim({ slots, filled }: { slots: THREE.Vector3[]; filled: number }) {
  return (
    <>
      <mesh position={[0.02, 0.912, 0.25]} rotation-x={-Math.PI / 2} scale={[1, 0.55, 1]}>
        <torusGeometry args={[0.24, 0.004, 12, 96]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      {slots.slice(filled).map((p, i) => (
        <mesh key={i} position={[p.x, p.y + 0.001, p.z]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.026, 0.0285, 40]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
      ))}
    </>
  );
}

type Controls = { target: THREE.Vector3; enabled: boolean; minDistance: number; maxDistance: number; minPolarAngle: number; update: () => void };

/** 제품을 고르면 그 앞으로 다가가고, 풀면 처음 보던 자리로 돌아옵니다. 움직이는 동안에는 드래그를 잠급니다. */
function CameraRig({ at, home, target, reduced }: { at: THREE.Vector3 | null; home: THREE.Vector3; target: THREE.Vector3; reduced: boolean }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as Controls | null;
  const goal = useRef<{ pos: THREE.Vector3; look: THREE.Vector3; near: boolean } | null>(null);
  const back = useRef<THREE.Vector3 | null>(null);
  const first = useRef(true);

  // 거리 제한은 여기서만 정합니다. 속성으로 넘기면 이동을 시작하기 전에 카메라가 한 번 튑니다.
  const limit = useCallback(
    (near: boolean) => {
      if (!controls) return;
      controls.minDistance = near ? 0.3 : 1.9;
      controls.maxDistance = near ? 0.75 : 3.1;
      controls.minPolarAngle = near ? 1.1 : 1.25;
    },
    [controls],
  );

  useEffect(() => {
    if (!controls || goal.current) return;
    limit(false);
    controls.target.copy(target);
    controls.update();
  }, [controls, target, limit]);

  useEffect(() => {
    if (first.current && !at) {
      first.current = false;
      return;
    }
    first.current = false;
    if (at) {
      // 돌아오는 중에 다시 누르면, 처음 보던 자리를 그대로 기억합니다
      if (!goal.current) back.current ??= camera.position.clone();
      const look = at.clone().add(new THREE.Vector3(0, 0.09, 0));
      goal.current = { look, pos: look.clone().add(new THREE.Vector3(0.045, 0.03, 0.52)), near: true };
    } else {
      goal.current = { look: target.clone(), pos: (back.current ?? home).clone(), near: false };
    }
  }, [at, camera, home, target]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    controls.enabled = false;
    const k = ease(reduced, Math.min(dt, 0.05), 4.2);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.look, k);
    camera.lookAt(controls.target);
    if (camera.position.distanceTo(g.pos) < 0.002) {
      camera.position.copy(g.pos);
      controls.target.copy(g.look);
      goal.current = null;
      if (!g.near) back.current = null;
      limit(g.near);
      controls.enabled = true;
    }
  });
  return null;
}

function Scene({ answer, glow, intro = false, items, focus, view, saved, current, lit, mobile, dark, reduced, onPick, onOpenSaved, onReady, overlay }: Vanity3DProps & { overlay: Overlay; view: { home: THREE.Vector3; target: THREE.Vector3 } }) {
  useEnvironment(dark ? 0.4 : 0.62);
  const soft = useSoftTextures();
  const { scene, halo, slots } = useVanity(dark, mobile);
  const make = useProductFactory(mobile, dark);
  const filledBy = useMemo(() => {
    const m = new Map<Category, ShelfItem>();
    for (const s of saved) if (!m.has(s.category)) m.set(s.category, s);
    for (const [c, item] of Object.entries(items ?? {})) m.set(c as Category, item);
    return m;
  }, [saved, items]);
  const ownId = answer?.verdict === 'use' ? answer.ownId : undefined;
  const tray = useMemo(() => trayItems(saved, TRAY_SLOTS, ownId), [saved, ownId]);
  const booted = useRef(false);
  useEffect(() => {
    booted.current = true;
  }, []);
  /** 방금 빠진 제품: 사라지는 동안만 남겨 둡니다 */
  const [gone, setGone] = useState<{ item: SavedItem; at: THREE.Vector3 }[]>([]);
  const before = useRef(tray);
  useLayoutEffect(() => {
    const removed = before.current.map((item, i) => ({ item, at: slots.tray[i] })).filter((x) => !tray.some((s) => s.productId === x.item.productId));
    before.current = tray;
    setGone((prev) => {
      const next = [...prev.filter((x) => !removed.some((r) => r.item.productId === x.item.productId)), ...removed].filter((x) => !tray.some((s) => s.productId === x.item.productId));
      return next.length || prev.length ? next : prev;
    });
  }, [tray, slots]);
  const onGone = useCallback((id: string) => setGone((prev) => prev.filter((x) => x.item.productId !== id)), []);
  const { onPin } = overlay;
  useEffect(() => {
    const i = tray.findIndex((s) => s.productId === ownId);
    if (i < 0) return;
    const slot = slots.tray[i];
    const to = reduced ? slot : stepOut(slot);
    const pos = new THREE.Vector3(to.x, slot.y + 0.19, to.z);
    const t = setTimeout(() => onPin({ label: tray[i].name, pos }), reduced ? 0 : 700);
    return () => {
      clearTimeout(t);
      onPin(null);
    };
  }, [tray, ownId, slots, onPin, reduced]);
  const trayAt = focus?.trayId ? tray.findIndex((s) => s.productId === focus.trayId) : -1;
  const at = !focus ? null : trayAt >= 0 ? slots.tray[trayAt] : slots.shelf[focus.category];

  useEffect(() => {
    onReady?.();
  }, [onReady]);
  useFrame((_, dt) => {
    if (!halo) return;
    const target = lit ? (dark ? 2.2 : 2.8) : 0.15;
    halo.emissiveIntensity += (target - halo.emissiveIntensity) * ease(reduced, dt, 4);
  });

  return (
    <>
      <primitive object={scene} />
      <ShelfTrim glow={soft.glow} dark={dark} />
      <MirrorBulbs lit={lit} start={intro || !lit ? 0.35 : 1} pulse={answer && answer.verdict !== 'unsure' ? answer.key : null} dark={dark} reduced={reduced} glow={soft.glow} />
      <TrayTrim slots={slots.tray} filled={tray.length} />
      <CameraRig at={at} home={view.home} target={view.target} reduced={reduced} />
      {CATS.map((c) => (
        <ShelfProduct
          key={c}
          category={c}
          position={slots.shelf[c]}
          item={filledBy.get(c)}
          active={current === c}
          focused={trayAt < 0 && focus?.category === c}
          shadow={soft.shadow}
          reduced={reduced}
          make={make}
          onPick={onPick}
          onHover={overlay.onHover}
          intro={intro}
        />
      ))}
      {tray.map((s, i) => (
        <TrayProduct
          key={s.productId}
          shadow={soft.shadow}
          item={s}
          position={slots.tray[i]}
          reduced={reduced}
          make={make}
          onOpen={onOpenSaved}
          onHover={overlay.onHover}
          enter={booted.current ? 0 : intro ? 0.45 + i * 0.06 : null}
          match={s.productId === ownId || !!glow?.includes(s.productId)}
        />
      ))}
      {gone.map((x) => (
        <TrayProduct key={`gone-${x.item.productId}`} shadow={soft.shadow} item={x.item} position={x.at} reduced={reduced} make={make} onOpen={onOpenSaved} onHover={overlay.onHover} enter={null} leaving onGone={onGone} />
      ))}
      <Tracker mirror={slots.mirror} overlay={overlay} hidden={!!focus} />
    </>
  );
}

function Lights({ mobile, dark }: { mobile: boolean; dark: boolean }) {
  return (
    <>
      <ambientLight intensity={dark ? 0.2 : 0.3} color="#fff1ea" />
      {/* 왼쪽에서 드는 옅은 빛: 병의 옆면에 윤곽을 만듭니다 */}
      <directionalLight position={[-2.2, 1.8, 1.6]} intensity={dark ? 0.25 : 0.4} color="#ffe3d6" />
      <directionalLight
        position={[1.4, 2.6, 2.2]}
        intensity={dark ? 1 : 1.75}
        color="#fff6ee"
        castShadow={!mobile}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-1}
        shadow-camera-right={1}
        shadow-camera-top={2.2}
        shadow-camera-bottom={0.4}
        shadow-camera-near={0.5}
        shadow-camera-far={6}
      />
    </>
  );
}

export default function Vanity3D(props: Vanity3DProps) {
  const { mobile, reduced, dark, mirrorContent, focus } = props;
  const target: [number, number, number] = [0.02, 1.4, 0];
  const view = useMemo(
    () => ({ home: mobile ? new THREE.Vector3(0.08, 1.43, 2.5) : new THREE.Vector3(0.22, 1.47, 2.5), target: new THREE.Vector3(0.02, 1.4, 0) }),
    [mobile],
  );
  const mirrorEl = useRef<HTMLDivElement>(null);
  const tipEl = useRef<HTMLSpanElement>(null);
  const tip = useRef<Tip>(null);
  const pinned = useRef<Tip>(null);
  const [tipText, setTipText] = useState('');
  const overlay = useMemo<Overlay>(
    () => ({
      mirrorEl,
      tipEl,
      tip,
      onHover: (t) => {
        const shown = t ?? pinned.current;
        tip.current = shown;
        if (shown) setTipText(shown.label);
      },
      onPin: (t) => {
        pinned.current = t;
        tip.current = t;
        if (t) setTipText(t.label);
      },
    }),
    [],
  );
  /** 화면 밖에 있으면 그리기를 멈춥니다 */
  const watch = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const box = watch.current?.parentElement;
    if (!box) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '80px' });
    io.observe(box);
    return () => io.disconnect();
  }, []);
  return (
    <>
    <span ref={watch} hidden />
    <Canvas
      frameloop={seen ? 'always' : 'never'}
      className="stage-canvas"
      aria-hidden
      shadows={!mobile}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      camera={{ position: mobile ? [0.08, 1.43, 2.5] : [0.22, 1.47, 2.5], fov: 34, near: 0.1, far: 20 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'default' }}
      onPointerMissed={() => focus && props.onBlur?.()}
      onCreated={({ camera, gl }) => {
        // 제품 사진의 색이 바래지 않는 톤 매핑
        gl.toneMapping = THREE.NeutralToneMapping;
        camera.lookAt(...target);
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          props.onLost?.();
        });
      }}
    >
      <Lights mobile={mobile} dark={dark} />
      <Suspense fallback={null}>
        <Scene {...props} overlay={overlay} view={view} />
      </Suspense>
      <OrbitControls
        makeDefault
        enablePan={false}
        // 휠은 페이지 스크롤에 씁니다. 가까이 보기는 제품을 눌러서 합니다.
        enableZoom={false}
        enableRotate={!mobile}
        minAzimuthAngle={-0.5}
        maxAzimuthAngle={0.5}
        maxPolarAngle={1.75}
        enableDamping={!reduced}
        rotateSpeed={0.5}
        autoRotate={false}
      />
    </Canvas>
      {mirrorContent && (
        <div ref={mirrorEl} className="stage-anchor" style={{ visibility: 'hidden' }}>
          {mirrorContent}
        </div>
      )}
      <span ref={tipEl} className="stage-anchor stage-tip" aria-hidden style={{ opacity: 0 }}>
        {tipText}
      </span>
    </>
  );
}

useGLTF.preload(VANITY_URL);
useGLTF.preload(PRODUCTS_URL);
