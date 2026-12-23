import type { QuoteFile } from './types';

export type QuoteLine = { productId: string } & QuoteFile['picks'][string][number];

/**
 * 판정 옆에 보여 줄 문장을 고릅니다. 제품마다 한 문장을 앞에 두고, 나머지는 rest로 돌려줍니다.
 * 두 제품을 모두 꼽은 AI, 문장을 찾은 답, 그 제품만 말한 문장을 앞에 놓습니다.
 */
export function pickQuotes(file: QuoteFile, ids: string[]) {
  const by = ids.map((id) => file.picks[id] ?? []);
  const inAll = (m: number) => by.every((list) => list.some((x) => x.m === m));
  const score = (x: QuoteLine) => (x.q ? 4 : 0) + (x.shared ? 0 : 2) + (inAll(x.m) ? 1 : 0);
  const sorted = by.map((list, i) => list.map((x) => ({ productId: ids[i], ...x })).sort((a, b) => score(b) - score(a)));
  const lead = sorted.flatMap((l) => (l[0]?.q ? [l[0]] : []));
  return { lead, rest: sorted.flat().filter((x) => !lead.includes(x)) };
}
