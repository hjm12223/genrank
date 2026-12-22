'use client';
/**
 * 랜딩의 3D 제품을 그리는 부분 (Spin3D가 필요할 때만 불러옵니다).
 * 화면 전체를 덮는 캔버스 하나에, 제품 자리마다 drei View로 작은 장면을 그립니다.
 * 제품은 천천히 좌우로 흔들리고, 마우스가 있는 쪽으로 조금 돌아봅니다.
 * 사진을 앞에서 입힌 모델이라 한 바퀴 돌리지 않고 ±30° 안에서만 움직입니다.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrthographicCamera, View, useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Category } from '@/lib/types';

const URL = '/models/products.glb';
const PHASE: Record<Category, number> = { cleansing: 0, toner: 1.1, serum: 2.3, cream: 3.1, sun: 4.2, base: 5.0, eye: 0.6, lip: 1.7 };

// 마우스 위치 (캔버스는 클릭을 받지 않으므로 창에서 직접 읽습니다)
const pointer = { x: -1, y: -1, active: false };
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = e.pointerType === 'mouse';
    },
    { passive: true },
  );
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
function photoMaterial(src: THREE.MeshStandardMaterial) {
  let m = mats.get(src.name);
  if (!m) {
    m = src.clone();
    m.emissive = new THREE.Color('#ffffff');
    m.emissiveMap = m.map;
    m.emissiveIntensity = 0.42;
    m.roughness = 0.42;
    m.metalness = 0;
    mats.set(src.name, m);
  }
  return m;
}

type ModelProps = { category: Category; fill: number; bottom: number; roll: number; onShown: () => void; host: React.RefObject<HTMLElement | null> };

function Model({ category, fill, bottom, roll, onShown, host }: ModelProps) {
  const { scene } = useGLTF(URL);
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const spin = useRef<THREE.Group>(null);
  const { obj, height, width } = useMemo(() => {
    const src = scene.getObjectByName(`product_${category}`);
    const o = src ? src.clone(true) : new THREE.Group();
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh) mesh.material = photoMaterial(mesh.material as THREE.MeshStandardMaterial);
    });
    const box = new THREE.Box3().setFromObject(o);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    o.position.set(-center.x, -box.min.y, -center.z);
    return { obj: o, height: size.y, width: Math.max(size.x, size.z) };
  }, [scene, category]);

  useEffect(() => {
    onShown();
  }, [onShown]);

  // 캔버스는 페이지 위에 따로 있어서, 자리가 아직 떠오르는 중(투명)이면 3D도 숨깁니다
  const seen = useRef({ n: 0, alpha: 0 });
  const yaw = useRef(0);
  const pitch = useRef(0);
  useFrame((state, dt) => {
    const el = host.current;
    const g = spin.current;
    if (!el || !g) return;
    const r = el.getBoundingClientRect();
    if (r.height < 2) return;
    if (seen.current.n++ % 6 === 0) {
      let a = 1;
      for (let e: HTMLElement | null = el, i = 0; e && i < 6; e = e.parentElement, i++) a *= Number(getComputedStyle(e).opacity);
      seen.current.alpha = a;
    }
    g.visible = seen.current.alpha > 0.6;
    // 1 단위 = 자리 높이. 사진과 같은 크기, 같은 바닥선에 놓습니다.
    if (camera.zoom !== r.height) {
      camera.zoom = r.height;
      camera.updateProjectionMatrix();
    }
    const aspect = r.width / r.height;
    const s = Math.min(fill / height, (fill * aspect) / width);
    g.scale.setScalar(s);
    g.position.y = 0.5 - bottom;

    const t = state.clock.elapsedTime;
    let look = 0;
    let tilt = 0;
    if (pointer.active) {
      look = THREE.MathUtils.clamp((pointer.x - (r.left + r.width / 2)) / (window.innerWidth * 0.5), -1, 1);
      tilt = THREE.MathUtils.clamp((pointer.y - (r.top + r.height / 2)) / (window.innerHeight * 0.6), -1, 1);
    }
    const targetYaw = Math.sin(t * 0.55 + PHASE[category]) * 0.32 + look * 0.38;
    const targetPitch = tilt * 0.12;
    const k = 1 - Math.exp(-dt * 4);
    yaw.current += (targetYaw - yaw.current) * k;
    pitch.current += (targetPitch - pitch.current) * k;
    g.rotation.set(pitch.current, yaw.current, 0);
  });

  return (
    <>
      <OrthographicCamera makeDefault position={[0, 0.55, 6]} near={0.1} far={20} onUpdate={(c) => c.lookAt(0, 0, 0)} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[1.5, 2.5, 4]} intensity={1.3} />
      <directionalLight position={[-2.5, 1, 2]} intensity={0.45} />
      <group rotation={[0, 0, THREE.MathUtils.degToRad(-roll)]}>
        <group ref={spin}>
          <primitive object={obj} />
        </group>
      </group>
    </>
  );
}

export function SpinView(props: Omit<ModelProps, 'host'>) {
  const host = useRef<HTMLElement>(null);
  return (
    <View ref={host as React.Ref<HTMLElement>} className="spin-view" aria-hidden>
      <Suspense fallback={null}>
        <Model {...props} host={host} />
      </Suspense>
    </View>
  );
}

export function SpinCanvas() {
  return (
    <Canvas
      className="spin-canvas"
      aria-hidden
      eventSource={typeof document !== 'undefined' ? document.body : undefined}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, powerPreference: 'default' }}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 15 }}
    >
      <View.Port />
    </Canvas>
  );
}

useGLTF.preload(URL);
