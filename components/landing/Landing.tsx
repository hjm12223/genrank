/**
 * 첫 화면(/). 무엇을 하는 서비스인지, 어떻게 쓰는지, 이번 주 데이터에서 무엇을 찾았는지를 보여 주고 /vanity로 보냅니다.
 * 글과 데이터는 모두 서버에서 그려 첫 HTML에 들어갑니다. 움직임은 ./Motion.tsx에만 있습니다.
 */
import Image from 'next/image';
import { ArrowRight, ArrowsLeftRight, ListChecks, ShareNetwork } from '@phosphor-icons/react/ssr';
import { CATEGORIES, CONCERN_LABEL, SKIN_LABEL, categoryLabel } from '@/lib/config';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl, GENRANK_SITE } from '@/lib/genrank-links';
import { SAMPLE_PROFILE, demoSaved, questionCount, splitStory, tabSamples, totalProducts, totalQuestions, weeklyNames } from '@/lib/landing';
import { weekText } from '@/lib/week';
import { josa } from '@/lib/josa';
import { AiDots, HeroTitle, HeroVisual, LandingMotion, Reveal, StepsScroller } from './Motion';
import { Spin3D, SpinCanvasMount } from './Spin3D';

const TAB_LINE: Record<string, string> = {
  fit: '내 피부 타입과 고민에 맞는 질문에서 AI 2곳 이상이 꼽은 제품',
  hot: '이번 주 분야 순위에서 2계단 넘게 오른 제품',
  rising: '이번 주 처음 50위 안에 들어온 제품',
  value: '가성비를 묻는 질문에서 AI 2곳 이상이 꼽은 제품',
};

export default function Landing() {
  const names = weeklyNames();
  const story = splitStory();
  const sample = tabSamples();

  return (
    <LandingMotion>
      <div className="landing">
        <header className="l-nav">
          <a href="/" className="l-brand" aria-label="내 화장대 처음 화면">
            <span className="l-brand-mark" aria-hidden />
            내 화장대
          </a>
          <nav aria-label="이 페이지">
            <a href="#how">쓰는 법</a>
            <a href="#found">이번 주 발견</a>
            <a href="#shelf">종류별 추천</a>
          </nav>
          <a className="l-cta small" href="/vanity">
            내 화장대 열기
          </a>
        </header>

        <main>
          {/* 히어로 */}
          <section className="l-hero">
            <div className="l-hero-copy">
              <HeroTitle lines={['AI 6곳이 꼽은 화장품,', <>내 피부로 <em>다시</em> 골라요</>]} />
              <Reveal delay={0.35}>
                <p className="l-hero-sub">피부 타입과 고민만 고르면, 클렌징부터 립까지 내 조건에 맞는 AI 답만 골라 화장대에 올려 드려요.</p>
              </Reveal>
              <Reveal delay={0.5} className="l-hero-actions">
                <a className="l-cta" href="/vanity">
                  내 화장대 열기 <ArrowRight size={18} weight="bold" aria-hidden />
                </a>
                <div className="l-skin-pick" role="group" aria-label="피부 타입으로 바로 시작">
                  {(['dry', 'oily', 'sens'] as const).map((s) => (
                    <a key={s} href={`/vanity#skin=${s}`}>
                      {SKIN_LABEL[s]}
                    </a>
                  ))}
                  <span>피부로 바로 시작</span>
                </div>
              </Reveal>
            </div>
            <HeroVisual
              back={{ src: '/landing/cut-lip.webp', alt: '립스틱', category: 'lip' }}
              front={{ src: '/landing/cut-serum.webp', alt: '스포이트 세럼 병', category: 'serum' }}
              saved={demoSaved()}
              chips={[`${SKIN_LABEL[SAMPLE_PROFILE.skin]} 피부`, `${CONCERN_LABEL[SAMPLE_PROFILE.concern]} 고민`]}
            />
          </section>

          {/* 이번 주 AI 답에 나온 제품 (흐르는 띠, 페이지에 하나뿐) */}
          <section className="l-band" aria-labelledby="band-title">
            <h2 id="band-title" className="l-band-title">
              이번 주 AI 답에 3곳 이상 함께 나온 제품
              <span>
                {weekText}, 출처{' '}
                <a href={GENRANK_SITE} target="_blank" rel="noopener">
                  GenRank.com
                </a>
              </span>
            </h2>
            <div className="l-marquee">
              {[0, 1].map((copy) => (
                <ul key={copy} className="l-marquee-track" aria-hidden={copy === 1 || undefined}>
                  {names.map((n) => (
                    <li key={n.id}>
                      <Image src={`/landing/product-${n.category}.webp`} alt="" width={64} height={80} />
                      {n.name}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </section>

          {/* 쓰는 법 */}
          <section id="how" className="l-section">
            <Reveal>
              <h2 className="l-h2">화장대 하나로 고르고, 담고, 꺼내 봐요</h2>
            </Reveal>
            <StepsScroller
              steps={[
                {
                  img: '/landing/step-mirror.webp',
                  alt: '조명이 켜진 알약 모양 거울',
                  title: '내 피부를 고르면 거울이 켜져요',
                  body: '피부 타입, 가장 큰 고민, 먼저 볼 기준 세 가지만 고르면 돼요. 가입 없이 이 브라우저에만 저장해요.',
                  extra: (
                    <ul className="l-chips" aria-label="고를 수 있는 피부 타입">
                      <li>건성</li>
                      <li>지성</li>
                      <li>민감성</li>
                      <li className="soft">수분 부족</li>
                      <li className="soft">모공</li>
                      <li className="soft">잡티</li>
                    </ul>
                  ),
                },
                {
                  img: '/landing/step-shelf.webp',
                  alt: '유리 선반에 놓인 세럼과 크림',
                  title: '선반에서 종류를 꺼내 보세요',
                  body: '세럼을 누르면 내 조건에 맞는 질문을 골라, AI들이 함께 꼽은 제품을 이유와 함께 보여 줘요.',
                  extra: (
                    <ul className="l-chips" aria-label="추천 탭">
                      <li className="on">맞춤</li>
                      <li>핫한</li>
                      <li>새로 뜬</li>
                      <li>가성비</li>
                    </ul>
                  ),
                },
                {
                  img: '/landing/step-tray.webp',
                  alt: '대리석 트레이에 놓인 화장품 네 개',
                  title: '마음에 들면 화장대에 담아요',
                  body: '담은 제품은 트레이에 올라가요. 살 것과 가진 것으로 나누고, 매장에 가기 전에 쇼핑 검색으로 바로 찾아요.',
                  extra: (
                    <ul className="l-chips" aria-label="담은 제품 상태">
                      <li className="on">살 거예요</li>
                      <li>가지고 있어요</li>
                    </ul>
                  ),
                },
              ]}
            />
          </section>

          {/* 네 가지로 고르기: 실제 이번 주 데이터 */}
          {sample && (
            <section className="l-section" aria-labelledby="tabs-title">
              <Reveal>
                <h2 id="tabs-title" className="l-h2">
                  같은 {categoryLabel(sample.category)}도 네 가지로 골라 봐요
                </h2>
                <p className="l-lead">
                  {SKIN_LABEL[SAMPLE_PROFILE.skin]} 피부, 수분 부족이 고민인 사람에게 이번 주 실제로 보여 주는 첫 제품이에요. {weekText}.
                </p>
              </Reveal>
              <ul className="l-bento">
                {sample.samples.map((s, i) => (
                  <Reveal as="li" key={s.tab} delay={i * 0.08} className={`l-cell l-cell-${s.tab}`}>
                    <p className="l-cell-tab">{s.label}</p>
                    <p className="l-cell-rule">{TAB_LINE[s.tab]}</p>
                    {s.tab === 'fit' && <p className="l-cell-reason">{s.rec.reason}</p>}
                    <div className="l-cell-product">
                      <Spin3D category={sample.category} src={`/landing/product-${sample.category}.webp`} alt="" width={640} height={800} sizes="120px" />
                      <div>
                        <h3>{s.rec.name}</h3>
                        <p className="l-cell-badge">{s.rec.badge}</p>
                      </div>
                    </div>
                    <p className="l-cell-src">
                      {s.source ? (
                        <>
                          <a href={`/q/${s.source}`}>이 질문의 AI 답 보기</a>,{' '}
                          <a href={genrankQuestionUrl(s.source)} target="_blank" rel="noopener">
                            GenRank.com 질문
                          </a>
                        </>
                      ) : (
                        <a href={genrankCategoryUrl(sample.category)} target="_blank" rel="noopener">
                          GenRank.com {categoryLabel(sample.category)} 분야 순위
                        </a>
                      )}
                    </p>
                  </Reveal>
                ))}
              </ul>
            </section>
          )}

          {/* 이번 주 발견: 페이지에서 한 번만 쓰는 진한 색 구역 */}
          {story && (
            <section id="found" className="l-found" aria-labelledby="found-title">
              <div className="l-found-inner">
                <Reveal className="l-found-copy">
                  <h2 id="found-title">
                    같은 {story.label}인데,
                    <br />
                    묻는 말에 따라 AI 답이 갈려요
                  </h2>
                  <p>
                    <strong>{story.name}</strong>{josa(story.name, '은', '는')} 한 질문에서는 거의 모든 AI가 꼽았지만, 비슷한 다른 질문에서는 한 곳도 꼽지 않았어요. 순위표만 봐서는 알 수 없는 차이라서, 이
                    화장대는 내 조건에 맞는 질문을 골라 읽어요.
                  </p>
                  <div className="l-found-rows">
                    {[story.a, story.b].map((q) => (
                      <div className="l-found-row" key={q.slug}>
                        <p className="l-found-q">‘{q.text}’</p>
                        <AiDots count={q.count} total={q.total} label={`AI ${q.total}곳 중 ${q.count}곳이 꼽음`} />
                        <p className="l-found-n">
                          {q.count ? (
                            <>
                              AI {q.total}곳 중 <b>{q.count}곳</b>
                            </>
                          ) : (
                            <b>한 곳도 없음</b>
                          )}
                        </p>
                        <p className="l-found-links">
                          <a href={`/q/${q.slug}`}>답 모아 보기</a>
                          <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noopener">
                            GenRank.com 질문
                          </a>
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="l-found-src">
                    <a href={genrankEntityUrl(story.slug)} target="_blank" rel="noopener">
                      GenRank.com에서 {story.name} 보기
                    </a>{' '}
                    {weekText}
                  </p>
                </Reveal>
                <Reveal delay={0.15} className="l-found-art">
                  <Spin3D category={story.category} src={`/landing/product-${story.category}.webp`} alt={`${story.label} 단지`} width={640} height={800} sizes="(max-width: 767px) 60vw, 30vw" roll={-6} />
                </Reveal>
              </div>
            </section>
          )}

          {/* 종류별 선반 */}
          <section id="shelf" className="l-section" aria-labelledby="shelf-title">
            <Reveal>
              <h2 id="shelf-title" className="l-h2">
                선반 여덟 칸, 매주 {totalQuestions}개 질문을 다시 읽어요
              </h2>
              <p className="l-lead">
                GenRank.com이 AI 6곳에 물은 화장품 질문과 분야 순위에서 제품 {totalProducts}개를 모았어요. 종류를 누르면 그 종류의 추천이 바로 열려요.
              </p>
            </Reveal>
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
            <Reveal>
              <h2 id="after-title" className="l-h2">
                담은 다음에는
              </h2>
            </Reveal>
            <ul className="l-after-list">
              <Reveal as="li">
                <ArrowsLeftRight size={28} weight="duotone" aria-hidden />
                <div>
                  <h3>두세 개를 나란히 비교</h3>
                  <p>AI 몇 곳이 꼽았는지, 지난주보다 순위가 올랐는지, 최근 4주 동안 몇 번 언급됐는지 한 표로 봐요.</p>
                </div>
              </Reveal>
              <Reveal as="li" delay={0.08}>
                <ListChecks size={28} weight="duotone" aria-hidden />
                <div>
                  <h3>아침, 저녁 루틴 순서로</h3>
                  <p>담은 제품을 클렌징부터 선크림까지 바르는 순서로 놓고, 빠진 단계는 추천으로 채워요.</p>
                </div>
              </Reveal>
              <Reveal as="li" delay={0.16}>
                <ShareNetwork size={28} weight="duotone" aria-hidden />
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
                오늘 밤, 내일 살 화장품을
                <br />
                화장대에 먼저 올려 보세요
              </h2>
              <a className="l-cta big" href="/vanity">
                내 화장대 열기 <ArrowRight size={20} weight="bold" aria-hidden />
              </a>
            </Reveal>
            <Reveal delay={0.15} className="l-final-art">
              <Image src="/landing/lineup.webp" alt="클렌징, 토너, 세럼, 크림, 선크림, 베이스, 아이, 립 제품이 한 줄로 서 있어요." width={1800} height={528} sizes="92vw" />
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
                {c.label} 추천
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
