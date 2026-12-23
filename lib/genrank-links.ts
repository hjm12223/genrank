/**
 * GenRank.com 페이지 주소. 데이터를 보여 주는 곳마다 이 함수로 원래 페이지 링크를 답니다.
 *
 * 질문(/ko-kr/q/…)과 제품(/ko-kr/e/…) 주소는 GenRank 응답의 출처에 실린 실제 주소로 형식을 확인했습니다.
 * 분야(/ko-kr/c/<분야 키>) 형식은 GenRank API의 분야 키로 링크를 만드는 다른 공개 프로젝트에서 확인했습니다.
 */
import { CATEGORIES } from './config';
import type { Category } from './types';

export const GENRANK_SITE = 'https://www.genrank.com';
const GENRANK_KO = `${GENRANK_SITE}/ko-kr`;

/** 분야 키 예: products-beauty-serum */
export const genrankCategoryKey = (c: Category) => `products-beauty-${CATEGORIES.find((x) => x.id === c)!.genrank}`;

export const genrankCategoryUrl = (c: Category) => `${GENRANK_KO}/c/${genrankCategoryKey(c)}`;
export const genrankQuestionUrl = (slug: string) => `${GENRANK_KO}/q/${encodeURIComponent(slug)}`;
export const genrankEntityUrl = (slug: string | undefined) =>
  slug ? `${GENRANK_KO}/e/${encodeURIComponent(slug)}` : GENRANK_SITE;
