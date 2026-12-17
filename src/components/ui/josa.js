// "13D로", "교육으로", "대3으로" — 받침에 맞춰 (으)로 붙이기
const DIGIT = { 0: true, 1: false, 2: false, 3: true, 4: false, 5: false, 6: true, 7: false, 8: false, 9: false };
export function ro(word) {
  const w = String(word || "").trim();
  if (!w) return "";
  const c = w[w.length - 1];
  const code = c.charCodeAt(0);
  let batchim = false;
  if (code >= 0xac00 && code <= 0xd7a3) {
    const jong = (code - 0xac00) % 28;
    batchim = jong !== 0 && jong !== 8; // ㄹ 받침은 "로"
  } else if (/\d/.test(c)) batchim = DIGIT[c];
  else batchim = /[lmnLMN]/.test(c); // 영문 끝소리 대충
  return w + (batchim ? "으로" : "로");
}
