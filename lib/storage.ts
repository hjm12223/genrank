'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isCategory } from './config';
import { parseYmd, isMonths } from './usage';
import type { CheckLog, Help, Later, Profile, SavedItem } from './types';

/* 저장된 값이 깨졌거나 예전 형식이어도 화면이 멈추지 않게, 잘못된 항목만 버립니다. */
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string' && x.length > 0;
const isItem = (x: unknown): x is Obj => isObj(x) && isStr(x.productId) && isStr(x.name) && isStr(x.category) && isCategory(x.category);

const HELPS: Help[] = ['water', 'barrier', 'calm', 'spot', 'oil', 'uv'];
export function parseProfile(x: unknown): Profile | null {
  return isObj(x) &&
    ['dry', 'oily', 'sens'].includes(x.skin as string) &&
    ['water', 'pore', 'spot', 'firm', 'calm'].includes(x.concern as string) &&
    ['fit', 'value'].includes(x.first as string)
    ? {
        skin: x.skin as Profile['skin'],
        concern: x.concern as Profile['concern'],
        first: x.first as Profile['first'],
        ...(Array.isArray(x.wants) ? { wants: HELPS.filter((h) => (x.wants as unknown[]).includes(h)) } : {}),
        ...(x.noScent === true ? { noScent: true } : {}),
      }
    : null;
}
export function parseSaved(x: unknown): SavedItem[] {
  if (!Array.isArray(x)) return [];
  const seen = new Set<string>();
  return x.filter(isItem).flatMap((s) => {
    const id = s.productId as string;
    if (seen.has(id)) return [];
    seen.add(id);
    return [
      {
        productId: id,
        name: s.name as string,
        category: s.category as SavedItem['category'],
        status: s.status === 'own' ? ('own' as const) : ('want' as const),
        savedAt: isStr(s.savedAt) ? s.savedAt : '',
        ...(parseYmd(s.openedAt) ? { openedAt: s.openedAt as string } : {}),
        ...(isMonths(s.months) ? { months: s.months } : {}),
      },
    ];
  });
}
export function parseChecks(x: unknown): CheckLog[] {
  if (!Array.isArray(x)) return [];
  return x
    .filter((l): l is Obj => isItem(l) && (l.verdict === 'use' || l.verdict === 'buy' || l.verdict === 'unsure') && isStr(l.week))
    .map((l) => ({ productId: l.productId, name: l.name, category: l.category, verdict: l.verdict, week: l.week }) as CheckLog);
}

export function parseLater(x: unknown): Later[] {
  if (!Array.isArray(x)) return [];
  return parseChecks(x.filter((l) => isObj(l) && parseYmd(l.due))).map((l) => ({ ...l, due: x.find((y) => isObj(y) && y.productId === l.productId && parseYmd(y.due)).due as string }));
}

function useStored<T>(key: string, initial: T, parse: (x: unknown) => T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const latest = useRef<T>(initial);
  /** 저장이 막힌 브라우저에서는 이 화면의 값만 씁니다. */
  const blocked = useRef(false);

  const read = useCallback((): T => {
    if (blocked.current) return latest.current;
    try {
      const raw = localStorage.getItem(key);
      return raw ? parse(JSON.parse(raw)) : initial;
    } catch {
      return latest.current;
    }
    // initial과 parse는 아래 훅에서 늘 같은 값입니다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const sync = () => {
      latest.current = read();
      setValue(latest.current);
    };
    sync();
    setReady(true);
    // 다른 탭에서 바꾼 내용을 바로 따라갑니다
    const onStorage = (e: StorageEvent) => (e.key === key || e.key === null) && sync();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, read]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      // 화면의 옛 값이 아니라 저장소의 지금 값에서 고칩니다 (다른 탭에서 담은 것을 덮어쓰지 않게)
      const v = typeof next === 'function' ? (next as (p: T) => T)(read()) : next;
      latest.current = v;
      try {
        localStorage.setItem(key, JSON.stringify(v));
        // storage 사건은 다른 탭에만 오므로, 같은 화면의 다른 부분에는 직접 알립니다
        queueMicrotask(() => window.dispatchEvent(new StorageEvent('storage', { key })));
      } catch {
        blocked.current = true;
      }
      setValue(v);
    },
    [key, read],
  );
  return [value, set, ready] as const;
}

const NO_SAVED: SavedItem[] = [];
const NO_CHECKS: CheckLog[] = [];
const NO_LATER: Later[] = [];
export const useProfile = () => useStored<Profile | null>('vanity.profile.v1', null, parseProfile);
export const useSaved = () => useStored<SavedItem[]>('vanity.saved.v1', NO_SAVED, parseSaved);
export const useChecks = () => useStored<CheckLog[]>('vanity.checks.v1', NO_CHECKS, parseChecks);
export const useLater = () => useStored<Later[]>('vanity.later.v1', NO_LATER, parseLater);
