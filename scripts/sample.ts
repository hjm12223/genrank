/**
 * API 키 없이 화면을 확인하기 위한 가짜 catalog.json을 만듭니다.
 * 제품 이름은 모두 "샘플"로 시작하며, 화면에 샘플 데이터라는 띠가 나옵니다.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_QUESTION_SLUGS, CATEGORIES, questionCategory } from '../lib/config';
import { splitRankings } from '../lib/recommend';
import type { Catalog, Category, Product, QuestionPick, RankPick } from '../lib/types';

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const products: Record<string, Product> = {};
const hot = {} as Record<Category, RankPick[]>;
const rising = {} as Record<Category, RankPick[]>;
for (const c of CATEGORIES) {
  for (let i = 1; i <= 60; i++) {
    const id = `sample-${c.id}-${i}`;
    products[id] = { id, name: `샘플 ${c.label} ${String.fromCharCode(64 + ((i - 1) % 26) + 1)}${i > 26 ? i : ''}`, category: c.id };
  }
  const rows = Array.from({ length: 60 }, (_, i) => {
    const r = rand();
    const previousRank = r < 0.1 ? null : r < 0.2 ? 51 + Math.floor(rand() * 40) : Math.max(1, i + 1 + Math.floor(rand() * 9) - 3);
    return { productId: `sample-${c.id}-${i + 1}`, rank: i + 1, previousRank };
  });
  ({ hot: hot[c.id], rising: rising[c.id] } = splitRankings(rows));
}
const questions: Record<string, QuestionPick> = {};
for (const slug of ALL_QUESTION_SLUGS) {
  const c = questionCategory(slug);
  questions[slug] = {
    slug,
    text: `(샘플 질문) ${slug}`,
    items: Array.from({ length: 8 }, (_, i) => ({
      productId: `sample-${c}-${1 + Math.floor(rand() * 60)}`,
      aiCount: Math.max(1, 5 - Math.floor(i / 2)),
      aiTotal: 6,
      mentions4w: Math.floor(rand() * 20),
    })).filter((x, i, a) => a.findIndex((y) => y.productId === x.productId) === i),
  };
}
const catalog: Catalog = { weekStart: '2026-12-20', sample: true, products, questions, hot, rising };
writeFileSync(resolve(import.meta.dirname, '../data/catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
console.log('샘플 data/catalog.json을 만들었습니다.');
