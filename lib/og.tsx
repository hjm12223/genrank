/** 페이지마다 다른 공유 그림(og:image)을 만듭니다. opengraph-image.tsx 파일들이 함께 씁니다. */
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { markDataUri, NAME } from './mark';

export const OG_SIZE = { width: 1200, height: 630 };

export async function ogImage({ eyebrow, title, sub, week }: { eyebrow: string; title: string; sub: string; week: string }) {
  const [bold, medium] = await Promise.all([
    readFile(join(process.cwd(), 'public/fonts/GmarketSansBold.woff')),
    readFile(join(process.cwd(), 'public/fonts/GmarketSansMedium.woff')),
  ]);
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(160deg, #f6eef2 0%, #ecdfe7 100%)',
          color: '#1f1b24',
          fontFamily: 'Gmarket',
          wordBreak: 'keep-all',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 30, color: '#b83a57' }}>
          <img src={markDataUri('#b3324f')} width={64} height={64} alt="" />
          {eyebrow}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ fontSize: title.length > 26 ? 56 : 72, fontWeight: 700, lineHeight: 1.2 }}>{title}</div>
          <div style={{ fontSize: 30, fontWeight: 400, color: '#625b69', lineHeight: 1.4 }}>{sub}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24, color: '#625b69' }}>
          <span style={{ fontSize: 34, fontWeight: 700, color: '#1f1b24' }}>{NAME}</span>
          <span>{week}, 출처 GenRank.com</span>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Gmarket', data: bold, weight: 700, style: 'normal' },
        { name: 'Gmarket', data: medium, weight: 400, style: 'normal' },
      ],
    },
  );
}
