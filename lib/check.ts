/**
 * '사기 전에 내 화장대부터 확인'의 판단 규칙.
 * 근거는 GenRank의 이번 주 질문 답변뿐입니다. "가진 제품과 살 제품이 같은 질문의 답인가"를 봅니다.
 * 성분이나 사용감을 비교하는 것이 아니므로, 화면 문장도 그렇게 말하지 않습니다.
 */
import { CATEGORIES, MIN_AI, VALUE_SLUGS, categoryLabel } from './config';
import { fitQuestion, shortQ } from './recommend';
import { dateText, usage } from './usage';
import type { Catalog, Category, CheckLog, Profile, SavedItem } from './types';

export type Candidate = { productId: string; name: string; category: Category };
/** use: 있는 것부터 쓰기, buy: 사도 돼요, unsure: 견줄 근거가 모자라 답하지 않음 */
export type Verdict = 'use' | 'buy' | 'unsure';
export type CheckReason =
  | 'self' // 살 제품을 이미 가지고 있음
  | 'twin' // 가진 제품과 이름이 거의 같음 (같은 제품이거나 같은 라인)
  | 'empty' // 이 종류를 하나도 가지고 있지 않음
  | 'thin' // 살 제품을 AI 2곳 이상이 함께 꼽은 질문이 없음
  | 'covered' // 같은 질문에서 두 제품 모두 AI 2곳 이상이 꼽음
  | 'weak' // 같은 질문이지만 둘 중 하나는 AI 1곳만 꼽음
  | 'expired' // 가진 제품의 권장 사용 기간이 모두 지남
  | 'unknown' // 가진 제품이 이번 주 AI 답에 없어 비교할 수 없음
  | 'faint' // 가진 제품이 무엇에 꼽히는지 알 수 없어 쓰임을 견줄 수 없음
  | 'different'; // 두 제품이 서로 다른 쓰임의 질문에서 꼽힘

export type CheckResult = {
  verdict: Verdict;
  reason: CheckReason;
  title: string;
  body: string;
  /** 판단에 쓴 가진 제품 */
  own?: SavedItem;
  /** 판단에 쓴 질문과 두 제품을 꼽은 AI 수 */
  evidence?: { slug: string; text: string; aiTotal: number; candidate: number; own: number | null; /** 두 제품을 모두 꼽은 AI 수. 견줄 수 없으면 null */ both: number | null };
  /** 쓰임이 다를 때: 가진 제품이 꼽힌 질문 */
  ownEvidence?: { slug: string; text: string; aiTotal: number; aiCount: number };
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

/** 이름에서 버전, 용량처럼 제품을 가르지 않는 낱말 */
const NOISE = /^(ex|new|뉴|리뉴얼|기획|세트|대용량|\d+(ml|g|매|호)|spf\d*\+?|pa\+*)$/;
const nameWords = (name: string) =>
  name
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[()\-–—_,/·&]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !NOISE.test(w));

/**
 * 이름이 거의 같은 제품인지. 짧은 쪽의 낱말이 긴 쪽에 모두 들어 있으면 같은 제품이거나 같은 라인으로 봅니다.
 * GenRank 목록에는 같은 제품이 두 이름으로 올라 있기도 해서, 질문을 견주기 전에 먼저 봅니다.
 */
export function sameLine(a: string, b: string) {
  const [short, long] = [nameWords(a), nameWords(b)].sort((x, y) => x.length - y.length);
  const all = long.join('');
  return short.length >= 2 && short.join('').length >= 5 && short.every((w) => all.includes(w));
}

/** 가성비를 묻는 질문은 쓰임이 아니라 가격을 묻습니다. '쓰임이 다르다'의 근거로 쓰지 않습니다. */
const PRICE_SLUGS = new Set(Object.values(VALUE_SLUGS).filter((s) => s !== null));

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
  const u = r.verdict !== 'buy' && r.own ? usage(r.own, today) : null;
  return u ? { ...r, timing: u.state === 'soon' ? `${dateText(u.until)}까지 쓰고, 그때 사세요.` : `가진 제품은 ${dateText(u.until)}까지 쓸 수 있어요.` } : r;
}

function judge(catalog: Catalog, x: Candidate, saved: SavedItem[], profile: Profile | null): CheckResult {
  const label = categoryLabel(x.category);
  const owned = saved.filter((s) => s.status === 'own' && s.category === x.category);
  const all = hits(catalog, x.productId);
  const strong = all.filter((h) => h.aiCount >= MIN_AI);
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

  const twin = isCustom(x.productId) ? undefined : owned.find((o) => !isCustom(o.productId) && sameLine(o.name, x.name));
  if (twin)
    return {
      verdict: 'use',
      reason: 'twin',
      own: twin,
      title: '있는 것부터 쓰기',
      body: `가진 ‘${twin.name}’ 제품과 이름이 거의 같아요. 같은 제품이거나 같은 라인의 다른 버전일 수 있어요.`,
      evidence: alone(strong[0]),
      caution: '이름만 보고 판단했어요. 용기에 적힌 이름과 용도를 한 번 견줘 보세요.',
    };

  if (!owned.length)
    return {
      verdict: 'buy',
      reason: 'empty',
      title: '사도 돼요',
      body: `내 화장대에 ${label} 종류가 아직 없어요. 겹치는 제품이 없어요.`,
      evidence: alone(strong.find((h) => h.slug === fitSlug) ?? strong[0]),
      caution: strong.length ? notMine : '다만 이번 주 답에서 이 제품을 AI 2곳 이상이 함께 꼽은 질문은 없었어요.',
    };

  const thin = (): CheckResult => {
    // AI 1곳뿐이어도 어떤 질문에 나왔는지는 알려 줍니다
    const seen = all[0];
    return {
      verdict: 'unsure',
      reason: 'thin',
      own: owned[0],
      title: '아직 비교할 수 없어요',
      body: isCustom(x.productId)
        ? `어떤 제품인지 몰라서 가진 ${label} 제품과 쓰임을 견주지 못했어요.`
        : seen
          ? `이 제품은 ‘${seen.text}’ 질문에서 AI 1곳만 꼽았어요. 가진 ${label} 제품과 쓰임이 겹치는지 말하기에는 근거가 모자라요.`
          : `이 제품은 분야 순위에는 있지만 이번 주에 모은 AI 답에는 없었어요. 가진 ${label} 제품과 쓰임을 견줄 근거가 없어요.`,
      evidence: alone(seen),
      caution: `급하지 않다면 가진 ${label} 제품을 먼저 쓰는 쪽이 안전해요.`,
    };
  };

  let best: { own: SavedItem; h: Hit; /** 둘 중 적은 쪽 */ n: number; ownN: number; both: number } | null = null;
  const unknown: SavedItem[] = [];
  for (const o of owned) {
    const mine = hits(catalog, o.productId);
    if (!mine.length) unknown.push(o);
    for (const h of all) {
      const m = mine.find((y) => y.slug === h.slug);
      // 둘 다 AI 1곳뿐이면 우연히 함께 나왔을 수 있어 근거로 쓰지 않습니다
      if (!m || Math.max(m.aiCount, h.aiCount) < MIN_AI) continue;
      const n = Math.min(m.aiCount, h.aiCount);
      const both = m.by.filter((i) => h.by.includes(i)).length;
      if (!best || n > best.n || (n === best.n && (both > best.both || (both === best.both && h.aiCount > best.h.aiCount)))) best = { own: o, h, n, ownN: m.aiCount, both };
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
          ? `AI에게 ‘${best.h.text}’ 질문을 하면 두 제품이 함께 나와요. 둘 다 AI 2곳 이상이 꼽아서 쓰임이 겹친다고 봐요.`
          : `AI에게 ‘${best.h.text}’ 질문을 하면 두 제품이 함께 나와요. 다만 ${best.ownN < MIN_AI ? '가진' : '살'} 제품을 꼽은 AI는 1곳이라, 겹친다는 근거는 약해요.`,
      evidence: { slug: best.h.slug, text: best.h.text, aiTotal: best.h.aiTotal, candidate: best.h.aiCount, own: best.ownN, both: best.both },
      caution: best.n >= MIN_AI ? undefined : '가진 것과 쓰임이 다르다고 느낀다면 사도 괜찮아요.',
    };

  if (!strong.length) return thin();

  if (unknown.length)
    return {
      verdict: 'unsure',
      reason: 'unknown',
      own: unknown[0],
      title: '아직 비교할 수 없어요',
      body: `${label} 종류를 이미 가지고 있어요. 가진 제품이 이번 주 AI 답에 없어서 쓰임까지는 비교하지 못했어요.`,
      evidence: alone(strong[0]),
      caution: `이 제품은 ‘${strong[0].text}’ 질문의 답이에요. 가진 것과 쓰임이 다르다면 사도 괜찮아요.`,
    };

  // 쓰임이 다르다고 말하려면, 두 제품이 저마다 어떤 쓰임으로 꼽혔는지 모두 알아야 합니다
  const uses = strong.filter((s) => !PRICE_SLUGS.has(s.slug));
  const h = uses.find((s) => s.slug === fitSlug) ?? uses[0];
  const mineAt = owned.map((o) => ({ o, at: hits(catalog, o.productId).find((s) => s.aiCount >= MIN_AI && !PRICE_SLUGS.has(s.slug)) }));
  const blind = mineAt.find((m) => !m.at);
  if (!h || blind) {
    const own = blind?.o ?? owned[0];
    return {
      verdict: 'unsure',
      reason: 'faint',
      own,
      title: '아직 비교할 수 없어요',
      body: h
        ? `이 제품은 ‘${h.text}’ 질문에서 꼽혔지만, 가진 제품은 어떤 쓰임으로 꼽히는지 알 만큼 AI 답이 모이지 않았어요.`
        : `이 제품은 가격을 묻는 질문에서만 꼽혀서, 가진 제품과 쓰임이 다른지 알 수 없어요.`,
      evidence: alone(h ?? strong[0]),
      caution: '용기에 적힌 용도가 가진 것과 다르다면 사도 괜찮아요.',
    };
  }
  const { o: mine, at } = mineAt[0];
  return {
    verdict: 'buy',
    reason: 'different',
    own: mine,
    title: '사도 돼요',
    body: `같은 ${label} 종류지만 쓰임이 달라요. 살 제품은 ‘${h.text}’, 가진 제품은 ‘${at!.text}’ 질문의 답이에요.`,
    ownEvidence: { slug: at!.slug, text: at!.text, aiTotal: at!.aiTotal, aiCount: at!.aiCount },
    evidence: { slug: h.slug, text: h.text, aiTotal: h.aiTotal, candidate: h.aiCount, own: 0, both: null },
    caution: notMine,
  };
}

/** 영문으로 찾거나 목록에 영문으로 올라 있어도 같은 브랜드로 봅니다. */
const BRANDS: [string, string][] = [
  ['round lab', '라운드랩'], ['dr.?\\s*g', '닥터지'], ['innisfree', '이니스프리'], ['etude( house)?', '에뛰드'], ['torriden', '토리든'], ['anua', '아누아'],
  ['cosrx', '코스알엑스'], ['laneige', '라네즈'], ['illiyoon', '일리윤'], ['aestura', '에스트라'], ['bioderma', '바이오더마'], ['la roche[- ]?posay', '라로슈포제'],
  ['cetaphil', '세타필'], ['cerave', '세라비'], ['mediheal', '메디힐'], ['medicube', '메디큐브'], ['beplain', '비플레인'], ['abib', '아비브'], ['missha', '미샤'],
  ['clio', '클리오'], ['peripera', '페리페라'], ['rom&?nd', '롬앤'], ['hera', '헤라'], ['espoir', '에스쁘아'], ['skin ?1004', '스킨1004'], ['uriage', '유리아쥬'],
  ['eucerin', '유세린'], ['avene', '아벤느'], ['iope', '아이오페'], ['numbuzin', '넘버즈인'], ['tony ?moly', '토니모리'], ['physiogel', '피지오겔'], ["d['’]?alba", '달바'], ['hince', '힌스'],
];
const BRAND_RE = BRANDS.map(([en, ko]) => [new RegExp(`(?<![a-z])${en}(?![a-z])`, 'g'), ` ${ko} `] as const);
/** 종류를 부르는 다른 말. 이름에 없어도 그 종류의 제품을 찾습니다. */
const KIND_WORDS: Record<Category, string[]> = {
  cleansing: ['클렌징', '세안제'],
  toner: ['토너', '스킨'],
  serum: ['세럼', '에센스', '앰플'],
  cream: ['크림', '보습제', '로션'],
  sun: ['선크림', '선블록', '선스크린', '자외선차단제', 'sunscreen'],
  base: ['베이스', '베이스메이크업'],
  eye: ['아이메이크업', '눈화장'],
  lip: ['립', '립스틱', '립메이크업'],
};
/** 소문자로 바꾸고, 영문 브랜드와 '썬/선' 표기를 하나로 맞춥니다. */
const fold = (text: string) => BRAND_RE.reduce((s, [re, ko]) => s.replace(re, ko), text.toLowerCase()).replace(/썬/g, '선');

/**
 * 이름으로 제품 찾기. 띄어쓰기, 대소문자, 영문 브랜드, '썬/선' 표기를 가리지 않고, 낱말이 모두 맞으면 찾습니다.
 * '선크림'처럼 종류를 부르는 말은 이름에 없어도 맞은 것으로 보되, 이름에 있는 제품을 앞에 둡니다.
 */
export function searchProducts(catalog: Catalog, text: string, category?: Category, limit = 6): Candidate[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (id: string) => hits(catalog, id)[0]?.aiCount ?? 0;
  return Object.values(catalog.products)
    .flatMap((p) => {
      if (category && p.category !== category) return [];
      const name = fold(p.name).replace(/\s+/g, '');
      if (!words.every((w) => name.includes(w) || KIND_WORDS[p.category].includes(w))) return [];
      return [{ productId: p.id, name: p.name, category: p.category, n: score(p.id), named: words.filter((w) => name.includes(w)).length }];
    })
    .sort((a, b) => b.named - a.named || b.n - a.n || a.name.localeCompare(b.name, 'ko'))
    .slice(0, limit)
    .map(({ n: _n, named: _named, ...p }) => p);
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

/** 가진 제품으로 권할 목록: 많이 꼽힌 순서를 지키되, 살 제품과 비교해 답할 수 있는 것을 앞에 둡니다. */
export function ownSuggestions(catalog: Catalog, item: Candidate, limit = 3): Candidate[] {
  const answers = (o: Candidate) => checkPurchase(catalog, item, [{ ...o, status: 'own', savedAt: '' }], null).verdict !== 'unsure';
  const rows = topProducts(catalog, item.category, 8).filter((p) => p.productId !== item.productId);
  return [...rows.filter(answers), ...rows.filter((p) => !answers(p))].slice(0, limit);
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
