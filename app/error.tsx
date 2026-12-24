'use client';
/** 화면을 그리다 오류가 났을 때. 저장한 화장대는 브라우저에 그대로 있다고 알리고, 다시 시도하게 합니다. */
import { useEffect } from 'react';
import { Logo } from '@/components/Logo';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="app qpage" data-ready>
      <header className="top">
        <a className="brand" href="/">
          <Logo />
        </a>
      </header>
      <main className="qmain">
        <h1>화면을 불러오지 못했어요</h1>
        <p className="lead" role="alert">잠깐 생긴 문제일 수 있어요. 다시 시도해 주세요. 저장해 둔 화장대는 이 브라우저에 그대로 있어요.</p>
        <p>
          <button className="btn primary" onClick={() => retry()}>
            다시 시도하기
          </button>{' '}
          <a className="btn" href="/">
            처음 화면으로
          </a>
        </p>
      </main>
    </div>
  );
}
