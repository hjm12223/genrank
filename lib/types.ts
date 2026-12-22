export type Category = 'cleansing' | 'toner' | 'serum' | 'cream' | 'sun' | 'base' | 'eye' | 'lip';

export type Skin = 'dry' | 'oily' | 'sens';
export type Concern = 'water' | 'pore' | 'spot' | 'firm' | 'calm';
export type First = 'fit' | 'value';

export type Profile = { skin: Skin; concern: Concern; first: First };

export type Product = { id: string; name: string; category: Category; /** GenRank 엔티티 slug */ slug?: string };

export type QuestionPick = {
  slug: string;
  text: string;
  items: { productId: string; aiCount: number; aiTotal: number; mentions4w: number }[];
};

export type RankPick = { productId: string; rank: number; previousRank: number | null };

export type Catalog = {
  weekStart: string;
  /** true면 화면 확인용 가짜 데이터입니다. npm run sync로 바꿉니다. */
  sample?: boolean;
  products: Record<string, Product>;
  questions: Record<string, QuestionPick>;
  hot: Record<Category, RankPick[]>;
  rising: Record<Category, RankPick[]>;
  /** 이번 주 데이터에서 찾은 발견 (sync가 전체 답변으로 계산) */
  discoveries?: Record<Category, Discovery[]>;
  /** 분야 순위 100위 안에 있는 제품의 이번 주 순위 (비교 화면용) */
  ranks?: Record<string, { rank: number; previousRank: number | null }>;
};

export type SavedItem = {
  productId: string;
  name: string;
  category: Category;
  status: 'want' | 'own';
  savedAt: string;
};

export type Tab = 'fit' | 'hot' | 'rising' | 'value';

/** 이 서비스가 아니면 알기 어려운 사실. 문장은 lib/discoveries.ts가 만듭니다. */
export type Discovery =
  | {
      /** 한 질문에서는 AI 여럿이 꼽았는데, 같은 종류의 다른 질문에서는 어느 AI도 언급하지 않은 제품 */
      kind: 'split';
      productId: string;
      a: { slug: string; aiCount: number; aiTotal: number };
      b: { slug: string; aiTotal: number };
    }
  | {
      /** 분야 순위 100위 안에는 없는데 질문 답변에서는 AI 여럿이 꼽은 제품 */
      kind: 'hidden';
      productId: string;
      q: { slug: string; aiCount: number; aiTotal: number };
    }
  | {
      /** 이 종류의 질문 여러 개에서 고르게 꼽힌 제품 */
      kind: 'broad';
      productId: string;
      hits: number;
      total: number;
      slugs: string[];
    };
