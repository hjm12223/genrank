'use client';
/**
 * 'AI 말대로 샀더라면': AI가 맨 먼저 꼽은 제품을 8주 동안 매번 샀다면 쌓였을 제품을 선반에 놓습니다.
 * 놓인 것을 누르면 이번 주 답과 견준 판정이 그 자리에서 열립니다. 첫 모습은 서버에서도 그려 첫 HTML에 들어갑니다.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import rawCatalog from '@/data/catalog.json';
import { addOwned, checkPurchase, customId } from '@/lib/check';
import { categoryLabel, questionCategory } from '@/lib/config';
import { ais, findRun, follow, followed, questions, summary, toProduct, unitOf } from '@/lib/followed';
import { genrankQuestionUrl } from '@/lib/genrank-links';
import { josa } from '@/lib/josa';
import { shortDate } from '@/lib/later';
import { shortQ } from '@/lib/recommend';
import { useSaved } from '@/lib/storage';
import type { Candidate } from '@/lib/check';
import type { Catalog } from '@/lib/types';
import { Coats } from '../Coats';
import { Cutout, cutoutRatio } from './Cutout';

const catalog = rawCatalog as Catalog;
export type Pick = { slug: string; ai: string };
const ask = (slug: string) => shortQ(catalog.questions[slug]?.text ?? slug);

/** 이름표에 적을 짧은 이름. 앞 낱말이 같은 것이 또 있으면 한 낱말을 더 적습니다. */
const tag = (name: string, all: string[]) => {
  const w = name.split(/\s+/);
  return all.filter((n) => n.split(/\s+/)[0] === w[0]).length > 1 ? w.slice(0, 2).join(' ') : w[0];
};

export function Followed({ start, other, page }: { start: Pick; /** 늘 같은 제품만 나온 반대 예 */ other?: Pick; /** 질문별 주소에서 열렸는지 */ page?: boolean }) {
  const [at, setAt] = useState(start);
  const [open, setOpen] = useState<string | null>(null);
  const [saved, setSaved] = useSaved();
  const [sent, setSent] = useState('');
  const answer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!page) return;
    const ai = new URLSearchParams(window.location.hash.slice(1)).get('ai');
    if (ai && ais.includes(ai)) setAt((p) => ({ ...p, ai }));
  }, [page]);
  useEffect(() => {
    const box = open && answer.current?.getBoundingClientRect();
    if (box && box.bottom > window.innerHeight)
      answer.current!.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [open]);

  const run = findRun(at.slug, at.ai);
  if (!run) return null;
  const { steps, bought } = follow(run);
  const category = questionCategory(at.slug);
  const label = categoryLabel(category);
  const unit = unitOf(category);
  const names = bought.map((b) => b.name);
  const have = steps.filter((s) => s.kind === 'have').length;
  const lost = steps.filter((s) => s.kind === 'unknown').length;
  const now = steps.at(-1)!;
  const to = (next: Partial<Pick>) => {
    setAt((p) => ({ ...p, ...next }));
    setOpen(null);
    setSent('');
  };
  const share = async () => {
    const url = `${window.location.origin}/if/${at.slug}#ai=${encodeURIComponent(at.ai)}`;
    const text = `‘${ask(at.slug)}’에 ${at.ai}가 맨 먼저 꼽은 제품을 8주 동안 샀다면 ${label} ${bought.length}${unit}`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(url);
        setSent('주소를 복사했어요');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setSent('복사하지 못했어요. 주소창의 주소를 써 주세요');
    }
  };

  /** 이번 주 답에 없는 제품은 누르기 전에도 알 수 있게 합니다 */
  const gone = (name: string) => name !== now.name && !toProduct(catalog, name, category);

  // 4개부터 두 줄로 겹쳐 놓습니다
  const cut = bought.length > 3 ? Math.floor(bought.length / 2) : 0;
  const rows = [bought.slice(0, cut), bought.slice(cut)].filter((r) => r.length);

  const mine = open ? toProduct(catalog, open, category) : undefined;
  const next = now.name ? toProduct(catalog, now.name, category) : undefined;
  const candidate: Candidate | null = next ? { productId: next.id, name: next.name, category: next.category } : null;
  const result = mine && candidate && mine.id !== candidate.productId
    ? checkPurchase(catalog, candidate, [{ productId: mine.id, name: mine.name, category: mine.category, status: 'own', savedAt: '' }], null)
    : null;
  const same = !!open && (open === now.name || (!!mine && mine.id === next?.id));
  const keep = () => {
    if (!open) return;
    // 이번 주 목록에 없는 제품은 이름만 저장합니다. 이때 확인기는 비교할 수 없다고 답하고, 다시 볼 날을 정하게 합니다
    const have = mine ? { productId: mine.id, name: mine.name, category } : { productId: customId(category), name: open, category };
    setSaved((prev) => addOwned(prev, have));
    const target = candidate && candidate.productId !== mine?.id ? candidate.productId : null;
    if (target && !page) window.location.hash = `check=${encodeURIComponent(target)}`;
    else if (target) window.location.href = `/#check=${encodeURIComponent(target)}`;
    else setSent('내 화장대에 넣었어요');
  };

  return (
    <section className="fol" aria-label="AI 말대로 샀더라면">
      <div className="fol-say">
        <p>
          AI가 맨 먼저 꼽은 {label}{josa(label, '을', '를')} 8주 동안 매번 샀다면
        </p>
        <p className="fol-n" aria-live="polite">
          <b>{bought.length}</b>
          {unit}
        </p>
      </div>
      <div className="fol-pick">
        <label>
          <span className="sr">어느 AI</span>
          <select value={at.ai} onChange={(e) => to({ ai: e.target.value })}>
            {ais.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr">어떤 질문</span>
          <select
            value={at.slug}
            onChange={(e) => {
              if (page) window.location.href = `/if/${e.target.value}#ai=${encodeURIComponent(at.ai)}`;
              else to({ slug: e.target.value });
            }}
          >
            {questions.map((q) => (
              <option key={q} value={q}>
                {ask(q)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div key={at.slug + at.ai} className={`fol-shelf ${rows.length > 1 ? 'two' : ''}`} style={{ '--ratio': cutoutRatio(category) } as CSSProperties}>
        {rows.map((r, k) => (
          <ul key={k}>
            {r.map((b) => (
              <li key={b.name} style={{ '--i': names.indexOf(b.name) } as CSSProperties}>
                <button aria-pressed={open === b.name} aria-label={`${b.name}, ${shortDate(b.week)} 주에 삼${gone(b.name) ? ', 이번 주 답에는 없음' : ''}. 집에 있어요`} onClick={() => setOpen(open === b.name ? null : b.name)}>
                  <Cutout category={category} sizes="180px" priority />
                  <span className={`fol-tag ${gone(b.name) ? 'gone' : ''}`}>
                    <b>{tag(b.name, names)}</b>
                    {shortDate(b.week)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
      </div>

      {open ? (
        <div className={`fol-answer ${result?.verdict ?? 'unsure'}`} ref={answer} role="status">
          {result && now.name ? (
            <>
              <p className="fol-verdict">{result.title}</p>
              <p>
                <b>{open}</b> 제품이 집에 있다면, 이번 주에 {at.ai}가 맨 먼저 꼽은 <b>{now.name}</b> 제품을 살지에 대한 답이에요.
              </p>
              {result.evidence?.both != null && <Coats evidence={result.evidence} />}
              {result.verdict === 'unsure' && <p>{result.body}</p>}
              {mine!.name !== open && <p className="fol-as">이번 주 답에는 이름이 거의 같은 ‘{mine!.name}’ 제품이 있어, 그 제품으로 견줬어요.</p>}
            </>
          ) : (
            <>
              <p className="fol-verdict">{same ? '있는 것부터 쓰기' : '아직 비교할 수 없어요'}</p>
              <p>
                {same
                  ? `이번 주에도 ${at.ai}가 맨 먼저 꼽은 제품이 바로 이거예요. 집에 있다면 새로 살 것이 없어요.`
                  : !now.name
                    ? `이번 주에 ${at.ai}가 맨 먼저 꼽은 ${label} 제품을 확인하지 못했어요. 살 제품을 직접 찾아 견줘 보세요.`
                    : !next
                      ? `이번 주에 맨 먼저 꼽힌 ‘${now.name}’ 제품은 견줄 만큼 AI 답이 모이지 않았어요. 살 제품을 직접 찾아 견줘 보세요.`
                      : `${open} 제품은 지난 답에는 있었지만 이번 주 답에는 없어요. 같은 질문의 답이었던 것은 맞지만 지금은 견줄 근거가 모자라요. 집에 있다면 다 쓸 무렵에 다시 물어보세요.`}
              </p>
            </>
          )}
          <button className="btn primary" onClick={keep}>
            {candidate && !same ? '이거 있어요. 언제 다시 볼지 정하기' : '이거 있어요. 내 화장대에 넣기'}
          </button>
        </div>
      ) : (
        <p className="fol-hint">{bought.length > 1 ? '이 중에 집에 있는 게 있나요? 눌러 보세요.' : lost ? '확인된 주에는 모두 같은 제품이었어요.' : '8주 내내 같은 제품이었어요. 더 살 것이 없어요.'}</p>
      )}

      <p className="fol-note">
        {names.some(gone) && '흐린 이름표는 이번 주 답에 없는 제품이에요. '}
        {have > 0 && `${have}번은 이미 산 제품이라 더하지 않았어요. `}
        {lost > 0 && `${lost}번은 맨 먼저 꼽은 ${label} 제품을 확인하지 못해 뺐어요. `}
        AI와 질문 {summary.runs}가지를 모두 세면 평균 {summary.average.toFixed(1)}개예요.{' '}
        {other && (at.slug !== other.slug || at.ai !== other.ai) && (
          <button onClick={() => to(other)}>8주 내내 1개였던 질문 보기</button>
        )}
        {other && at.slug === other.slug && at.ai === other.ai && <button onClick={() => to(start)}>처음 질문으로</button>}
      </p>
      <details className="fol-more">
        <summary>주마다 무엇을 꼽았나, 어떻게 셌나</summary>
        <ol>
          {steps.map((s) => (
            <li key={s.week}>
              <span>{shortDate(s.week)}</span>
              {s.kind === 'unknown' ? '맨 먼저 꼽은 제품을 확인하지 못함' : `${s.name}${s.kind === 'have' ? ' (이미 있음)' : ''}`}
            </li>
          ))}
        </ol>
        <p>
          실제 구매 기록이 아니라, GenRank.com이 매주 같은 AI에게 같은 질문을 해서 모은 답으로 해 본 가정이에요. 이름이 거의 같은 제품은 다시 사지 않은 것으로 셌어요. AI 답은 물을 때마다 달라질 수 있어 바뀐 이유까지는 알 수 없고, 제품이 나쁘다거나 AI가 틀렸다는 뜻도 아니에요. 사진은 종류를 나타내는 그림이에요.
        </p>
      </details>
      <p className="fol-src">
        <a href={genrankQuestionUrl(at.slug)} target="_blank" rel="noopener">
          GenRank.com 질문
        </a>
        <span>
          {shortDate(followed.weeks[0])}~{shortDate(followed.weeks.at(-1)!)} 주 측정
        </span>
        <button onClick={share}>이 결과 공유</button>
        <span role="status">{sent}</span>
      </p>
    </section>
  );
}
