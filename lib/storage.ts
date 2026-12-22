'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Profile, SavedItem } from './types';

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {}
    setReady(true);
  }, [key]);
  const set = useCallback(
    (next: T | ((prev: T) => T)) =>
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        try {
          localStorage.setItem(key, JSON.stringify(v));
        } catch {}
        return v;
      }),
    [key],
  );
  return [value, set, ready] as const;
}

export const useProfile = () => useStored<Profile | null>('vanity.profile.v1', null);
export const useSaved = () => useStored<SavedItem[]>('vanity.saved.v1', []);
