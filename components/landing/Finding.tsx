/** 이번 주 발견: AI 몇 곳이 꼽았는지에 따라, 다음 주에도 추천에 남는 비율이 얼마나 다른지. 수는 data/stay.json에서 읽습니다. */
import type { CSSProperties } from 'react';
import rawCatalog from '@/data/catalog.json';
import { MIN_AI } from '@/lib/config';
import { genrankQuestionUrl, GENRANK_SITE } from '@/lib/genrank-links';
import { shortDate } from '@/lib/later';
import { shortQ } from '@/lib/recommend';
import { percent, seen, stay, weekly } from '@/lib/stay';
import type { Catalog } from '@/lib/types';
import { WeekCells } from '../Weeks';
import { Cutout } from './Cutout';
import { Seen } from './Motion';

const catalog = rawCatalog as Catalog;

/** 이번 주에 꼽힌 제품 가운데 가장 꾸준한 것과 가장 자주 들고 난 것 */
function twoRecords() {
  const rows = Object.values(catalog.questions).flatMap((q) =>
    q.items.flatMap(({ productId }) => {
      const weeks = weekly(q.slug, productId);
      if (!weeks || weeks.includes(null) || !weeks.at(-1)) return [];
      const n = weeks as number[];
      return [{ q, product: catalog.products[productId], weeks: n, sum: n.reduce((a, b) => a + b, 0), turns: n.filter((x, i) => i && !x !== !n[i - 1]).length }];
    }),
  );
  const steady = rows.filter((r) => Math.min(...r.weeks) >= MIN_AI).sort((a, b) => Math.min(...b.weeks) - Math.min(...a.weeks) || b.sum - a.sum)[0];
  const flicker = rows.filter((r) => Math.max(...r.weeks) === 1).sort((a, b) => b.turns - a.turns || a.product.name.localeCompare(b.product.name, 'ko'))[0];
  return steady && flicker ? [steady, flicker] : [];
}

export function Finding() {
  const [one, , three] = stay.next;
  const p = percent(one);
  return (
    <section id="finding" className="l-section" aria-labelledby="finding-title">
      <h2 id="finding-title" className="l-h2">
        AI 1곳만 추천한 화장품은, 다음 주에 {p < 50 ? '절반도 안 남아요' : `${p}%만 남아요`}
      </h2>
      <p className="l-lead">
        같은 질문을 같은 AI에게 8주 동안 다시 물은 기록을 이어 봤어요. 3곳 이상이 꼽은 제품은 {percent(three)}%가 다음 주에도 꼽혔어요. 그래서 {MIN_AI}곳 이상이 꼽은 제품끼리만 ‘겹친다’고 분명히 말해요.
      </p>
      <Seen className="stay">
        {stay.next.map((r, i) => (
          <div key={r.ai} className="stay-row" style={{ '--p': `${100 - percent(r)}%`, '--i': i } as CSSProperties}>
            <p>
              AI {r.ai}곳{r.ai === 3 && ' 이상'}
              <span>이 추천</span>
            </p>
            <div className="stay-art" aria-hidden>
              {['gone', 'left'].map((c) => (
                <div key={c} className={c}>
                  {Array.from({ length: 10 }, (_, k) => (
                    <Cutout key={k} category="lip" sizes="60px" />
                  ))}
                </div>
              ))}
            </div>
            <p className="stay-n">
              <b>{percent(r)}%</b>
              <small>
                {r.from.toLocaleString()}번 중 {r.stayed.toLocaleString()}번 남음
              </small>
            </p>
          </div>
        ))}
      </Seen>
      <div className="stay-two">
        {twoRecords().map((r, i) => (
          <article key={r.product.id}>
            <h3>{i ? '들고 나는 추천' : '꾸준한 추천'}</h3>
            <p>
              <strong>{r.product.name}</strong>
              <br />‘{shortQ(r.q.text)}’에서 8번 중 {seen(r.weeks).hit}번
            </p>
            <WeekCells weeks={r.weeks} />
            <p className="l-example-src">
              <a href={`/q/${r.q.slug}`}>AI 답 모아 보기</a>{' '}
              <a href={genrankQuestionUrl(r.q.slug)} target="_blank" rel="noopener">
                GenRank.com 질문
              </a>
            </p>
          </article>
        ))}
      </div>
      <p className="l-note">
        출처{' '}
        <a href={GENRANK_SITE} target="_blank" rel="noopener">
          GenRank.com
        </a>
        , {shortDate(stay.weeks[0])} 주부터 {shortDate(stay.weeks.at(-1)!)} 주까지 8번 측정, 질문 {Object.keys(catalog.questions).length}개. 8번 모두 잰 AI {stay.models.length}곳만 이 서비스가 직접 셌어요. 다음 주에 한 곳이라도 다시 꼽으면 남은 것으로 봐요. 이름 표기가 바뀐 제품은 사라진 것으로 셀 수
        있어서 실제로는 조금 더 남았을 수 있어요. 남는다고 더 좋은 제품이라는 뜻은 아니에요.
      </p>
    </section>
  );
}
