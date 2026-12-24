/** 판정의 근거: 꼽은 AI 수와 답변 원문. 서버(첫 화면, 질문 페이지)와 브라우저(사기 전 확인)가 함께 씁니다. */
import type { CSSProperties } from 'react';
import rawCatalog from '@/data/catalog.json';
import type { CheckResult } from '@/lib/check';
import { pickQuotes, type QuoteLine } from '@/lib/quotes';
import type { Catalog, QuoteFile } from '@/lib/types';

const catalog = rawCatalog as Catalog;
export const aiName = (m: number) => catalog.models?.[m] ?? 'AI';

function Count({ name, n, total }: { name: string; n: number; total: number }) {
  return (
    <div className="chk-count">
      <span className="chk-count-name">{name}</span>
      <span className="chk-dots" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < n ? 'on' : ''} style={{ '--i': i } as CSSProperties} />
        ))}
      </span>
      {/* 질문마다 상위 15개만 받아 두므로, 목록에 없으면 0곳이 아니라 '2곳 미만'이라고 말합니다 */}
      <b>{n ? `AI ${total}곳 중 ${n}곳` : 'AI 2곳 미만'}</b>
    </div>
  );
}

export function Counts({ item, own, evidence }: { item?: string; own?: string; evidence: Pick<NonNullable<CheckResult['evidence']>, 'aiTotal' | 'candidate' | 'own' | 'both'> }) {
  return (
    <>
      {item && <Count name={`살 것: ${item}`} n={evidence.candidate} total={evidence.aiTotal} />}
      {evidence.own != null && own && <Count name={`가진 것: ${own}`} n={evidence.own} total={evidence.aiTotal} />}
      {evidence.both != null && (
        <p className="chk-both">
          {evidence.both > 0 ? (
            <>
              둘 다 꼽은 AI <b>{evidence.both}곳</b>
            </>
          ) : (
            '같은 질문의 답이지만, 한 AI가 둘을 함께 꼽지는 않았어요.'
          )}
        </p>
      )}
    </>
  );
}

/** 판단에 쓴 질문과 꼽은 AI 수. 쓰임이 다르다고 본 때는 두 제품이 꼽힌 질문을 따로 보여 줍니다. */
export function Evidence({ item, result }: { item: string; result: CheckResult }) {
  const { evidence, ownEvidence, own } = result;
  if (!evidence) return null;
  return (
    <>
      <p className="chk-asked">‘{evidence.text}’</p>
      <Counts item={item} own={ownEvidence ? undefined : own?.name} evidence={evidence} />
      {ownEvidence && own && (
        <>
          <p className="chk-asked">‘{ownEvidence.text}’</p>
          <Counts own={own.name} evidence={{ aiTotal: ownEvidence.aiTotal, candidate: 0, own: ownEvidence.aiCount, both: null }} />
        </>
      )}
    </>
  );
}

export function Quote({ line, name }: { line: QuoteLine; name?: string }) {
  if (!line.q)
    return (
      <p className="quote-none">
        {aiName(line.m)}도 {name ? `${name} 제품을` : '이 제품을'} 꼽았지만, 문장을 자동으로 찾지 못했어요.
      </p>
    );
  return (
    <figure className="quote">
      <blockquote>“{line.q}”</blockquote>
      <figcaption>
        <b>{aiName(line.m)}</b>
        {name && <span>{name}</span>}
        {line.rank && <span>답에서 {line.rank}번째 제품</span>}
        {line.shared && <span>다른 제품과 함께 말한 문장</span>}
      </figcaption>
    </figure>
  );
}

/** 살 것과 가진 것마다 한 문장씩, 나머지는 접어 둡니다. */
export function QuoteList({ file, items, folded = true }: { file: QuoteFile; items: { productId: string; name: string }[]; folded?: boolean }) {
  const { lead, rest } = pickQuotes(file, items.map((i) => i.productId));
  /** 제품이 하나뿐이면 이름을 되풀이하지 않습니다 */
  const nameOf = (id: string) => (items.length > 1 ? items.find((i) => i.productId === id)?.name : undefined);
  if (!lead.length) return <p className="quote-none">이 제품을 말한 문장을 자동으로 찾지 못했어요. 전체 답은 GenRank.com 질문에서 볼 수 있어요.</p>;
  return (
    <div className="quotes">
      <p className="quotes-title">AI가 실제로 한 말</p>
      {lead.map((l) => (
        <Quote key={l.productId + l.m} line={l} name={nameOf(l.productId)} />
      ))}
      {folded && rest.length > 0 && (
        <details>
          <summary>나머지 답 {rest.length}개 보기</summary>
          {rest.map((l) => (
            <Quote key={l.productId + l.m} line={l} name={nameOf(l.productId)} />
          ))}
        </details>
      )}
    </div>
  );
}
