import { isCustom } from './check';
import type { Catalog, Concern, First, Profile, SavedItem, Skin } from './types';

/** 공유 링크: 서버 없이 URL의 # 뒤에 내 정보와 담은 제품을 담습니다. */
type Payload = { v: 1; p?: string; s: [string, 0 | 1][] };

const toB64 = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));

export function encodeShare(profile: Profile | null, saved: SavedItem[]): string {
  const payload: Payload = {
    v: 1,
    p: profile ? `${profile.skin}.${profile.concern}.${profile.first}` : undefined,
    s: saved.filter((x) => !isCustom(x.productId)).map((x) => [x.productId, x.status === 'own' ? 1 : 0]),
  };
  return toB64(JSON.stringify(payload));
}

const SKINS: Skin[] = ['dry', 'oily', 'sens'];
const CONCERNS: Concern[] = ['water', 'pore', 'spot', 'firm', 'calm'];
const FIRSTS: First[] = ['fit', 'value'];

export type Shared = { profile: Profile | null; items: SavedItem[]; missing: number };

/** 링크를 풀어 이번 주 데이터에 있는 제품만 돌려줍니다. 잘못된 링크는 null. */
export function decodeShare(code: string, catalog: Catalog): Shared | null {
  try {
    const raw = JSON.parse(fromB64(code)) as Payload;
    if (raw?.v !== 1 || !Array.isArray(raw.s)) return null;
    let profile: Profile | null = null;
    if (typeof raw.p === 'string') {
      const [skin, concern, first] = raw.p.split('.');
      if (SKINS.includes(skin as Skin) && CONCERNS.includes(concern as Concern) && FIRSTS.includes(first as First))
        profile = { skin: skin as Skin, concern: concern as Concern, first: first as First };
    }
    const items: SavedItem[] = [];
    let missing = Math.max(0, raw.s.length - 60);
    for (const entry of raw.s.slice(0, 60)) {
      const [id, own] = Array.isArray(entry) ? entry : [];
      const p = typeof id === 'string' && Object.hasOwn(catalog.products, id) ? catalog.products[id] : undefined;
      if (!p || typeof id !== 'string') {
        missing++;
        continue;
      }
      if (items.some((x) => x.productId === id)) continue;
      items.push({ productId: id, name: p.name, category: p.category, status: own === 1 ? 'own' : 'want', savedAt: new Date(0).toISOString() });
    }
    return { profile, items, missing };
  } catch {
    return null;
  }
}
