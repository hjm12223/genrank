import type { MetadataRoute } from 'next';
import { ALL_QUESTION_SLUGS, CATEGORY_IDS } from '@/lib/config';
import catalog from '@/data/catalog.json';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const qs = [...new Set(ALL_QUESTION_SLUGS)].filter((s) => s in catalog.questions);
  return [{ url: SITE }, { url: `${SITE}/vanity` }, ...CATEGORY_IDS.map((c) => ({ url: `${SITE}/c/${c}` })), ...qs.map((s) => ({ url: `${SITE}/q/${s}` }))];
}
