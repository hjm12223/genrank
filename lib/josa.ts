/** 받침에 따라 조사를 고릅니다. josa('클렌징', '과', '와') → '과' */
export const josa = (word: string, withBatchim: string, without: string) => {
  const w = word.trim();
  const code = w.charCodeAt(w.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? withBatchim : without;
};
