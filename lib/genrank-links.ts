/**
 * GenRank.com 페이지 주소. 데이터를 보여 주는 곳마다 이 함수로 원래 페이지 링크를 답니다.
 *
 * 주의: 아래 주소 형식은 아직 GenRank.com에서 직접 열어 확인하지 못했습니다 (사이트가 자동 요청에 429로 답함).
 * 브라우저로 GenRank.com의 분야, 질문, 제품 페이지를 하나씩 열어 주소 형식을 확인한 뒤 여기만 고치면
 * 화면 전체의 링크가 함께 바뀝니다.
 */
import { CATEGORIES } from './config';
import type { Category } from './types';

export const GENRANK_SITE = 'https://www.genrank.com';
const LANG = 'ko';

/** 분야 키 예: products-beauty-serum */
export const genrankCategoryKey = (c: Category) => `products-beauty-${CATEGORIES.find((x) => x.id === c)!.genrank}`;

export const genrankCategoryUrl = (c: Category) => `${GENRANK_SITE}/${LANG}/categories/${genrankCategoryKey(c)}`;
export const genrankQuestionUrl = (slug: string) => `${GENRANK_SITE}/${LANG}/questions/${encodeURIComponent(slug)}`;
export const genrankEntityUrl = (slug: string | undefined) =>
  slug ? `${GENRANK_SITE}/${LANG}/entities/${encodeURIComponent(slug)}` : GENRANK_SITE;
