'use client';
/**
 * 답변 원문(public/quotes)을 받아 오고, 늦거나 실패하면 화면에서 알립니다.
 * 불러오는 중 → 4초 넘으면 '늦어지고 있어요' → 10초 넘거나 오류면 '불러오지 못했어요'와 다시 불러오기 버튼.
 */
import { useCallback, useEffect, useState } from 'react';
import type { QuoteFile } from '@/lib/types';

const SLOW_MS = 4_000;
const TIMEOUT_MS = 10_000;

export type QuoteState =
  | { status: 'loading' | 'slow' | 'offline' | 'error' | 'outdated'; file: null; retry: () => void }
  | { status: 'ready'; file: QuoteFile; retry: () => void };

/** slug가 없으면 null. week는 화면이 쓰는 측정 주이고, 원문이 다른 주의 것이면 쓰지 않습니다. */
export function useQuotes(slug: string | undefined, week: string): QuoteState | null {
  const [tries, setTries] = useState(0);
  const retry = useCallback(() => setTries((n) => n + 1), []);
  const key = `${slug}#${tries}`;
  const [state, setState] = useState<{ key: string; status: QuoteState['status']; file: QuoteFile | null } | null>(null);

  useEffect(() => {
    if (!slug) return;
    let live = true;
    const show = (status: QuoteState['status'], file: QuoteFile | null = null) => live && setState({ key, status, file });
    const slow = setTimeout(() => show('slow'), SLOW_MS);
    fetch(`/quotes/${slug}.json`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      .then(async (res) => {
        if (!res.ok) throw new Error(`답변 원문 ${res.status}`);
        const file = (await res.json()) as QuoteFile;
        if (file.week === week) show('ready', file);
        else show('outdated');
      })
      .catch(() => show(navigator.onLine ? 'error' : 'offline'))
      .finally(() => clearTimeout(slow));
    return () => {
      live = false;
      clearTimeout(slow);
    };
  }, [slug, week, key]);

  if (!slug) return null;
  if (state?.key !== key) return { status: 'loading', file: null, retry };
  return { status: state.status, file: state.file, retry } as QuoteState;
}

const MESSAGE = {
  loading: '답변 원문을 불러오는 중이에요.',
  slow: '연결이 느려 답변 원문이 늦어지고 있어요. 위의 답과 숫자는 그대로 봐도 돼요.',
  offline: '인터넷이 끊겨 답변 원문을 불러오지 못했어요. 위의 답과 숫자는 그대로 맞아요.',
  error: '답변 원문을 불러오지 못했어요. 위의 답과 숫자는 그대로 맞아요.',
  outdated: '새 주 데이터가 나왔어요. 새로고침하면 답변 원문을 볼 수 있어요.',
} as const;

/** 원문이 준비되지 않았을 때 보여 주는 안내 */
export function QuoteStatus({ state }: { state: QuoteState }) {
  if (state.status === 'ready') return null;
  return (
    <p className="quote-none quote-status" role="status">
      {MESSAGE[state.status]}
      {(state.status === 'error' || state.status === 'offline') && <button onClick={state.retry}>다시 불러오기</button>}
      {state.status === 'outdated' && <button onClick={() => location.reload()}>새로고침</button>}
    </p>
  );
}
