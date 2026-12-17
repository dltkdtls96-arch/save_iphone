// 사용자 화면 설정 — 글자 크기·글꼴 (설정 › 화면에서 바꿈)
import React from "react";
import { buildTheme, THEME_VARS } from "./uiTheme";

const KEY = "uiPrefs_v1";
export const FONT_SCALES = [
  { v: 0.8, label: "더 작게" },
  { v: 0.9, label: "작게" },
  { v: 1, label: "보통" },
  { v: 1.12, label: "크게" },
  { v: 1.25, label: "더 크게" },
];
export const FONT_CATS = [
  { k: "basic", label: "기본 · 고딕" },
  { k: "cute", label: "귀여운" },
  { k: "hand", label: "손글씨" },
  { k: "brush", label: "붓 · 궁서" },
  { k: "serif", label: "명조" },
];
// scale: 글씨가 작게 보이는 글꼴은 조금 키워서 같은 크기로 보이게
export const FONTS = [
  { v: "system", label: "기본", family: "", cat: "basic", scale: 1 },
  { v: "pretendard", label: "프리텐다드", family: "'Pretendard Variable', Pretendard, system-ui, sans-serif", href: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css", cat: "basic", scale: 1 },
  { v: "nanum", label: "나눔고딕", family: "'Nanum Gothic', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Nanum+Gothic:wght@400;700;800&display=swap", cat: "basic", scale: 1 },
  { v: "noto", label: "본고딕", family: "'Noto Sans KR', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800&display=swap", cat: "basic", scale: 1 },
  { v: "plex", label: "IBM 플렉스", family: "'IBM Plex Sans KR', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap", cat: "basic", scale: 1 },
  { v: "gothica1", label: "고딕 A1", family: "'Gothic A1', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;600;700;800&display=swap", cat: "basic", scale: 1 },
  { v: "gowun", label: "고운돋움", family: "'Gowun Dodum', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Gowun+Dodum&display=swap", cat: "basic", scale: 1 },
  { v: "jua", label: "주아", family: "'Jua', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Jua&display=swap", cat: "cute", scale: 1 },
  { v: "dohyeon", label: "도현", family: "'Do Hyeon', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Do+Hyeon&display=swap", cat: "cute", scale: 1.05 },
  { v: "dongle", label: "동글", family: "'Dongle', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Dongle:wght@400;700&display=swap", cat: "cute", scale: 1.35 },
  { v: "gaegu", label: "개구", family: "'Gaegu', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Gaegu:wght@400;700&display=swap", cat: "cute", scale: 1.1 },
  { v: "cutefont", label: "큐트", family: "'Cute Font', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Cute+Font&display=swap", cat: "cute", scale: 1.3 },
  { v: "poorstory", label: "푸어스토리", family: "'Poor Story', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Poor+Story&display=swap", cat: "cute", scale: 1.1 },
  { v: "yeonsung", label: "연성", family: "'Yeon Sung', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Yeon+Sung&display=swap", cat: "cute", scale: 1.1 },
  { v: "gugi", label: "구기", family: "'Gugi', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Gugi&display=swap", cat: "cute", scale: 1 },
  { v: "blackhan", label: "검은고딕", family: "'Black Han Sans', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Black+Han+Sans&display=swap", cat: "cute", scale: 1 },
  { v: "pen", label: "나눔손글씨 펜", family: "'Nanum Pen Script', cursive", href: "https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&display=swap", cat: "hand", scale: 1.3 },
  { v: "gamja", label: "감자꽃", family: "'Gamja Flower', cursive", href: "https://fonts.googleapis.com/css2?family=Gamja+Flower&display=swap", cat: "hand", scale: 1.1 },
  { v: "himelody", label: "하이멜로디", family: "'Hi Melody', cursive", href: "https://fonts.googleapis.com/css2?family=Hi+Melody&display=swap", cat: "hand", scale: 1.2 },
  { v: "singleday", label: "싱글데이", family: "'Single Day', cursive", href: "https://fonts.googleapis.com/css2?family=Single+Day&display=swap", cat: "hand", scale: 1.05 },
  { v: "stylish", label: "스타일리시", family: "'Stylish', cursive", href: "https://fonts.googleapis.com/css2?family=Stylish&display=swap", cat: "hand", scale: 1.1 },
  { v: "brush", label: "나눔손글씨 붓", family: "'Nanum Brush Script', cursive", href: "https://fonts.googleapis.com/css2?family=Nanum+Brush+Script&display=swap", cat: "brush", scale: 1.3 },
  { v: "dokdo", label: "독도", family: "'Dokdo', cursive", href: "https://fonts.googleapis.com/css2?family=Dokdo&display=swap", cat: "brush", scale: 1.2 },
  { v: "eastsea", label: "동해독도", family: "'East Sea Dokdo', cursive", href: "https://fonts.googleapis.com/css2?family=East+Sea+Dokdo&display=swap", cat: "brush", scale: 1.35 },
  { v: "songmyung", label: "송명 (궁서 느낌)", family: "'Song Myung', 'GungSeo', 'Gungsuh', serif", href: "https://fonts.googleapis.com/css2?family=Song+Myung&display=swap", cat: "brush", scale: 1 },
  { v: "myeongjo", label: "나눔명조", family: "'Nanum Myeongjo', serif", href: "https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700;800&display=swap", cat: "serif", scale: 1 },
  { v: "batang", label: "고운바탕", family: "'Gowun Batang', serif", href: "https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap", cat: "serif", scale: 1 },
  { v: "hahmlet", label: "함렛", family: "'Hahmlet', serif", href: "https://fonts.googleapis.com/css2?family=Hahmlet:wght@400;600;800&display=swap", cat: "serif", scale: 1 },
];
// 테마 색 — 라이트·다크 각각 고름 (배경 + 강조 + 교번 색)
export const THEMES_LIGHT = [{"v": "blue", "label": "화이트", "bg": "#f2f4f6", "card": "#ffffff", "c": ["#3182f6", "#e37400", "#1688d6", "#8a3ffc"]}, {"v": "sky", "label": "스카이", "bg": "#d7e9fa", "card": "#f1f7fd", "c": ["#1c7ed6", "#e8590c", "#0b7285", "#7048e8"], "gen": 1}, {"v": "indigo", "label": "라벤더", "bg": "#e2dffc", "card": "#f4f3fe", "c": ["#5b5bf0", "#e8590c", "#0b8fb8", "#c2255c"], "gen": 1}, {"v": "green", "label": "민트", "bg": "#d0efe4", "card": "#eef9f5", "c": ["#00a073", "#e37400", "#2f6feb", "#8a3ffc"], "gen": 1}, {"v": "coral", "label": "피치", "bg": "#fce5db", "card": "#fef6f2", "c": ["#e8552f", "#b97800", "#2b6cb0", "#7b4fd6"], "gen": 1}, {"v": "pink", "label": "로즈", "bg": "#fbdfe9", "card": "#fdf3f7", "c": ["#e03e79", "#e8590c", "#1c7ed6", "#7048e8"], "gen": 1}, {"v": "cream", "label": "크림", "bg": "#f3ebdb", "card": "#fbf8f2", "c": ["#9c6b30", "#d9480f", "#1c64c4", "#7c3aed"], "gen": 1}, {"v": "mono", "label": "그레이", "bg": "#e3e5e8", "card": "#f7f8f9", "c": ["#4e5968", "#e37400", "#1688d6", "#8a3ffc"]}, {"v": "lemon", "label": "레몬", "bg": "#f6f0cc", "card": "#fcfaee", "c": ["#9a7600", "#d9480f", "#1c64c4", "#7c3aed"], "gen": 1}, {"v": "aqua", "label": "아쿠아", "bg": "#d3f0f2", "card": "#f0fafb", "c": ["#0a8794", "#d9480f", "#2563eb", "#7c3aed"], "gen": 1}, {"v": "olive", "label": "올리브", "bg": "#e4e8d3", "card": "#f6f8ef", "c": ["#5b7a1c", "#d97706", "#2563eb", "#7c3aed"], "gen": 1}, {"v": "stone", "label": "스톤", "bg": "#e7e2db", "card": "#f7f5f2", "c": ["#6f5a45", "#d97706", "#2563eb", "#7c3aed"], "gen": 1}, {"v": "sunset", "label": "선셋", "bg": "#fbe4cc", "card": "#fef6ee", "c": ["#d9480f", "#b45309", "#2563eb", "#9333ea"], "gen": 1}];
export const THEMES_DARK = [{"v": "blue", "label": "차콜", "bg": "#17171c", "card": "#212128", "c": ["#4b91f7", "#ffc342", "#5bc0ff", "#c69cff"]}, {"v": "oled", "label": "블랙", "bg": "#000000", "card": "#131315", "c": ["#4b91f7", "#ffc342", "#5bc0ff", "#c69cff"]}, {"v": "navy", "label": "네이비", "bg": "#0b1830", "card": "#142645", "c": ["#5ea2ff", "#ffc342", "#63d3ff", "#c69cff"]}, {"v": "indigo", "label": "퍼플", "bg": "#191433", "card": "#251e48", "c": ["#9a8bff", "#ffb454", "#4cd3f5", "#ff8cc6"], "gen": 1}, {"v": "green", "label": "포레스트", "bg": "#0a1f19", "card": "#133129", "c": ["#2ed3a0", "#ffc342", "#6ea8ff", "#c69cff"], "gen": 1}, {"v": "coral", "label": "브라운", "bg": "#24170f", "card": "#33231a", "c": ["#ff8a6b", "#ffd15c", "#63b3ff", "#b794f4"], "gen": 1}, {"v": "pink", "label": "와인", "bg": "#26101c", "card": "#36192a", "c": ["#ff7aae", "#ffb454", "#74c0fc", "#b197fc"], "gen": 1}, {"v": "mono", "label": "그래파이트", "bg": "#121212", "card": "#1e1e1e", "c": ["#c9d1db", "#ffc342", "#5bc0ff", "#c69cff"]}, {"v": "ocean", "label": "오션", "bg": "#062b33", "card": "#0e3d47", "c": ["#3dd6d0", "#ffc342", "#7ab8ff", "#c69cff"], "gen": 1}, {"v": "burgundy", "label": "버건디", "bg": "#2a0c13", "card": "#3c1620", "c": ["#ff6b81", "#ffc342", "#74c0fc", "#c69cff"], "gen": 1}, {"v": "moss", "label": "모스", "bg": "#191d0e", "card": "#262b17", "c": ["#b5d14a", "#ffc342", "#6ea8ff", "#c69cff"], "gen": 1}, {"v": "midnight", "label": "미드나잇", "bg": "#0d1117", "card": "#161b22", "c": ["#58a6ff", "#ffc342", "#79c0ff", "#d2a8ff"], "gen": 1}, {"v": "plum", "label": "플럼", "bg": "#1d1026", "card": "#2b1838", "c": ["#d08bff", "#ffb454", "#6ec8ff", "#ff8cc6"], "gen": 1}, {"v": "mocha", "label": "모카", "bg": "#1e1915", "card": "#2b241e", "c": ["#e0a46e", "#ffd15c", "#7ab8ff", "#c69cff"], "gen": 1}];
const DEF = { fs: 1, font: "system", pl: "blue", pd: "blue" };

export function getUiPrefs() {
  try {
    const p = { ...DEF, ...(JSON.parse(localStorage.getItem(KEY) || "{}") || {}) };
    // 예전 설정(palette 하나)을 라이트·다크 둘 다에 옮김
    if (p.palette && !p._mig) {
      if (THEMES_LIGHT.some((t) => t.v === p.palette)) p.pl = p.palette;
      if (THEMES_DARK.some((t) => t.v === p.palette)) p.pd = p.palette;
      p._mig = 1;
    }
    return p;
  } catch {
    return { ...DEF };
  }
}
export function applyUiPrefs(p = getUiPrefs()) {
  const root = document.documentElement;
  const f = FONTS.find((x) => x.v === p.font) || FONTS[0];
  const fs = (Number(p.fs) || 1) * (f.scale || 1);
  root.style.setProperty("--ui-fs", String(fs));
  // Tailwind rem 기반 글씨(text-xs 등)도 같이 커지도록 기준 크기 조절
  root.style.fontSize = fs === 1 ? "" : `${16 * fs}px`;
  if (f.href && !document.querySelector(`link[data-ui-font="${f.v}"]`)) {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = f.href;
    l.dataset.uiFont = f.v;
    document.head.appendChild(l);
  }
  root.style.setProperty("--ui-font", f.family || "");
  root.dataset.uiPl = p.pl || "blue";
  root.dataset.uiPd = p.pd || "blue";
  applyThemeVars(p);
  syncThemeColor();
  if (f.family) root.dataset.uiFont = f.v;
  else delete root.dataset.uiFont;
}
// 설정 화면에서 글꼴 이름을 그 글꼴로 보여주려고 미리 불러옴
export function preloadFonts() {
  for (const f of FONTS) {
    if (!f.href || document.querySelector(`link[data-ui-font="${f.v}"]`)) continue;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = f.href;
    l.dataset.uiFont = f.v;
    document.head.appendChild(l);
  }
}
export function setUiPrefs(patch) {
  const next = { ...getUiPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  applyUiPrefs(next);
  window.dispatchEvent(new CustomEvent("ui-prefs", { detail: next }));
  return next;
}
export function useUiPrefs() {
  const [p, setP] = React.useState(getUiPrefs);
  React.useEffect(() => {
    const on = (e) => setP(e.detail || getUiPrefs());
    window.addEventListener("ui-prefs", on);
    return () => window.removeEventListener("ui-prefs", on);
  }, []);
  return p;
}

// 지금 모드(라이트/다크)에 고른 테마 → 자동 계산 테마면 CSS 변수로 직접 넣음
export function currentTheme(p = getUiPrefs()) {
  const dark = document.documentElement.dataset.theme === "dark";
  const key = dark ? "pd" : "pl";
  const v = p[key] || "blue";
  if (v === "custom") {
    const cu = (dark ? p.cd : p.cl) || {};
    return { dark, custom: true, v, ...cu, bg: cu.bg || (dark ? "#1b1f2a" : "#eef1f5"), accent: cu.accent || (dark ? "#6aa8ff" : "#2f6feb") };
  }
  const t = (dark ? THEMES_DARK : THEMES_LIGHT).find((x) => x.v === v);
  return t ? { dark, ...t, accent: t.c[0] } : { dark, v };
}
export function applyThemeVars(p = getUiPrefs()) {
  try {
    const root = document.documentElement;
    const t = currentTheme(p);
    if (t.custom || t.gen) {
      const vars = t.custom
        ? buildTheme({ bg: t.bg, accent: t.accent, card: t.card || null, depth: t.depth ?? 0.5, dia: [t.day, t.night, t.dae], dark: t.dark })
        : buildTheme({ bg: t.bg, accent: t.accent, dia: t.c.slice(1), dark: t.dark });
      for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
      root.dataset.uiGen = "1";
    } else {
      for (const k of THEME_VARS) root.style.removeProperty(k);
      delete root.dataset.uiGen;
    }
  } catch {}
}
// 상태표시줄(theme-color)도 지금 배경색과 맞춤
export function syncThemeColor() {
  try {
    const root = document.documentElement;
    const dark = root.dataset.theme === "dark";
    const t = currentTheme();
    const bg = t && t.bg ? t.bg : dark ? "#17171c" : "#f2f4f6";
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) {
      m = document.createElement("meta");
      m.name = "theme-color";
      document.head.appendChild(m);
    }
    m.content = bg;
  } catch {}
}
if (typeof window !== "undefined") {
  try {
    new MutationObserver(() => (applyThemeVars(), syncThemeColor())).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  } catch {}
}
