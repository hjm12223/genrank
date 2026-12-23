/**
 * 첫 화면(/). 무엇을 하는 서비스인지, 어떻게 쓰는지, 이번 주 데이터에서 무엇을 찾았는지를 보여 주고 /vanity로 보냅니다.
 * 글과 데이터는 모두 서버에서 그려 첫 HTML에 들어갑니다. 움직임은 ./Motion.tsx, ./Overlap.tsx, landing.css에 있습니다.
 */
import { ArrowRight, CalendarCheck, ListChecks, ShareNetwork } from '@phosphor-icons/react/ssr';
import { CATEGORIES, CONCERN_LABEL, SKIN_LABEL } from '@/lib/config';
import { genrankQuestionUrl, GENRANK_SITE } from '@/lib/genrank-links';
import { SAMPLE_PROFILE, checkSamples, demoSaved, overlapStory, questionCount, totalProducts, totalQuestions } from '@/lib/landing';
import { weekText } from '@/lib/week';
import { josa } from '@/lib/josa';
import { Headline, HeroTitle, VanityVisual, LandingMotion, Reveal, Seen, StepsScroller } from './Motion';
import { Lineup } from './Lineup';
import { OverlapStage } from './Overlap';
import { Spin3D, SpinCanvasMount } from './Spin3D';
import { HomeChecker } from '../Checker';
import { Counts, QuoteList } from '../Quotes';

export default function Landing() {
  const overlap = overlapStory();
  const examples = checkSamples();
  const first = examples[0];

  return (
    <LandingMotion>
      <div className="landing">
        <header className="l-nav">
          <a href="/" className="l-brand" aria-label="내 화장대 처음 화면">
            내 화장대
          </a>
          <nav aria-label="이 페이지">
            <a href="#overlap">이번 주 발견</a>
            <a href="#how">쓰는 법</a>
          </nav>
          <a className="l-cta small" href="/vanity">
            화장대 열기
          </a>
        </header>

        <main>
          {/* 히어로 */}
          <section className="l-hero">
            <div className="l-hero-copy">
              <HeroTitle lines={['이 화장품,', <em key="q">사도 될까요?</em>]} />
              <p className="l-hero-sub">집에 있는 것과 먼저 비교해 보세요. 살 제품과 가진 제품을 고르면 겹치는지, 사도 되는지 답해요. 근거가 모자라면 모른다고 말해요. 출처는 GenRank.com이 AI 6곳에서 모은 이번 주 답이에요.</p>
              <Lineup />
            </div>
            <section className="l-check" aria-label="사기 전에 확인하기">
              <HomeChecker
                example={
                  first?.result.evidence && (
                    <div className={`chk-sample ${first.result.verdict}`}>
                      <p className="chk-sample-tag">예시</p>
                      <p className="chk-sample-title">{first.result.title}</p>
                      <Counts item={first.item.name} own={first.own.name} evidence={first.result.evidence} />
                      <p className="chk-sample-q">
                        둘 다 ‘{first.result.evidence.text}’의 답이에요. <a href="#overlap">AI가 한 말 보기</a>
                      </p>
                    </div>
                  )
                }
              />
            </section>
          </section>

          {/* 이번 주 발견: 두 번째로 사면 겹치기 쉬운 종류 */}
          {overlap && (
            <section id="overlap" className="l-section" aria-labelledby="overlap-title">
              <div>
                <Headline id="overlap-title" className="l-h2">
                  집에 {overlap.top.label}{josa(overlap.top.label, '이', '가')} 있다면, 또 사도 비슷할 수 있어요
                </Headline>
                <p className="l-lead">
                  이번 주 AI 2곳 이상이 추천한 {overlap.top.label}{josa(overlap.top.label, '을', '를')} 두 개씩 비교해 보니, {overlap.top.pairs}쌍 중 {overlap.top.shared}쌍이 같은 질문에서 추천된 제품이었어요.{' '}
                  반면 {overlap.low.label}{josa(overlap.low.label, '은', '는')} {overlap.low.pairs}쌍 중 {overlap.low.shared}쌍뿐이라, 하나 더 사도 쓰임이 다를 때가 많아요.
                </p>
              </div>
              <div className="l-overlap">
                <OverlapStage
                  lead={overlap.top.category}
                  rows={overlap.rows.map(({ category, label, pairs, shared, ratio }) => ({ category, label, pairs, shared, ratio }))}
                />
                <div className="l-examples">
                  <h3>그래서 이렇게 답해요</h3>
                  {examples.map((x) => (
                    <article key={x.item.productId + x.own.productId} className={`l-example ${x.result.verdict}`}>
                      <p className="l-example-title">{x.result.title}</p>
                      <p>
                        가진 것 <strong>{x.own.name}</strong>
                        <br />
                        살 것 <strong>{x.item.name}</strong>
                      </p>
                      <p>{x.result.body}</p>
                      {x.result.evidence && (
                        <Seen className="l-example-counts">
                          <Counts item={x.item.name} own={x.own.name} evidence={x.result.evidence} />
                        </Seen>
                      )}
                      <QuoteList file={x.quotes} items={x.quoted} folded={false} />
                      {x.result.evidence && (
                        <p className="l-example-src">
                          <a href={`/q/${x.result.evidence.slug}`}>AI 답 모아 보기</a>,{' '}
                          <a href={genrankQuestionUrl(x.result.evidence.slug)} target="_blank" rel="noopener">
                            GenRank.com 질문
                          </a>
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </div>
              <p className="l-note">
                {weekText}, 출처{' '}
                <a href={GENRANK_SITE} target="_blank" rel="noopener">
                  GenRank.com
                </a>
                . GenRank 답변으로 이 서비스가 직접 계산했어요. 종류마다 질문이 2~4개라 질문이 적은 종류는 비율이 높게 나올 수 있고, 아이는 마스카라 질문만 있어요.
              </p>
            </section>
          )}

          {/* 쓰는 법 */}
          <section id="how" className="l-section">
            <div>
              <Headline className="l-h2">세 단계면 답이 나와요</Headline>
            </div>
            <StepsScroller
              steps={[
                {
                  img: '/landing/step-shelf.webp',
                  alt: '‘선크림’으로 찾은 제품 목록',
                  title: '1. 살 제품을 골라요',
                  body: '제품이나 브랜드 이름으로 찾아요. 이번 주 AI 답에 없는 제품은 종류만 골라도 돼요.',
                },
                {
                  img: '/landing/step-tray.webp',
                  alt: '살 선크림을 고른 뒤, 가진 선크림을 고르는 화면',
                  title: '2. 가진 제품을 알려 줘요',
                  body: '같은 종류로 가진 것만 물어요. 한 번 넣으면 저장돼서 다음에는 살 제품만 고르면 돼요.',
                },
                {
                  img: '/landing/step-mirror.webp',
                  alt: '두 선크림이 겹쳐 ‘있는 것부터 쓰기’로 답한 화면',
                  title: '3. 답과 근거를 봐요',
                  body: '있는 것부터 쓸지, 사도 될지 알려 주고, AI가 두 제품을 어떻게 다르게 말했는지 원문과 함께 보여 줘요.',
                },
              ]}
            />
          </section>

          {/* 3D 화장대 */}
          <section className="l-section l-stage" aria-labelledby="stage-title">
            <div>
              <Headline id="stage-title" className="l-h2">
                가진 화장품을 올려 두면, 다음엔 바로 비교돼요
              </Headline>
              <p className="l-lead">가진 것과 살 것이 화장대 위에 놓여요. 가입 없이 이 브라우저에만 저장해요.</p>
            </div>
            <VanityVisual saved={demoSaved()} chips={[`${SKIN_LABEL[SAMPLE_PROFILE.skin]} 피부`, `${CONCERN_LABEL[SAMPLE_PROFILE.concern]} 고민`]} />
          </section>

          {/* 종류별 선반 */}
          <section id="shelf" className="l-section" aria-labelledby="shelf-title">
            <div>
              <Headline id="shelf-title" className="l-h2">
                사도 된다면, 종류별로 찾아보세요
              </Headline>
              <p className="l-lead">
                GenRank.com이 AI 6곳에 물은 질문 {totalQuestions}개와 분야 순위에서 제품 {totalProducts}개를 모았어요. 제품마다 가진 것과 비교한 답이 붙어요.
              </p>
            </div>
            <ul className="l-shelf">
              {CATEGORIES.map((c, i) => (
                <Reveal as="li" key={c.id} delay={i * 0.05}>
                  <a href={`/c/${c.id}`} className="l-shelf-item">
                    <Spin3D category={c.id} src={`/landing/product-${c.id}.webp`} alt="" width={640} height={800} sizes="140px" />
                    <span className="l-shelf-name">{c.label}</span>
                    <span className="l-shelf-n">질문 {questionCount(c.id)}개</span>
                  </a>
                </Reveal>
              ))}
            </ul>
          </section>

          {/* 담은 다음 */}
          <section className="l-section l-after" aria-labelledby="after-title">
            <div>
              <Headline id="after-title" className="l-h2">
                화장대에 올려 둔 다음에는
              </Headline>
            </div>
            <ul className="l-after-list">
              <Reveal as="li">
                <CalendarCheck size={28} weight="light" aria-hidden />
                <div>
                  <h3>개봉일을 넣으면 남은 기간까지</h3>
                  <p>언제까지 쓸 수 있는지 계산해 달력에 넣어 드려요. 기간이 지난 제품은 가진 것으로 세지 않아서, 답도 ‘사도 돼요’로 바뀌어요.</p>
                </div>
              </Reveal>
              <Reveal as="li" delay={0.08}>
                <ListChecks size={28} weight="light" aria-hidden />
                <div>
                  <h3>아침, 저녁 루틴 순서로</h3>
                  <p>담은 제품을 클렌징부터 선크림까지 바르는 순서로 놓고, 빠진 단계를 찾아요.</p>
                </div>
              </Reveal>
              <Reveal as="li" delay={0.16}>
                <ShareNetwork size={28} weight="light" aria-hidden />
                <div>
                  <h3>링크 하나로 공유</h3>
                  <p>내 화장대를 친구에게 보내면, 받은 사람이 마음에 드는 제품만 골라 담아요. 가입은 필요 없어요.</p>
                </div>
              </Reveal>
            </ul>
          </section>

          {/* 마지막 */}
          <section className="l-final">
            <Reveal>
              <h2>
                장바구니에 담기 전에,
                <br />
                한 번만 확인하세요
              </h2>
              <a className="l-cta big" href="/vanity">
                살 제품 확인하기 <ArrowRight size={20} weight="bold" aria-hidden />
              </a>
            </Reveal>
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
