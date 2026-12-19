// 앱에 들어있는 교번표 목록 — 개편이 생기면 ZIP 을 public/data 에 넣고 여기 한 줄만 추가
//  start: 이 날부터 쓰는 교번 (없으면 처음부터)
//  날짜만 보고 알아서:
//   · 다음 교번 시작 전 → 처음 설정에 두 개(지금 / 새로운), 설정 › 교번표에 "새 교번 자동 받기"
//   · 시작일 지나면    → 처음 설정에 하나만, 자동 받기 카드 사라짐
export const BUNDLED_TABLES = [
  { key: "old", file: "data/gb_data_old.zip", label: "기존 교번" },
  { key: "new", file: "data/gb_data.zip", label: "2027 개편 교번", start: "2027-01-01" },
];

const ymd = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// 오늘 쓰는 교번 (시작일 지난 것 중 마지막)
export function currentBundled(today = ymd()) {
  const ok = BUNDLED_TABLES.filter((t) => !t.start || t.start <= today);
  return ok[ok.length - 1] || BUNDLED_TABLES[0];
}
// 아직 시작 안 한 다음 교번 (없으면 null)
export function upcomingBundled(today = ymd()) {
  return BUNDLED_TABLES.find((t) => t.start && t.start > today) || null;
}
export const bundledUrl = (t) => `${import.meta.env.BASE_URL}${t.file}`;

// 이 기기가 지금 어떤 내장 교번을 쓰는지 (처음 설정·자동 받기 때 기록)
export const getUsedKind = () => {
  try {
    return localStorage.getItem("gbBundledKind") || "";
  } catch {
    return "";
  }
};
export const setUsedKind = (k) => {
  try {
    localStorage.setItem("gbBundledKind", k || "");
  } catch {}
};

// "2027-01-01" → "2027.1.1"
export const shortDate = (s) => {
  const [y, m, d] = String(s || "").split("-").map(Number);
  return y ? `${y}.${m}.${d}` : "";
};
