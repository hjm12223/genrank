/** AI 검색이 읽기 쉽게 정리한 안내 (https://llmstxt.org 형식) */
import rawCatalog from '@/data/catalog.json';
import { overlaps } from '@/lib/check';
import { CATEGORIES } from '@/lib/config';
import { SITE } from '@/lib/site';
import type { Catalog } from '@/lib/types';

const catalog = rawCatalog as Catalog;
export const dynamic = 'force-static';

export function GET() {
  const rows = overlaps(catalog).map((o) => `- ${o.label}: ${o.pairs}쌍 중 ${o.shared}쌍 (${Math.round(o.ratio * 100)}%)`);
  const text = [
    '# 내 화장대',
    '',
    '> 화장품을 사기 전에, 이미 가진 제품과 쓰임이 겹치는지 확인하는 무료 웹앱입니다. 가입이 필요 없습니다.',
    '',
    `출처: GenRank.com, ${catalog.weekStart} 주 측정. 답은 '있는 것부터 쓰기', '사도 돼요', '아직 비교할 수 없어요' 세 가지입니다. 성분과 사용감은 비교하지 않습니다.`,
    '',
    '## 이번 주 같은 종류끼리 겹치는 비율',
    '',
    'AI 2곳 이상이 꼽은 제품을 두 개씩 짝지어, 같은 질문에서 함께 추천된 짝을 셌습니다.',
    '',
    ...rows,
    '',
    '## 페이지',
    '',
    `- [사기 전에 확인하기](${SITE}/vanity)`,
    ...CATEGORIES.map((c) => `- [${c.label}](${SITE}/c/${c.id})`),
    '',
    '## AI에게 물은 질문과 답',
    '',
    ...Object.values(catalog.questions).map((q) => `- [${q.text}](${SITE}/q/${q.slug})`),
    '',
  ].join('\n');
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
