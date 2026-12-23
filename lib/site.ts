/** 배포 주소. 직접 정한 값이 먼저이고, 없으면 Vercel이 넣어 주는 대표 주소를 씁니다. */
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:3000')).replace(/\/+$/, '');

/** 구조화 데이터를 script에 안전하게 넣습니다 */
export const jsonLd = (data: object) => ({ __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c') });
