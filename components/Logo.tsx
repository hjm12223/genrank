import { NAME, SWIPE, SWIPE_A, SWIPE_B, WORD, WORD_W } from '@/lib/mark';

/** 로고. 그림은 읽지 않고, 이름은 글자로 남겨 화면 낭독기와 검색이 읽습니다. */
export function Logo() {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 64 64" aria-hidden>
        <path transform={SWIPE_A} d={SWIPE} />
        <path transform={SWIPE_B} d={SWIPE} />
      </svg>
      <svg className="logo-word" viewBox={`0 0 ${WORD_W} 40`} aria-hidden>
        <path d={WORD} />
      </svg>
      <span className="sr">{NAME}</span>
    </span>
  );
}
