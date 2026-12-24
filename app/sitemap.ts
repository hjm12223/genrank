import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';
import { ALL_QUESTION_SLUGS, CATEGORY_IDS } from '@/lib/config';
import { questions as ifs } from '@/lib/followed';
import catalog from '@/data/catalog.json';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const qs = [...new Set(ALL_QUESTION_SLUGS)].filter((s) => s in catalog.questions);
  const paths = ['', '/vanity', ...CATEGORY_IDS.map((c) => `/c/${c}`), ...qs.map((s) => `/q/${s}`), ...ifs.map((s) => `/if/${s}`)];
  return paths.map((p) => ({ url: SITE + p, lastModified: catalog.weekStart }));
}
