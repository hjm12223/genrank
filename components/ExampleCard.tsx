/** 실제 데이터로 만든 판정 예시. 서버에서 그려 첫 화면(/)과 화장대(/vanity)의 첫 HTML에 들어갑니다. */
import type { checkSamples } from '@/lib/landing';
import { weeklyBoth } from '@/lib/stay';
import { Counts } from './Quotes';
import { TogetherRecord } from './Weeks';

export function ExampleCard({ sample }: { sample: ReturnType<typeof checkSamples>[number] }) {
  const { item, own, result } = sample;
  if (!result.evidence) return null;
  const weeks = weeklyBoth(result.evidence.slug, item.productId, own.productId);
  return (
    <div className={`chk-sample ${result.verdict}`}>
      <p className="chk-sample-tag">예시</p>
      <p className="chk-sample-title">{result.title}</p>
      <Counts item={item.name} own={own.name} evidence={result.evidence} />
      <p className="chk-sample-q">
        둘 다 ‘{result.evidence.text}’의 답이에요. <a href="/#answers">AI가 한 말 보기</a>
      </p>
      {weeks && <TogetherRecord weeks={weeks} />}
      <p className="chk-sample-next">다음 할 일: 가진 것을 다 쓸 무렵으로 다시 볼 날 정하기</p>
    </div>
  );
}
