/**
 * AI가 제품마다 붙인 말. 같은 질문의 답이어도 AI가 두 제품을 다르게 말했는지 원문에서 찾습니다.
 * 원문에 그 낱말이 있을 때만 세고, 다른 제품과 함께 말한 문장은 누구 이야기인지 알 수 없어 뺍니다.
 */
import type { QuoteFile } from './types';

const TRAITS: { label: string; match: RegExp }[] = [
  { label: '진정', match: /진정/ },
  { label: '장벽', match: /장벽/ },
  { label: '보습·수분', match: /보습|수분|촉촉/ },
  { label: '산뜻함', match: /산뜻|가벼운|가볍|끈적임 없|끈적임이 없/ },
  { label: '순함', match: /저자극|순한|순하/ },
  { label: '톤업', match: /톤업/ },
  { label: '무기자차', match: /무기자차/ },
  { label: '커버력', match: /커버력/ },
  { label: '지속력', match: /지속력/ },
  { label: '모공·피지', match: /모공|피지/ },
  { label: '잡티·미백', match: /잡티|미백|기미/ },
  { label: '탄력', match: /탄력|주름/ },
  { label: '가성비', match: /가성비|대용량/ },
  { label: '발색', match: /발색/ },
  { label: '컬링', match: /컬링|컬 고정/ },
];

/** '무기자차는 아니지만', '커버력이 약한'처럼 뒤집는 말이 있으면 문장째 세지 않습니다 */
const NEGATED = /아니|아닌|없이|없는|적은|덜|부족|약하|약한|약해|아쉬|떨어지|않|없지|단점|주의/;

export function traitsOf(file: QuoteFile | null | undefined, productId: string): string[] {
  const lines = (file?.picks[productId] ?? []).flatMap((x) => (x.q && !x.shared && !NEGATED.test(x.q) ? [x.q] : []));
  return TRAITS.filter((t) => lines.some((q) => t.match.test(q))).map((t) => t.label);
}

export function compareTraits(a: string[], b: string[]) {
  return { both: a.filter((x) => b.includes(x)), onlyA: a.filter((x) => !b.includes(x)), onlyB: b.filter((x) => !a.includes(x)) };
}
