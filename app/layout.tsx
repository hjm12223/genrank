import type { Metadata, Viewport } from 'next';
import { SITE } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: '한 겹 | 화장품 사기 전 겹침 확인',
  applicationName: '한 겹',
  description:
    '살 화장품과 가진 화장품을 고르면, GenRank의 AI 답변 데이터에서 같은 질문의 답인지 찾아 겹치는지, 사도 되는지 답해 드려요.',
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
