/** 최근 8번의 측정에서 몇 번 꼽혔는지 보여 주는 칸. 서버와 브라우저가 함께 씁니다. */
import { seen, stay } from '@/lib/stay';
import { shortDate } from '@/lib/later';

export function WeekCells({ weeks, unit = '이 제품을 꼽은' }: { weeks: (number | null)[]; unit?: string }) {
  return (
    <ol className="weeks" aria-label={`${shortDate(stay.weeks[0])} 주부터 ${shortDate(stay.weeks.at(-1)!)} 주까지, 주마다 ${unit} AI 수`}>
      {weeks.map((n, i) => (
        <li key={stay.weeks[i]} className={n ? 'on' : ''} title={`${shortDate(stay.weeks[i])} 주`}>
          {n ?? '-'}
        </li>
      ))}
    </ol>
  );
}

/** 이번 주 판정이 한 번만 나온 것인지: 같은 AI가 두 제품을 함께 꼽은 주 */
export function TogetherRecord({ weeks }: { weeks: (number | null)[] }) {
  const { hit, of } = seen(weeks);
  if (of < 4) return null;
  return (
    <div className="chk-record">
      <p>
        최근 {of}번 측정 중 <b>{hit}번</b>, 같은 AI가 두 제품을 함께 꼽았어요{hit <= 2 && '. 아직은 약한 근거예요'}
      </p>
      <WeekCells weeks={weeks} unit="두 제품을 함께 꼽은" />
      <small>숫자는 함께 꼽은 AI 수예요. 8번 모두 잰 AI {stay.models.length}곳만 세서, 위의 수보다 적을 수 있어요.</small>
    </div>
  );
}
