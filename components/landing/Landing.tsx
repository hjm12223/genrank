/**
 * 첫 화면(/). 무엇을 하는 서비스인지, 어떻게 쓰는지, 이번 주 데이터에서 무엇을 찾았는지를 보여 주고 /vanity로 보냅니다.
 * 글과 데이터는 모두 서버에서 그려 첫 HTML에 들어갑니다. 움직임은 ./Motion.tsx, landing.css에 있습니다.
 */
import type { CSSProperties } from 'react';
import { ArrowRight } from '@phosphor-icons/react/ssr';
import { CATEGORIES, CONCERN_LABEL, SKIN_LABEL } from '@/lib/config';
import { genrankQuestionUrl, GENRANK_SITE } from '@/lib/genrank-links';
import { Logo } from '@/components/Logo';
import { SAMPLE_PROFILE, checkSamples, demoSaved, overlapStory, questionCount, totalProducts, totalQuestions } from '@/lib/landing';
import { weekText } from '@/lib/week';
import { josa } from '@/lib/josa';
import { percent, stay } from '@/lib/stay';
import { VanityVisual, LandingMotion } from './Motion';
import { Finding } from './Finding';
import { Lineup } from './Lineup';
import { Spin3D, SpinCanvasMount } from './Spin3D';
import { HomeChecker } from '../Checker';
import { ExampleCard } from '../ExampleCard';
import { Evidence, QuoteList } from '../Quotes';

export default function Landing() {
  const overlap = overlapStory();
  const examples = checkSamples();
  const first = examples[0];

  return (
    <LandingMotion>
      <div className="landing">
        <header className="l-nav">
          <a href="/" className="l-brand" aria-label="한 겹 처음 화면">
            <Logo />
          </a>
          <nav aria-label="이 페이지">
            <a href="#finding">이번 주 발견</a>
            <a href="#answers">답하는 방법</a>
            <a href="#shelf">종류별로 보기</a>
          </nav>
          <a className="l-cta small" href="/vanity">
            화장대 열기
          </a>
        </header>

        <main>
          {/* 히어로 */}
          <section className="l-hero">
            <div className="l-hero-copy">
              <h1 className="l-hero-title">
                {['이 화장품,', <em key="q">사도 될까요?</em>].map((line, i) => (
                  <span className="l-line" key={i}>
                    <span className="l-line-in" style={{ '--i': i } as CSSProperties}>
                      {line}
                    </span>
                  </span>
                ))}
              </h1>
              <p className="l-hero-sub">집에 있는 것과 먼저 비교해 보세요. AI에게 같은 질문을 했을 때 두 제품이 함께 나오면, 쓰임이 겹친다고 봐요. 겹치면 다 쓸 무렵에 다시 볼 날을 정해 드려요. 출처는 GenRank.com이 AI 6곳에서 모은 이번 주 답이에요.</p>
              <Lineup />
              <a className="l-hero-finding" href="#finding">
                <span>
                  이번 주 발견
                  <strong>AI 1곳만 추천한 화장품은 다음 주에 {percent(stay.next[0])}%만 남았어요</strong>
                </span>
                <ArrowRight size={20} weight="bold" aria-hidden />
              </a>
            </div>
            <section className="l-check" aria-label="사기 전에 확인하기">
              <HomeChecker
                exampleItem={first?.item}
                example={first && <ExampleCard sample={first} />}
              />
            </section>
          </section>

          <Finding />

          {/* 실제 데이터로 나온 세 가지 답. 처음 것만 펼치고 나머지는 접습니다. */}
          <section id="answers" className="l-section" aria-labelledby="answers-title">
            <h2 id="answers-title" className="l-h2">
              그래서 셋 중 하나로 답해요
            </h2>
            <p className="l-lead">
              이번 주 데이터로 실제로 나온 답이에요. 근거가 모자라면 억지로 고르지 않고 비교할 수 없다고 말해요. 성분과 사용감은 비교하지 않아요.
              {overlap && ` 예를 들어 AI 2곳 이상이 추천한 ${overlap.top.label} ${overlap.top.pairs}쌍 가운데 ${overlap.top.shared}쌍이 같은 질문의 답이라 겹치기 쉽고, ${overlap.low.label}${josa(overlap.low.label, '은', '는')} ${overlap.low.pairs}쌍 가운데 ${overlap.low.shared}쌍뿐이에요.`}
            </p>
            <div className="l-answers">
              {examples.map((x, i) => (
                <details key={x.item.productId + x.own.productId} className={`l-example ${x.result.verdict}`} open={i === 0} name="answers">
                  <summary>
                    <span className="l-example-title">{x.result.title}</span>
                    <span>
                      가진 것 <strong>{x.own.name}</strong>, 살 것 <strong>{x.item.name}</strong>
                    </span>
                  </summary>
                  <div className="l-example-body">
                    <div>
                      <p>{x.result.body}</p>
                      {x.result.evidence && (
                        <div className="l-example-counts">
                          <Evidence item={x.item.name} result={x.result} />
                        </div>
                      )}
                    </div>
                    <div>
                      <QuoteList file={x.quotes} items={x.quoted} folded={false} />
                      {x.result.evidence && (
                        <p className="l-example-src">
                          <a href={`/q/${x.result.evidence.slug}`}>AI 답 모아 보기</a>{' '}
                          <a href={genrankQuestionUrl(x.result.evidence.slug)} target="_blank" rel="noopener">
                            GenRank.com 질문
                          </a>
                        </p>
                      )}
                    </div>
                  </div>
                </details>
              ))}
            </div>
            <p className="l-note">
              {weekText}, 출처{' '}
              <a href={GENRANK_SITE} target="_blank" rel="noopener">
                GenRank.com
              </a>
              . GenRank 답변으로 이 서비스가 직접 계산했어요. 종류마다 질문이 2~4개라 질문이 적은 종류는 겹치는 비율이 높게 나올 수 있어요.
            </p>
          </section>

          {/* 3D 화장대 */}
          <section className="l-section l-stage" aria-labelledby="stage-title">
            <div>
              <h2 id="stage-title" className="l-h2">
                가진 화장품을 올려 두면, 다음엔 바로 비교돼요
              </h2>
              <p className="l-lead">가진 것과 살 것이 화장대 위에 놓여요. 가입 없이 이 브라우저에만 저장해요.</p>
            </div>
            <VanityVisual saved={demoSaved()} chips={[`${SKIN_LABEL[SAMPLE_PROFILE.skin]} 피부`, `${CONCERN_LABEL[SAMPLE_PROFILE.concern]} 고민`]} />
          </section>

          {/* 종류별 선반 */}
          <section id="shelf" className="l-section" aria-labelledby="shelf-title">
            <div>
              <h2 id="shelf-title" className="l-h2">
                사도 된다면, 종류별로 찾아보세요
              </h2>
              <p className="l-lead">
                GenRank.com이 AI 6곳에 물은 질문 {totalQuestions}개와 분야 순위에서 제품 {totalProducts}개를 모았어요. 제품마다 가진 것과 비교한 답이 붙어요.
              </p>
            </div>
            <ul className="l-shelf">
              {CATEGORIES.map((c) => (
                <li key={c.id}>
                  <a href={`/c/${c.id}`} className="l-shelf-item">
                    <Spin3D category={c.id} src={`/landing/product-${c.id}.webp`} alt="" width={640} height={800} sizes="140px" />
                    <span className="l-shelf-name">{c.label}</span>
                    <span className="l-shelf-n">질문 {questionCount(c.id)}개</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* 마지막 */}
          <section className="l-final">
            <div>
              <h2>
                장바구니에 담기 전에,
                <br />
                한 번만 확인하세요
              </h2>
              <a className="l-cta big" href="/vanity">
                살 제품 확인하기 <ArrowRight size={20} weight="bold" aria-hidden />
              </a>
            </div>
          </section>
        </main>

        <footer className="l-foot">
          <p>
            출처:{' '}
            <a href={GENRANK_SITE} target="_blank" rel="noopener">
              GenRank.com
            </a>
            , {weekText}. GenRank의 AI 답변 데이터를 바탕으로 이 서비스가 정한 규칙으로 고른 결과이며, GenRank의 공식 추천이 아니에요.
          </p>
          <p className="l-foot-links">
            {CATEGORIES.map((c) => (
              <a key={c.id} href={`/c/${c.id}`}>
                {c.label}
              </a>
            ))}
          </p>
        </footer>
        {/* 예전 공유 링크(/#share=)는 화장대 화면으로 보냅니다 */}
        <script
          dangerouslySetInnerHTML={{ __html: "if(location.hash.indexOf('share=')>-1)location.replace('/vanity'+location.hash);" }}
        />
        <SpinCanvasMount />
      </div>
    </LandingMotion>
  );
}
