import { FIT_RULES, MIN_AI, TAB_LIMIT, VALUE_SLUGS } from './config';
import type { Catalog, Category, Profile, QuestionPick, Tab } from './types';

export type Rec = {
  productId: string;
  name: string;
  reason: string;
  alsoFit: boolean;
  /** 카드에 따로 보여 줄 짧은 근거: 'AI 6곳 중 5곳', '+16계단', '새로 진입' */
  badge: string;
};
export type TabResult = {
  items: Rec[];
  /** 결과 위에 붙는 설명 (일반 질문 사용, 새로 뜬 설명 등) */
  note?: string;
  /** 보여줄 제품이 없을 때의 안내 */
  empty?: string;
  /** 이 결과를 만든 GenRank 자료: 질문 또는 분야 순위 */
  source?: { kind: 'question'; slug: string; text: string } | { kind: 'category'; category: Category };
};

function pickQuestion(q: QuestionPick | undefined) {
  if (!q) return [];
  return q.items
    .filter((i) => i.aiCount >= MIN_AI)
    .sort((a, b) => b.aiCount - a.aiCount || b.mentions4w - a.mentions4w);
}

export function fitQuestion(category: Category, profile: Profile) {
  return FIT_RULES[category].find((r) => r.when(profile))!;
}

function fitIds(catalog: Catalog, category: Category, profile: Profile | null) {
  if (!profile) return new Set<string>();
  const rule = fitQuestion(category, profile);
  return new Set(pickQuestion(catalog.questions[rule.slug]).map((i) => i.productId));
}

const quote = (t: string) => `‘${t}’`;
/** 질문 끝의 '추천해 줘' 같은 요청 어미를 떼어 문장을 짧게 합니다. */
export const shortQ = (t: string) => t.replace(/\s*(을|를)?\s*(추천|알려)\s*(해)?\s*(줘|주세요|줄래)[.?!]*\s*$/, '').trim() || t;
const HOT_REASONS = [
  '이번 주 AI 답변에서 가장 빠르게 뜨는 제품이에요.',
  'AI 답변에 이름이 나오는 횟수가 늘었어요.',
  'AI 답변에 점점 더 자주 나오고 있어요.',
];

export function recommend(
  catalog: Catalog,
  category: Category,
  tab: Tab,
  profile: Profile | null,
): TabResult {
  const name = (id: string) => catalog.products[id]?.name ?? id;
  const fit = fitIds(catalog, category, profile);

  if (tab === 'fit') {
    if (!profile) return { items: [], empty: '내 정보를 고르면 맞춤 제품을 보여드려요.' };
    const rule = fitQuestion(category, profile);
    const q = catalog.questions[rule.slug];
    const picks = pickQuestion(q).slice(0, TAB_LIMIT);
    return {
      source: q ? { kind: 'question', slug: q.slug, text: shortQ(q.text) } : undefined,
      note: rule.general ? '딱 맞는 질문이 없어 일반 질문으로 골랐어요.' : undefined,
      empty: picks.length ? undefined : '이번 주에는 AI 2곳 이상이 함께 꼽은 제품이 없어요.',
      items: picks.map((i) => ({
        productId: i.productId,
        name: name(i.productId),
        alsoFit: false,
        badge: `AI ${i.aiTotal}곳 중 ${i.aiCount}곳`,
        reason:
          `${quote(shortQ(q!.text))} 질문에 꼽힌 제품이에요.` +
          (i.mentions4w > 0 ? ` 최근 4주 동안 ${i.mentions4w}번 언급됐어요.` : ''),
      })),
    };
  }

  if (tab === 'value') {
    const slug = VALUE_SLUGS[category];
    if (!slug) return { items: [], empty: '아직 가성비 데이터가 없어요. 베이스 제품의 가성비를 묻는 질문이 GenRank에 없어요.' };
    const q = catalog.questions[slug];
    const picks = pickQuestion(q).slice(0, TAB_LIMIT);
    return {
      source: q ? { kind: 'question', slug: q.slug, text: shortQ(q.text) } : undefined,
      note: 'AI가 가성비나 가격을 묻는 질문에서 언급한 제품이에요. 실제 가격은 확인하지 않았어요.',
      empty: picks.length ? undefined : '이번 주에는 가성비 질문에서 AI 2곳 이상이 함께 꼽은 제품이 없어요.',
      items: picks.map((i) => ({
        productId: i.productId,
        name: name(i.productId),
        alsoFit: fit.has(i.productId),
        badge: `AI ${i.aiTotal}곳 중 ${i.aiCount}곳`,
        reason: `가성비를 묻는 ${quote(shortQ(q!.text))} 질문에서 언급된 제품이에요.`,
      })),
    };
  }

  if (tab === 'hot') {
    const picks = [...(catalog.hot[category] ?? [])]
      .sort((a, b) => b.previousRank! - b.rank - (a.previousRank! - a.rank) || a.rank - b.rank)
      .slice(0, TAB_LIMIT);
    return {
      source: { kind: 'category', category },
      note: '이번 주 GenRank 분야 순위에서 지난주보다 눈에 띄게 오른 제품이에요.',
      empty: picks.length ? undefined : '이번 주에는 크게 오른 제품이 없어요. 다른 탭을 확인해 보세요.',
      items: picks.map((r, i) => ({
        productId: r.productId,
        name: name(r.productId),
        alsoFit: fit.has(r.productId),
        badge: `+${r.previousRank! - r.rank}계단`,
        reason: HOT_REASONS[i] ?? HOT_REASONS[1],
      })),
    };
  }

  // rising
  const picks = [...(catalog.rising[category] ?? [])].sort((a, b) => a.rank - b.rank).slice(0, TAB_LIMIT);
  return {
    source: { kind: 'category', category },
    note: '이번 주 GenRank 분야 순위 50위 안에 새로 들어온 제품이에요. 출시된 지 오래된 제품도 있어요.',
    empty: picks.length ? undefined : '이번 주에는 새로 들어온 제품이 없어요.',
    items: picks.map((r) => ({
      productId: r.productId,
      name: name(r.productId),
      alsoFit: fit.has(r.productId),
      badge: '새로 진입',
      reason:
        r.previousRank == null
          ? '이번 주에 새로 들어왔어요.'
          : '지난주엔 50위 밖이었고, 이번 주 50위 안에 들었어요.',
    })),
  };
}

/** 순위 목록에서 핫한/새로 뜬 후보를 고릅니다. sync와 테스트가 함께 씁니다. */
export function splitRankings(rows: { productId: string; rank: number; previousRank: number | null }[]) {
  const hot = rows.filter(
    (r) => r.rank <= 30 && r.previousRank != null && r.previousRank <= 50 && r.previousRank - r.rank >= 2,
  );
  const rising = rows.filter((r) => r.rank <= 50 && (r.previousRank == null || r.previousRank > 50));
  return { hot, rising };
}
