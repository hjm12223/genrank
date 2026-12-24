/**
 * '한 겹' 로고. 크림을 바른 자국 두 개가 겹치고, 겹친 곳만 진해집니다.
 * app/icon.svg도 같은 모양이라, 바꾸면 함께 고칩니다. 글자는 G마켓 산스 Bold의 윤곽입니다.
 */
export const NAME = '한 겹';
export const SWIPE = 'M5 15C4 7 11 4 20 5c10 1 18-3 27-1 8 2 10 8 6 13-4 5-11 4-18 5-8 1-13 4-20 3C9 24 5.5 21 5 15Z';
export const SWIPE_A = 'rotate(-18 32 32) translate(-1 5) scale(1 1.32)';
export const SWIPE_B = 'rotate(-18 32 32) translate(9 20) scale(1 1.32)';
export const WORD = 'M25 6.3H16.8V3.4H9.9V6.3H1.6V11.6H25ZM34 11.9V4H27.3V29.5H34V18.5H38V11.9ZM13.3 26.6C19 26.6 23.8 24.2 23.8 19.6C23.8 15 19 12.6 13.3 12.6C7.6 12.6 2.8 15 2.8 19.6C2.8 24.2 7.6 26.6 13.3 26.6ZM13.3 17.4C15.8 17.4 17.4 18.4 17.4 19.6C17.4 20.8 15.8 21.8 13.3 21.8C10.9 21.8 9.3 20.8 9.3 19.6C9.3 18.4 10.9 17.4 13.3 17.4ZM10.8 27.6H3.9V38.2H34.5V32.3H10.8ZM72 4V6.4H68V12.1H72V14.1H66.7V19.8H72V21.7H78.6V4ZM66.4 9.1V4.4H46.2V10H59.5V10.5C59.5 13.9 54.2 16 46.2 16.1V21.7C57.9 21.7 66.4 18.4 66.4 9.1ZM72 25.1H54.7V22.9H48.1V38.2H78.6V22.9H72ZM54.7 32.8V30.4H72V32.8Z';
export const WORD_W = 82;

/** 공유 그림(next/og)에 넣는 로고 */
export const markDataUri = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${color}" fill-opacity="0.5" transform="${SWIPE_A}" d="${SWIPE}"/><path fill="${color}" fill-opacity="0.5" transform="${SWIPE_B}" d="${SWIPE}"/></svg>`,
  )}`;
