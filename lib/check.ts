/**
 * '사기 전에 내 화장대부터 확인'의 판단 규칙.
 * 근거는 GenRank의 이번 주 질문 답변뿐입니다. "가진 제품과 살 제품이 같은 질문의 답인가"를 봅니다.
 * 성분이나 사용감을 비교하는 것이 아니므로, 화면 문장도 그렇게 말하지 않습니다.
 */
import { CATEGORIES, MIN_AI, categoryLabel } from './config';
import { fitQuestion, shortQ } from './recommend';
import { dateText, usage } from './usage';
import type { Catalog, Category, CheckLog, Profile, SavedItem } from './types';

export type Candidate = { productId: string; name: string; category: Category };
export type Verdict = 'use' | 'buy';
export type CheckReason =
  | 'self' // 살 제품을 이미 가지고 있음
  | 'empty' // 이 종류를 하나도 가지고 있지 않음
  | 'thin' // 살 제품을 AI 2곳 이상이 함께 꼽은 질문이 없음
  | 'covered' // 같은 질문에서 두 제품 모두 AI 2곳 이상이 꼽음
  | 'weak' // 같은 질문이지만 가진 제품은 AI 1곳만 꼽음
  | 'expired' // 가진 제품의 권장 사용 기간이 모두 지남
  | 'unknown' // 가진 제품이 이번 주 AI 답에 없어 비교할 수 없음
  | 'different'; // 가진 제품과 다른 질문의 답

export type CheckResult = {
  verdict: Verdict;
  reason: CheckReason;
  title: string;
  body: string;
  /** 판단에 쓴 가진 제품 */
  own?: SavedItem;
  /** 판단에 쓴 질문과 두 제품을 꼽은 AI 수 */
  evidence?: { slug: string; text: string; aiTotal: number; candidate: number; own: number | null; /** 두 제품을 모두 꼽은 AI 수. 견줄 수 없으면 null */ both: number | null };
  /** 가진 제품의 남은 사용 기간에 맞춘 안내 */
  timing?: string;
  /** 판단은 그대로지만 함께 알아야 할 것 */
  caution?: string;
};

/** 목록에 없는 제품은 종류만 기록합니다. */
export const customId = (c: Category, n = 1) => `custom:${c}${n > 1 ? `:${n}` : ''}`;
export const isCustom = (id: string) => id.startsWith('custom:');
export const customItem = (c: Category, n = 1): Candidate => ({ productId: customId(c, n), name: `목록에 없는 ${categoryLabel(c)}${n > 1 ? ` ${n}` : ''}`, category: c });
/** 가진 것에 넣기. 목록에 없는 제품은 번호를 붙여 먼저 넣은 것(과 그 개봉일)을 덮어쓰지 않습니다. */
export function addOwned(saved: SavedItem[], x: Candidate): SavedItem[] {
  let item = x;
  if (isCustom(x.productId)) for (let n = 1; saved.some((s) => s.productId === item.productId); n++) item = customItem(x.category, n + 1);
  const before = saved.find((s) => s.productId === item.productId);
  return [
    { ...before, productId: item.productId, name: item.name, category: item.category, status: 'own', savedAt: new Date().toISOString() },
    ...saved.filter((s) => s.productId !== item.productId),
  ];
}

type Hit = { slug: string; text: string; aiCount: number; aiTotal: number; by: number[] };

/** 이 제품을 꼽은 질문들. AI가 많이 꼽은 순 */
function hits(catalog: Catalog, productId: string): Hit[] {
  const out: Hit[] = [];
  for (const q of Object.values(catalog.questions)) {
    const i = q.items.find((x) => x.productId === productId);
    if (i) out.push({ slug: q.slug, text: shortQ(q.text), aiCount: i.aiCount, aiTotal: i.aiTotal, by: i.by ?? [] });
  }
  return out.sort((a, b) => b.aiCount - a.aiCount);
}

/** today('YYYY-MM-DD')를 주면, 권장 사용 기간이 지난 제품은 가진 것으로 세지 않습니다. */
export function checkPurchase(catalog: Catalog, x: Candidate, saved: SavedItem[], profile: Profile | null, today?: string): CheckResult {
  if (!today) return judge(catalog, x, saved, profile);
  const over = saved.filter((s) => s.status === 'own' && s.category === x.category && usage(s, today)?.state === 'over');
  const r = judge(catalog, x, saved.filter((s) => !over.includes(s)), profile);
  if (over.length && r.reason === 'empty') {
    const u = usage(over[0], today)!;
    return {
      ...r,
      reason: 'expired',
      own: over[0],
      body: `가진 ${categoryLabel(x.category)}의 권장 사용 기간이 ${-u.daysLeft}일 지났어요. 상태를 확인하고, 새로 사도 돼요.`,
      caution: u.guessed ? '용기 표시를 고르지 않아 참고값으로 계산했어요. 용기에 적힌 기간을 먼저 확인하세요.' : r.caution,
    };
  }
  const u = r.verdict === 'use' && r.own ? usage(r.own, today) : null;
  return u ? { ...r, timing: u.state === 'soon' ? `${dateText(u.until)}까지 쓰고, 그때 사세요.` : `가진 제품은 ${dateText(u.until)}까지 쓸 수 있어요.` } : r;
}

function judge(catalog: Catalog, x: Candidate, saved: SavedItem[], profile: Profile | null): CheckResult {
  const label = categoryLabel(x.category);
  const owned = saved.filter((s) => s.status === 'own' && s.category === x.category);
  const strong = hits(catalog, x.productId).filter((h) => h.aiCount >= MIN_AI);
  const fitSlug = profile ? fitQuestion(x.category, profile).slug : null;
  const notMine =
    fitSlug && strong.length && !strong.some((h) => h.slug === fitSlug)
      ? `내 조건으로 고른 질문 ‘${shortQ(catalog.questions[fitSlug]?.text ?? '')}’에서는 AI 2곳 이상에게 꼽히지 않았어요.`
      : undefined;
  const alone = (h: Hit | undefined) =>
    h && { slug: h.slug, text: h.text, aiTotal: h.aiTotal, candidate: h.aiCount, own: null, both: null };

  const same = isCustom(x.productId) ? undefined : owned.find((o) => o.productId === x.productId);
  if (same)
    return { verdict: 'use', reason: 'self', own: same, title: '있는 것부터 쓰기', body: '이미 화장대에 있는 제품이에요. 다 쓴 다음에 다시 사도 늦지 않아요.', evidence: alone(strong[0]) };

  if (!owned.length)
    return {
      verdict: 'buy',
      reason: 'empty',
      title: '사도 돼요',
      body: `내 화장대에 ${label} 종류가 아직 없어요. 겹치는 제품이 없어요.`,
      evidence: alone(strong.find((h) => h.slug === fitSlug) ?? strong[0]),
      caution: strong.length ? notMine : '다만 이번 주 답에서 이 제품을 AI 2곳 이상이 함께 꼽은 질문은 없었어요.',
    };

  if (!strong.length)
    return {
      verdict: 'use',
      reason: 'thin',
      own: owned[0],
      title: '있는 것부터 쓰기',
      body: `${label} 종류를 이미 가지고 있고, 이번 주 답에서 이 제품을 AI 2곳 이상이 함께 꼽은 질문이 없었어요. 새로 살 근거가 아직 적어요.`,
    };

  let best: { own: SavedItem; h: Hit; n: number; both: number } | null = null;
  const unknown: SavedItem[] = [];
  for (const o of owned) {
    const mine = hits(catalog, o.productId);
    if (!mine.length) unknown.push(o);
    for (const h of strong) {
      const m = mine.find((y) => y.slug === h.slug);
      if (!m) continue;
      const n = m.aiCount;
      const both = m.by.filter((i) => h.by.includes(i)).length;
      if (!best || n > best.n || (n === best.n && (both > best.both || (both === best.both && h.aiCount > best.h.aiCount)))) best = { own: o, h, n, both };
    }
  }
  if (best)
    return {
      verdict: 'use',
      reason: best.n >= MIN_AI ? 'covered' : 'weak',
      own: best.own,
      title: '있는 것부터 쓰기',
      body:
        best.n >= MIN_AI
          ? `두 제품은 같은 질문의 답이에요. ‘${best.h.text}’ 질문에서 둘 다 AI 2곳 이상이 꼽았어요.`
          : `두 제품은 같은 질문의 답이에요. 다만 ‘${best.h.text}’ 질문에서 가진 제품을 꼽은 AI는 1곳이라, 겹친다는 근거는 약해요.`,
      evidence: { slug: best.h.slug, text: best.h.text, aiTotal: best.h.aiTotal, candidate: best.h.aiCount, own: best.n, both: best.both },
      caution: best.n >= MIN_AI ? undefined : '가진 것과 쓰임이 다르다고 느낀다면 사도 괜찮아요.',
    };

  if (unknown.length)
    return {
      verdict: 'use',
      reason: 'unknown',
      own: unknown[0],
      title: '있는 것부터 쓰기',
      body: `${label} 종류를 이미 가지고 있어요. 가진 제품이 이번 주 AI 답에 없어서 쓰임까지는 비교하지 못했어요.`,
      evidence: alone(strong[0]),
      caution: `이 제품은 ‘${strong[0].text}’ 질문의 답이에요. 가진 것과 쓰임이 다르다면 사도 괜찮아요.`,
    };

  const h = strong.find((s) => s.slug === fitSlug) ?? strong[0];
  return {
    verdict: 'buy',
    reason: 'different',
    own: owned[0],
    title: '사도 돼요',
    body: `같은 ${label} 종류지만 다른 질문의 답이에요. 이 제품은 ‘${h.text}’ 질문에서 꼽혔고, 가진 제품은 이 질문에서 AI 2곳 이상에게 꼽히지 않았어요.`,
    evidence: { slug: h.slug, text: h.text, aiTotal: h.aiTotal, candidate: h.aiCount, own: 0, both: null },
    caution: notMine,
  };
}

/** 이름으로 제품 찾기. 띄어쓰기와 대소문자를 가리지 않고, 낱말이 모두 들어 있으면 찾습니다. */
export function searchProducts(catalog: Catalog, text: string, category?: Category, limit = 6): Candidate[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (id: string) => hits(catalog, id)[0]?.aiCount ?? 0;
  return Object.values(catalog.products)
    .filter((p) => {
      if (category && p.category !== category) return false;
      const name = p.name.toLowerCase().replace(/\s+/g, '');
      return words.every((w) => name.includes(w));
    })
    .map((p) => ({ productId: p.id, name: p.name, category: p.category, n: score(p.id) }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ko'))
    .slice(0, limit)
    .map(({ n: _n, ...p }) => p);
}

/** 종류마다 이번 주 가장 많이 꼽힌 제품 (바로 눌러 볼 예시, 가진 제품 고르기) */
export function topProducts(catalog: Catalog, category: Category, limit = 4): Candidate[] {
  const best = new Map<string, number>();
  for (const q of Object.values(catalog.questions))
    for (const i of q.items)
      if (catalog.products[i.productId]?.category === category) best.set(i.productId, Math.max(best.get(i.productId) ?? 0, i.aiCount));
  return [...best]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => ({ productId: id, name: catalog.products[id].name, category }));
}

export type Overlap = { category: Category; label: string; pairs: number; shared: number; ratio: number; questions: string[] };

/**
 * 이번 주 발견: 같은 종류에서 AI 2곳 이상이 꼽은 제품을 두 개씩 짝지었을 때, 같은 질문의 답인 짝이 얼마나 되는지.
 * 비율이 높은 종류일수록 두 번째로 사는 제품이 이미 가진 것과 겹치기 쉽습니다.
 */
export function overlaps(catalog: Catalog): Overlap[] {
  return CATEGORIES.map((c) => {
    const jobs = new Map<string, Set<string>>();
    const questions = new Set<string>();
    for (const q of Object.values(catalog.questions))
      for (const i of q.items) {
        if (i.aiCount < MIN_AI || catalog.products[i.productId]?.category !== c.id) continue;
        questions.add(q.slug);
        jobs.set(i.productId, (jobs.get(i.productId) ?? new Set()).add(q.slug));
      }
    const list = [...jobs.values()];
    let pairs = 0;
    let shared = 0;
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        pairs++;
        if ([...list[i]].some((s) => list[j].has(s))) shared++;
      }
    return { category: c.id, label: c.label, pairs, shared, ratio: pairs ? shared / pairs : 0, questions: [...questions] };
  })
    .filter((o) => o.pairs > 0)
    .sort((a, b) => b.ratio - a.ratio);
}

/** 물어본 제품을 지금 데이터와 지금 화장대로 다시 판단하고, 지난번과 달라졌는지 알려 줍니다. */
export function recheck(catalog: Catalog, log: CheckLog[], saved: SavedItem[], profile: Profile | null, today?: string) {
  return log.map((entry) => {
    const now = checkPurchase(catalog, entry, saved, profile, today);
    return { entry, now, changed: now.verdict !== entry.verdict, newWeek: entry.week !== catalog.weekStart };
  });
}
