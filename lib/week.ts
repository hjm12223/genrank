import rawCatalog from '@/data/catalog.json';
import type { Catalog } from './types';

const catalog = rawCatalog as Catalog;

/** '12월 20일 주 측정' */
export const weekText = (() => {
  const [, m, d] = catalog.weekStart.split('-').map(Number);
  return `${m}월 ${d}일 주 측정`;
})();

/** 데이터가 2주 넘게 갱신되지 않았는지. 주간 갱신이 멈추면 화면에 알립니다. */
export const isStale = (now = Date.now()) => now - Date.parse(catalog.weekStart) > 14 * 24 * 3600 * 1000;
