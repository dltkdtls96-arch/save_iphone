// 테마 색 자동 만들기 — 배경색 + 강조색만 고르면 나머지(카드·칸·글씨·테두리·교번 색)를
// 그 배경에서 잘 보이게 계산해서 CSS 변수로 넣음
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function hexToRgb(h) {
  const s = String(h || "").replace("#", "").trim();
  const f = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.padEnd(6, "0").slice(0, 6);
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = ([r, g, b]) => "#" + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
export function mix(a, b, t) {
  const A = hexToRgb(a),
    B = hexToRgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}
function lum(h) {
  const c = hexToRgb(h).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const isDarkColor = (h) => lum(h) < 0.18;
// 배경 위에서 대비가 min 이 될 때까지 밝게/어둡게
function readable(col, on, min, dark) {
  let c = col;
  for (let i = 0; i < 24 && contrast(c, on) < min; i++) c = mix(c, dark ? "#ffffff" : "#000000", 0.08);
  return c;
}
const rgba = (h, a) => {
  const [r, g, b] = hexToRgb(h);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

export const THEME_VARS = [
  "--bg-base", "--card-strong", "--surface", "--surface-2", "--surface-3", "--cell-bg", "--cell-out-bg", "--card-inner",
  "--card-soft", "--card-soft-alt", "--seg-pill", "--tabbar-bg", "--tabbar-sep", "--accent", "--accent-soft", "--on-accent",
  "--dia-day", "--dia-night", "--dia-dae", "--dia-off", "--text-main", "--text-sub", "--text-muted", "--text-tertiary",
  "--text-primary", "--text-secondary", "--border-soft", "--border-strong", "--border", "--theme-tint",
];

// bg: 배경, accent: 강조, dia: [주간, 야간, 대기] (없으면 기본)
// card: 카드 색 직접 (없으면 자동), depth: 0~1 카드가 배경에서 떠 보이는 정도 (기본 0.5)
export function buildTheme({ bg, accent, dia, dark, card: cardIn, depth = 0.5 }) {
  dark = dark ?? isDarkColor(bg);
  const W = "#ffffff",
    K = "#000000";
  const k = 0.35 + clamp(Number(depth) || 0, 0, 1) * 1.3; // 0.35 ~ 1.65
  let card, s2, s3, cell, cellOut, inner, seg;
  if (dark) {
    card = cardIn || mix(mix(bg, W, 0.06 * k), accent, 0.05);
    s2 = mix(mix(card, W, 0.06 * k), accent, 0.04);
    s3 = mix(mix(card, W, 0.12 * k), accent, 0.05);
    cell = mix(mix(card, W, 0.03 * k), accent, 0.02);
    cellOut = mix(bg, W, 0.03);
    inner = s2;
    seg = mix(mix(card, W, 0.18 * k), accent, 0.12);
  } else {
    card = cardIn || mix(bg, W, clamp(0.45 + 0.2 * k, 0, 0.95));
    s2 = mix(mix(bg, K, 0.025 * k), accent, 0.04);
    s3 = mix(mix(bg, K, 0.06 * k), accent, 0.06);
    cell = card;
    cellOut = mix(bg, card, 0.5);
    inner = mix(mix(bg, K, 0.05 * k), accent, 0.07);
    seg = mix(card, W, 0.3);
  }
  // 글씨: 배경 색을 아주 살짝 머금은 흰색/검정 (대비 13 이상)
  let text = dark ? mix(W, accent, 0.04) : mix("#0c0c10", accent, 0.1);
  text = readable(text, card, 13, dark);
  const acc = readable(accent, card, dark ? 3.4 : 3.6, dark);
  const onAccent = contrast(W, acc) >= 3 ? "#ffffff" : "#111114";
  const DEF = dark ? ["#ffc342", "#5bc0ff", "#c69cff"] : ["#d97706", "#2563eb", "#7c3aed"];
  const D = [0, 1, 2].map((i) => (dia && dia[i]) || DEF[i]);
  const day = readable(D[0], cell, 3.2, dark),
    night = readable(D[1], cell, 3.2, dark),
    dae = readable(D[2], cell, 3.2, dark);
  return {
    "--bg-base": bg,
    "--card-strong": card,
    "--surface": card,
    "--surface-2": s2,
    "--surface-3": s3,
    "--cell-bg": cell,
    "--cell-out-bg": cellOut,
    "--card-inner": inner,
    "--card-soft": s2,
    "--card-soft-alt": dark ? cellOut : card,
    "--seg-pill": seg,
    "--tabbar-bg": bg,
    "--tabbar-sep": rgba(text, dark ? 0.16 : 0.14),
    "--accent": acc,
    "--accent-soft": rgba(acc, dark ? 0.2 : 0.13),
    "--on-accent": onAccent,
    "--dia-day": day,
    "--dia-night": night,
    "--dia-dae": dae,
    "--dia-off": rgba(text, dark ? 0.38 : 0.45),
    "--text-main": text,
    "--text-primary": text,
    "--text-sub": rgba(text, dark ? 0.64 : 0.62),
    "--text-secondary": rgba(text, dark ? 0.64 : 0.62),
    "--text-muted": rgba(text, dark ? 0.36 : 0.42),
    "--text-tertiary": rgba(text, 0.5),
    "--border-soft": rgba(mix(text, acc, 0.25), dark ? 0.14 : 0.12),
    "--border-strong": rgba(mix(text, acc, 0.25), dark ? 0.26 : 0.22),
    "--border": rgba(mix(text, acc, 0.25), dark ? 0.14 : 0.12),
    "--theme-tint": acc,
  };
}

// 무작위 추천 — 한 가지 색상환에서 잘 어울리는 배경·강조
const hsl = (h, s, l) => {
  s /= 100;
  l /= 100;
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
};
const rnd = (a, b) => a + Math.random() * (b - a);
export function randomPalette(dark) {
  const h = Math.floor(rnd(0, 360));
  const harmony = [0, 30, -30, 150, 180, 210][Math.floor(rnd(0, 6))];
  const ah = (h + harmony + 360) % 360;
  if (dark) return { bg: hsl(h, rnd(25, 55), rnd(7, 13)), accent: hsl(ah, rnd(65, 90), rnd(60, 70)), depth: +rnd(0.35, 0.7).toFixed(2) };
  return { bg: hsl(h, rnd(40, 75), rnd(86, 93)), accent: hsl(ah, rnd(60, 85), rnd(38, 48)), depth: +rnd(0.35, 0.7).toFixed(2) };
}
