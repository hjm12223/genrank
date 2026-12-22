import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '내 화장대 | AI가 꼽은 화장품을 내 피부에 맞춰',
  description:
    '피부 타입과 고민을 고르면 GenRank의 AI 답변 데이터로 클렌징부터 립까지 맞춤, 핫한, 새로 뜬, 가성비 제품을 골라 드려요.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f2eff3' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preload" href="/fonts/GmarketSansMedium.woff" as="font" type="font/woff" crossOrigin="" />
        <link rel="preload" href="/fonts/GmarketSansBold.woff" as="font" type="font/woff" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
