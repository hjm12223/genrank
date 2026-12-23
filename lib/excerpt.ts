/**
 * AI 답변 원문에서 어떤 제품을 말한 문장 하나를 찾습니다. scripts/sync.ts만 씁니다.
 * 틀린 문장을 붙이느니 못 찾는 쪽을 고릅니다. 이름 전체가 있거나(A), 낱말이 모두 순서대로 가까이 있을 때(B)만 인정합니다.
 * 문장은 고쳐 쓰지 않습니다. 굵게 표시, 링크 주소, 인용 번호 같은 기호만 지웁니다.
 */
const FOLD: [string, string][] = [
  ['수퍼', '슈퍼'], ['skin1004', '스킨1004'], ['비타민씨', '비타민c'], ['엑스피', 'xp'], ['zero', '제로'], ['바하', 'bha'], ['라하', 'lha'],
  ['cosrx', '코스알엑스'], ['차앤박', 'cnp'], ['bringgreen', '브링그린'],
];
const norm = (s: string) => {
  let n = s.toLowerCase().normalize('NFKC').replace(/[^0-9a-z가-힣+]/g, '');
  for (const [a, b] of FOLD) n = n.replaceAll(a, b);
  return n;
};
const clean = (s: string) =>
  s
    .replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[((?:\[[^\]]*\]|[^[\]])*)\]\([^)]*\)/g, '$1')
    .replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, '')
    .replace(/\[강조 표시 (시작|끝)\]|이 제품의 상세 페이지로 이동합니다\./g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\b_[A-Za-z0-9]{12,}_\d+/g, '')
    .replace(/\*+|__|`/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

type Line = { c: string; isRef: boolean; table: boolean; linkOnly: boolean; head: boolean };
const toLines = (text: string): Line[] =>
  text
    .split('\n')
    .map((raw) => {
      const r = raw.trim();
      return {
        c: clean(r).replace(/^#{1,6}\s*/, '').replace(/^[-*•·]\s+/, '').replace(/^\d+[.)]\s+/, '').trim(),
        isRef: /^\[\d+\]\s*\[/.test(r),
        table: /^\|/.test(r),
        linkOnly: /^(?:[-*]\s*)?\[(?:\[[^\]]*\]|[^[\]])*\]\([^)]*\)$/.test(r),
        head: /^#{1,6}\s/.test(r) || /^(?:[-*]\s+)?(?:\d+[.)]\s*)?\*\*[^*]+\*\*[^가-힣a-z]*$/i.test(r),
      };
    })
    .filter((l) => l.c);

const words = (n: string) => n.replace(/\([^)]*\)/g, ' ').replace(/[[\],&/·–—-]/g, ' ').split(/\s+/).map(norm).filter(Boolean);
/** 이름 바로 뒤에 붙으면 다른 제품이 되는 말 */
const NEXT = /^(패드|미스트|스틱|쿠션|리필|로션|에센스|앰플|클렌저|틴트|밤|플러스|마스크|젤|크림|선세럼|토너)/;
function match(name: string, line: string): 'A' | 'B' | null {
  const L = norm(line);
  const n = norm(name);
  const i = L.indexOf(n);
  if (n && i >= 0) return NEXT.test(L.slice(i + n.length)) ? null : 'A';
  const T = words(name);
  if (T.length < 2) return null;
  let p = 0;
  let first = -1;
  for (const t of T) {
    const k = L.indexOf(t, p);
    if (k < 0) return null;
    if (first < 0) first = k;
    p = k + t.length;
  }
  return p - first <= n.length + 12 && !NEXT.test(L.slice(p)) ? 'B' : null;
}
const sentences = (s: string) => s.split(/(?<!\bDr\.)(?<=[^0-9\s][.!?。]["”’)]*)\s+(?=\S)/).map((x) => x.trim()).filter(Boolean);
const META = /^(추천 (대상|피부|타입)|가격대?|정가 기준|용량)\s*[:：]?/;

function fromLine(lines: Line[], i: number, name: string, others: string[]): string | null {
  const l = lines[i];
  if (l.isRef || l.table || META.test(l.c)) return null;
  if (!l.head && !l.linkOnly) {
    const s = sentences(l.c).find((x) => match(name, x));
    if (s && s.length - name.length >= 12) return s;
  }
  if (/\s\/\s|또는/.test(l.c)) return null; // 제목 하나에 두 제품이 있으면 아래 설명이 누구 것인지 알 수 없음
  for (let j = i + 1; j < lines.length && j <= i + 4; j++) {
    const x = lines[j];
    if (x.head || x.isRef || x.table || others.some((o) => match(o, x.c))) break;
    if (x.linkOnly || META.test(x.c)) continue;
    const s = sentences(x.c.replace(/^(이 제품은|특징|주요 특징|추천 이유|추천 포인트|핵심|장점|설명)\s*[:：]\s*/, '')).find((z) => z.length >= 12);
    if (s) return s;
  }
  return null;
}

export const QUOTE_MAX = 140;
/** 찾은 문장. shared는 다른 제품도 함께 말한 문장인지. */
export function excerpt(text: string, names: string[], others: string[]): { q: string; shared: boolean } | null {
  const lines = toLines(text);
  for (const tier of ['A', 'B'] as const)
    for (const name of names)
      for (let i = 0; i < lines.length; i++) {
        if (match(name, lines[i].c) !== tier) continue;
        const s = fromLine(lines, i, name, others);
        if (!s) continue;
        // 더 긴 이름을 가진 다른 제품의 문장이면 버림
        if (others.some((o) => norm(o) !== norm(name) && norm(o).includes(norm(name)) && norm(s).includes(norm(o)))) continue;
        const q = s.length > QUOTE_MAX ? s.slice(0, QUOTE_MAX - 1).trimEnd() + '…' : s;
        return { q, shared: others.some((o) => match(o, s)) };
      }
  return null;
}
/** 문장이 원문에 그대로 있는지 (기호를 지운 원문 기준) */
export const isVerbatim = (q: string, text: string) => text.split('\n').some((l) => clean(l).includes(q.replace(/…$/, '').trimEnd()));
