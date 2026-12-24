import { Logo } from '@/components/Logo';
import type { Metadata } from 'next';
import { CATEGORIES } from '@/lib/config';

export const metadata: Metadata = { title: '없는 페이지예요 | 한 겹' };

export default function NotFound() {
  return (
    <div className="app qpage" data-ready>
      <header className="top">
        <a className="brand" href="/">
          <Logo />
        </a>
      </header>
      <main className="qmain">
        <h1>없는 페이지예요</h1>
        <p className="lead">주소가 바뀌었거나 잘못 적힌 것 같아요. 살 화장품이 있다면 여기서 바로 확인해 보세요.</p>
        <p>
          <a className="btn primary" href="/vanity">
            사기 전에 확인하기
          </a>
        </p>
        <p className="finding-links">
          종류별로 보기:{' '}
          {CATEGORIES.map((c, i) => (
            <span key={c.id}>
              {i > 0 && ', '}
              <a href={`/c/${c.id}`}>{c.label}</a>
            </span>
          ))}
        </p>
      </main>
    </div>
  );
}
