'use client';
/** '있는 것부터 쓰기' 다음에 할 일: 다시 볼 날을 정해 두면, 그날 새 측정으로 다시 답합니다. 계산은 lib/later.ts에 있습니다. */
import { useEffect, useId, useRef, useState } from 'react';
import { CalendarPlus, HourglassMedium } from '@phosphor-icons/react';
import { OPENED_ABOUT, laterGoogleUrl, laterIcs, nextMeasure, planLater, roughly, shortDate, type Left } from '@/lib/later';
import { percent, rateFor } from '@/lib/stay';
import { addDays, daysBetween, parseYmd, usage } from '@/lib/usage';
import type { CheckResult } from '@/lib/check';
import type { Later } from '@/lib/types';
import { saveFile } from './Opened';

const LEFT: [Left, string][] = [['little', '거의 다 썼어요'], ['half', '절반쯤'], ['most', '많이 남았어요']];
/** 달력에서 돌아오면 이 제품을 고른 채 엽니다 */
const backUrl = (id: string) => `${window.location.origin}/#check=${encodeURIComponent(id)}`;

type Props = {
  item: Omit<Later, 'due' | 'week' | 'verdict'>;
  result: CheckResult;
  today: string;
  week: string;
  later?: Later;
  onSave: (due: string) => void;
  onCancel: () => void;
  onFinish: () => void;
};

export function Postpone({ item, result, today, week, later, onSave, onCancel, onFinish }: Props) {
  const id = useId();
  const own = result.own;
  const known = own && parseYmd(own.openedAt) && own.openedAt! <= today ? daysBetween(own.openedAt!, today) : null;
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState<number | null>(known);
  const [left, setLeft] = useState<Left | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    root.current?.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true });
    // 창이 줄어들면 확인 문구가 화면 위로 밀려나므로, 안 보일 때만 데려옵니다
    const top = root.current?.getBoundingClientRect().top ?? 0;
    if (top < 80 || top > window.innerHeight * 0.7) root.current?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  const go = (next: boolean) => {
    moved.current = true;
    setOpen(next);
  };

  const days = known ?? used;
  const u = own ? usage(own, today) : null;
  const plan = days !== null && left ? planLater(today, days, left, u && !u.guessed ? u.until : undefined) : null;
  const unsure = result.verdict === 'unsure';
  const due = typed ?? plan?.due ?? (unsure ? nextMeasure(week, today) : addDays(today, 30));
  const valid = !!parseYmd(due) && due > today;
  const rate = result.evidence ? rateFor(result.evidence.slug, item.productId) : null;

  if (later && !open) {
    const isDue = later.due <= today;
    return (
      <div className="later saved" ref={root}>
        <p className="later-title" data-start tabIndex={-1} role="status">
          {isDue ? '다시 볼 날이 됐어요' : `${shortDate(later.due)}에 다시 볼게요`}
        </p>
        {isDue ? (
          <>
            <p>{own ? `가진 ‘${own.name}’ 제품은 다 썼나요?` : '위의 답은 새 측정으로 다시 본 결과예요.'}</p>
            <div className="later-row">
              {own && (
                <button className="btn primary" onClick={onFinish}>
                  다 썼어요
                </button>
              )}
              <button className="btn" onClick={() => go(true)}>
                {own ? '아직 남았어요' : '한 번 더 미루기'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p>그날 이 브라우저로 다시 오면 맨 위에서, 그때의 AI 답으로 다시 알려 드려요. 잊지 않게 달력에도 넣어 두세요.</p>
            <div className="later-row">
              <button className="btn primary" onClick={() => saveFile(`${item.name} 다시 보기`, laterIcs(later, backUrl(item.productId)))}>
                <CalendarPlus size={18} weight="bold" aria-hidden /> 달력에 넣기
              </button>
              <a className="btn" href={laterGoogleUrl(later, backUrl(item.productId))} target="_blank" rel="noopener noreferrer" title="제품 이름과 날짜가 구글 캘린더로 전달돼요">
                구글 캘린더
              </a>
            </div>
            <div className="later-links">
              <button onClick={() => go(true)}>날짜 바꾸기</button>
              <button
                onClick={() => {
                  moved.current = true;
                  onCancel();
                }}
              >
                미루기 취소
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (!open)
    return (
      <div ref={root}>
        <button className="btn primary later-open" data-start onClick={() => go(true)}>
          <HourglassMedium size={18} weight="bold" aria-hidden /> 미루고 다시 볼 날 정하기
        </button>
      </div>
    );

  return (
    <div className="later" ref={root} role="group" aria-labelledby={`${id}-t`}>
      <p className="later-title" id={`${id}-t`} data-start tabIndex={-1}>
        언제 다시 볼까요?
      </p>
      {own && !unsure && (
        <>
          {known === null && (
            <fieldset>
              <legend>가진 제품, 언제 열었어요?</legend>
              {OPENED_ABOUT.map((o) => (
                <button key={o.days} aria-pressed={used === o.days} onClick={() => { setUsed(o.days); setTyped(null); }}>
                  {o.label}
                </button>
              ))}
            </fieldset>
          )}
          <fieldset>
            <legend>얼마나 남았어요?</legend>
            {LEFT.map(([v, label]) => (
              <button key={v} aria-pressed={left === v} onClick={() => { setLeft(v); setTyped(null); }}>
                {label}
              </button>
            ))}
          </fieldset>
        </>
      )}
      <p className="later-plan" aria-live="polite">
        {plan?.empty ? (
          <>
            {plan.capped ? '권장 사용 기간이 먼저 끝나요. ' : '지금 속도라면 '}
            <b>{roughly(plan.empty)}</b>
            {plan.capped ? '까지 쓸 수 있어요.' : '쯤 다 써요.'} 지금 사면 그때까지 뜯지 않고 두게 돼요.
          </>
        ) : plan ? (
          '다 쓸 때를 어림하기에는 아직 일러요. 한 달 뒤에 다시 볼게요.'
        ) : unsure ? (
          '다음 측정이 나올 무렵이에요. AI 답이 더 모이면 비교할 수 있을지도 몰라요.'
        ) : (
          '위의 두 가지를 고르면 다 쓸 무렵에 맞춰 드려요. 날짜를 바로 골라도 돼요.'
        )}
      </p>
      <div className="later-row">
        <label htmlFor={`${id}-d`}>
          <span>다시 볼 날</span>
          <input id={`${id}-d`} type="date" min={addDays(today, 1)} value={due} onChange={(e) => setTyped(e.target.value)} />
        </label>
        <button
          className="btn primary"
          disabled={!valid}
          onClick={() => {
            onSave(due);
            go(false);
          }}
        >
          {valid ? `${shortDate(due)}로 저장` : '내일부터 고를 수 있어요'}
        </button>
      </div>
      {rate && (
        <p className="later-rate">
          {rate.ai === 1
            ? `서둘러 살 이유는 적어요. AI 1곳만 꼽은 제품은 다음 측정에 ${percent(rate)}%만 남았어요. 추천이 이어지는지 보고 정해도 늦지 않아요.`
            : `미뤄도 추천이 금방 바뀌지는 않는 편이에요. AI ${rate.ai}곳${rate.ai === 3 ? ' 이상이' : '이'} 꼽은 제품은 ${percent(rate)}%가 다음 측정에도 꼽혔어요.`}{' '}
          <small>
            ({rate.from.toLocaleString()}번 중 {rate.stayed.toLocaleString()}번, 최근 8번 측정)
          </small>
        </p>
      )}
      <div className="later-links">
        <button onClick={() => go(false)}>닫기</button>
      </div>
    </div>
  );
}
