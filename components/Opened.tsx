'use client';
/** 가진 제품의 개봉일과 남은 기간, 달력에 넣기. 계산은 lib/usage.ts에 있습니다. */
import { useEffect, useId, useRef, useState } from 'react';
import { CalendarPlus } from '@phosphor-icons/react';
import { MONTH_OPTIONS, dateText, defaultMonths, googleCalendarUrl, icsFor, parseYmd, todayLocal, usage, usageText } from '@/lib/usage';
import type { SavedItem } from '@/lib/types';

type Patch = Pick<SavedItem, 'openedAt' | 'months'>;

export function saveFile(name: string, ics: string) {
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.replace(/[\\/:*?"<>|]/g, ' ')}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000); // 바로 지우면 저장이 끊기는 브라우저가 있음
}

export function Opened({ item, onChange }: { item: SavedItem; onChange: (patch: Patch) => void }) {
  const id = useId();
  const today = todayLocal();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(item.openedAt ?? '');
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  /** 열고 닫을 때 누른 버튼이 사라지므로, 포커스를 새로 나온 칸이나 버튼으로 옮깁니다. */
  const toggle = (next: boolean) => {
    moved.current = true;
    setOpen(next);
  };
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (open ? root.current : root.current?.querySelector<HTMLElement>('[data-open]'))?.focus({ preventScroll: true });
  }, [open]);
  const u = usage(item, today);
  const future = !!parseYmd(draft) && draft > today;

  const pick = (v: string) => {
    setDraft(v);
    if (parseYmd(v) && v <= today) onChange({ openedAt: v, months: item.months });
  };

  if (!open)
    return (
      <div ref={root} className={`opened ${u?.state ?? ''}`}>
        {u ? (
          <>
            <p>
              <b>{usageText(u)}</b> {dateText(u.until)}까지{u.guessed && ' (참고값)'}
            </p>
            <div className="opened-actions">
              {u.state !== 'over' && (
                <>
                  <button onClick={() => saveFile(`${item.name} 사용 기간`, icsFor(item, u))}>
                    <CalendarPlus size={15} weight="bold" aria-hidden /> 달력에 넣기
                  </button>
                  <a href={googleCalendarUrl(item, u)} target="_blank" rel="noopener noreferrer" title="제품 이름과 날짜가 구글 캘린더로 전달돼요">
                    구글 캘린더
                  </a>
                </>
              )}
              <button data-open onClick={() => toggle(true)}>개봉일 고치기</button>
            </div>
          </>
        ) : (
          <div className="opened-actions">
            <button data-open onClick={() => toggle(true)} aria-label={`${item.name} 개봉일 넣기`}>
              <CalendarPlus size={15} weight="bold" aria-hidden /> 언제 열었어요? 개봉일 넣기
            </button>
          </div>
        )}
      </div>
    );

  return (
    <div ref={root} tabIndex={-1} className="opened form" role="group" aria-label={`${item.name} 개봉일`}>
      <div className="opened-fields">
        <label htmlFor={`${id}-d`}>
          개봉일
          <input id={`${id}-d`} type="date" max={today} value={draft} onChange={(e) => pick(e.target.value)} />
        </label>
        <button onClick={() => pick(today)}>오늘 열었어요</button>
        <label htmlFor={`${id}-m`}>
          용기에 적힌 기간
          <select
            id={`${id}-m`}
            value={item.months ?? ''}
            onChange={(e) => onChange({ openedAt: item.openedAt, months: e.target.value ? Number(e.target.value) : undefined })}
          >
            <option value="">모르겠어요 (참고값 {defaultMonths(item)}개월)</option>
            {MONTH_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}개월 ({m}M)
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={future ? 'opened-error' : 'opened-hint'} role={future ? 'alert' : undefined}>
        {future ? '오늘보다 뒤의 날짜는 넣을 수 없어요.' : '뚜껑 열린 용기 그림 옆의 숫자(12M이면 12개월)를 골라 주세요. 포장에 적힌 사용기한이 더 빠르면 그 날짜를 따르세요.'}
      </p>
      <div className="opened-actions">
        <button className="done" onClick={() => toggle(false)}>
          다 됐어요
        </button>
        {item.openedAt && (
          <button
            onClick={() => {
              setDraft('');
              onChange({ openedAt: undefined, months: undefined });
              toggle(false);
            }}
          >
            개봉일 지우기
          </button>
        )}
      </div>
    </div>
  );
}
