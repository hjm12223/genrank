import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '화장품 사기 전에, 내 화장대부터 확인 | 내 화장대',
  description:
    '살 화장품과 가진 화장품을 고르면, GenRank의 AI 답변 데이터에서 같은 질문의 답인지 찾아 ‘있는 것부터 쓰기’나 ‘사도 돼요’로 답해 드려요.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#121212' },
  ] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
