'use client';

/**
 * Blender로 만든 화장대(public/models/vanity.glb)와 제품(products.glb)을 띄우는 3D 장면.
 * 모델은 scripts/blender/build_vanity.py로 다시 만들 수 있습니다.
 *
 * 화면 낭독기와 키보드 사용자는 캔버스 밖의 HTML 버튼으로 같은 동작을 합니다. 캔버스는 aria-hidden입니다.
 */

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { categoryLabel } from '@/lib/config';
import type { Category, SavedItem } from '@/lib/types';
import { productTone } from './art/ProductArt';

const VANITY_URL = '/models/vanity.glb';
const PRODUCTS_URL = '/models/products.glb';
const TRAY_SLOTS = 6;
const CATS: Category[] = ['cleansing', 'toner', 'serum', 'cream', 'sun', 'base', 'eye', 'lip'];
const ACCENT = '#b83a57';

export type Vanity3DProps = {
  saved: SavedItem[];
  current: Category | null;
  lit: boolean;
  mobile: boolean;
  dark: boolean;
  reduced: boolean;
  onPick: (c: Category) => void;
  onOpenSaved: () => void;
  /** 거울 속에 띄울 HTML (데스크톱만) */
  mirrorContent?: React.ReactNode;
  /** 모델을 다 불러와 첫 장면을 그렸을 때 */
  onReady?: () => void;
  /** WebGL 컨텍스트를 잃었을 때 (그래픽 메모리 부족 등) */
  onLost?: () => void;
  /** 휠로 확대, 축소 (랜딩처럼 페이지를 스크롤해야 하는 곳에서는 끔) */
  zoom?: boolean;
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
  light: { wall: '#f1eaee', niche: '#ece2e8', flute: '#e2bdc7', marble: '#faf8f9', tray: '#ead6de' },
  dark: { wall: '#2a2430', niche: '#332a37', flute: '#5a3a45', marble: '#d9d2d7', tray: '#6b4a57' },
};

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
      if (name === 'mat_glass_shelf') {
        mesh.material = new THREE.MeshPhysicalMaterial({
          name,
          color: '#f3f6f9',
          roughness: 0.06,
          metalness: 0.1,
          transparent: true,
          opacity: 0.5,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
        });
        mesh.castShadow = false;
      } else if (name === 'mat_mirror') {
        mesh.material = new THREE.MeshStandardMaterial({ name, color: '#d6dee7', metalness: 1, roughness: 0.07 });
      } else if (name === 'mat_mirror_light') {
        const mat = new THREE.MeshStandardMaterial({ name, color: '#fff1e2', emissive: new THREE.Color('#ffd2a8'), emissiveIntensity: 0.2 });
        mesh.material = mat;
        halo = mat;
        mesh.castShadow = false;
      } else if (name === 'mat_wall' || name === 'mat_niche' || name === 'mat_flute' || name === 'mat_marble' || name === 'mat_tray') {
        recolor[name] = m;
      }
    });
    return { halo: halo as THREE.MeshStandardMaterial | null, recolor };
  }, [scene, mobile]);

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

const ghostMaterial = (dark: boolean) =>
  new THREE.MeshPhysicalMaterial({
    color: dark ? '#cfc6d6' : '#ffffff',
    roughness: 0.2,
    metalness: 0,
    transparent: true,
    opacity: dark ? 0.32 : 0.42,
    clearcoat: 1,
    depthWrite: false,
  });

function useProductFactory(mobile: boolean, dark: boolean) {
  const { scene } = useGLTF(PRODUCTS_URL);
  const ghost = useMemo(() => ghostMaterial(dark), [dark]);
  const bodies = useRef(new Map<string, THREE.MeshStandardMaterial>());

  return useMemo(
    () =>
      (category: Category, tone: string | null) => {
        const src = scene.getObjectByName(`product_${category}`);
        if (!src) return new THREE.Group();
        const obj = src.clone(true);
        obj.position.set(0, 0, 0);
        obj.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = false;
          if (!tone) {
            mesh.material = ghost;
            return;
          }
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
            m.emissiveIntensity = dark ? 0.18 : 0.32;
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
    [scene, ghost, mobile, dark],
  );
}

function ShelfProduct({
  category,
  position,
  item,
  active,
  reduced,
  make,
  onPick,
  onHover,
}: {
  onHover: HoverFn;
  category: Category;
  position: THREE.Vector3;
  item: SavedItem | undefined;
  active: boolean;
  reduced: boolean;
  make: (c: Category, tone: string | null) => THREE.Object3D;
  onPick: (c: Category) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const tone = item ? productTone(category, item.productId) : null;
  const obj = useMemo(() => make(category, tone), [make, category, tone]);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = ease(reduced, dt);
    const lift = active ? 0.022 : hover ? 0.012 : 0;
    g.position.y += (lift - g.position.y) * k;
    if (active && !reduced) g.rotation.y += dt * 0.8;
    else {
      const home = Math.round(g.rotation.y / (Math.PI * 2)) * Math.PI * 2;
      g.rotation.y += (home - g.rotation.y) * k;
    }
    const s = hover || active ? 1.08 : 1;
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k);
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      m.opacity += ((active ? 0.85 : hover ? 0.35 : 0) - m.opacity) * k;
    }
  });

  useEffect(() => {
    if (!hover) return;
    document.body.style.cursor = 'pointer';
    onHover({ label: `${categoryLabel(category)} 추천 보기`, pos: position.clone().add(new THREE.Vector3(0, 0.15, 0)) });
    return () => {
      document.body.style.cursor = '';
      onHover(null);
    };
  }, [hover, onHover, category, position]);

  return (
    <group position={position}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.001}>
        <ringGeometry args={[0.03, 0.036, 48]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* 누르기 쉽게 제품보다 큰 보이지 않는 상자 */}
      <mesh
        position-y={0.06}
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
        <boxGeometry args={[0.15, 0.14, 0.14]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      <group ref={ref}>
        <primitive object={obj} />
      </group>
    </group>
  );
}

function TrayProduct({
  item,
  position,
  reduced,
  make,
  onOpen,
  onHover,
}: {
  onHover: HoverFn;
  item: SavedItem;
  position: THREE.Vector3;
  reduced: boolean;
  make: (c: Category, tone: string | null) => THREE.Object3D;
  onOpen: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const tone = productTone(item.category, item.productId);
  const obj = useMemo(() => make(item.category, tone), [make, item.category, tone]);
  const [hover, setHover] = useState(false);
  const spin = useMemo(() => ((item.productId.length * 37) % 50) / 100 - 0.25, [item.productId]);

  useEffect(() => {
    // 처음 놓일 때 위에서 떨어집니다.
    if (ref.current && !reduced) ref.current.position.y = 0.32;
  }, [reduced]);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = ease(reduced, dt, 8);
    const y = hover ? 0.012 : 0;
    g.position.y += (y - g.position.y) * k;
    g.position.x += (position.x - g.position.x) * k;
    g.position.z += (position.z - g.position.z) * k;
  });

  useEffect(() => {
    if (!hover) return;
    document.body.style.cursor = 'pointer';
    onHover({ label: item.name, pos: position.clone().add(new THREE.Vector3(0, 0.15, 0)) });
    return () => {
      document.body.style.cursor = '';
      onHover(null);
    };
  }, [hover, onHover, item.name, position]);

  return (
    <group position-y={position.y}>
      <group ref={ref} position={[position.x, 0, position.z]} rotation-y={spin}>
        <primitive object={obj} />
        <mesh
          position-y={0.06}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(true);
          }}
          onPointerOut={() => setHover(false)}
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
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
};

/** 3D 좌표를 화면 좌표로 바꿔 HTML 오버레이(거울 카드, 이름표)를 따라 붙입니다. React 상태를 쓰지 않습니다. */
function Tracker({ mirror, overlay }: { mirror: THREE.Vector3; overlay: Overlay }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const place = (el: HTMLElement | null, p: THREE.Vector3) => {
      if (!el) return;
      v.copy(p).project(camera);
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, -50%)`;
    };
    place(overlay.mirrorEl.current, mirror);
    if (overlay.mirrorEl.current) overlay.mirrorEl.current.style.visibility = 'visible';
    const tip = overlay.tip.current;
    if (overlay.tipEl.current) {
      overlay.tipEl.current.style.opacity = tip ? '1' : '0';
      if (tip) place(overlay.tipEl.current, tip.pos);
    }
  });
  return null;
}

function Scene({ saved, current, lit, mobile, dark, reduced, onPick, onOpenSaved, onReady, overlay }: Vanity3DProps & { overlay: Overlay }) {
  useEnvironment(dark ? 0.55 : 0.9);
  const { scene, halo, slots } = useVanity(dark, mobile);
  const make = useProductFactory(mobile, dark);
  const filledBy = useMemo(() => {
    const m = new Map<Category, SavedItem>();
    for (const s of saved) if (!m.has(s.category)) m.set(s.category, s);
    return m;
  }, [saved]);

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
      {CATS.map((c) => (
        <ShelfProduct
          key={c}
          category={c}
          position={slots.shelf[c]}
          item={filledBy.get(c)}
          active={current === c}
          reduced={reduced}
          make={make}
          onPick={onPick}
          onHover={overlay.onHover}
        />
      ))}
      {saved.slice(0, TRAY_SLOTS).map((s, i) => (
        <TrayProduct key={s.productId} item={s} position={slots.tray[i]} reduced={reduced} make={make} onOpen={onOpenSaved} onHover={overlay.onHover} />
      ))}
      <Tracker mirror={slots.mirror} overlay={overlay} />
    </>
  );
}

function Lights({ mobile, dark }: { mobile: boolean; dark: boolean }) {
  return (
    <>
      <ambientLight intensity={dark ? 0.25 : 0.35} />
      <directionalLight
        position={[1.4, 2.6, 2.2]}
        intensity={dark ? 1.1 : 1.6}
        castShadow={!mobile}
        shadow-mapSize={[1024, 1024]}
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
  const { mobile, reduced, dark, mirrorContent } = props;
  const target: [number, number, number] = [0.04, 1.32, 0];
  const mirrorEl = useRef<HTMLDivElement>(null);
  const tipEl = useRef<HTMLSpanElement>(null);
  const tip = useRef<Tip>(null);
  const [tipText, setTipText] = useState('');
  const overlay = useMemo<Overlay>(
    () => ({
      mirrorEl,
      tipEl,
      tip,
      onHover: (t) => {
        tip.current = t;
        if (t) setTipText(t.label);
      },
    }),
    [],
  );
  return (
    <>
    <Canvas
      className="stage-canvas"
      aria-hidden
      shadows={!mobile}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      camera={{ position: mobile ? [0.1, 1.34, 2.5] : [0.28, 1.4, 2.4], fov: 34, near: 0.1, far: 20 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'default' }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(...target);
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          props.onLost?.();
        });
      }}
    >
      <Lights mobile={mobile} dark={dark} />
      <Suspense fallback={null}>
        <Scene {...props} overlay={overlay} />
      </Suspense>
      <OrbitControls
        target={target}
        enablePan={false}
        enableZoom={!mobile && props.zoom !== false}
        minDistance={1.9}
        maxDistance={3.1}
        enableRotate={!mobile}
        minAzimuthAngle={-0.5}
        maxAzimuthAngle={0.5}
        minPolarAngle={1.25}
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
