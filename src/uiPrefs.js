// 사용자 화면 설정 — 글자 크기·글꼴 (설정 › 화면에서 바꿈)
import React from "react";

const KEY = "uiPrefs_v1";
export const FONT_SCALES = [
  { v: 0.9, label: "작게" },
  { v: 1, label: "보통" },
  { v: 1.12, label: "크게" },
  { v: 1.25, label: "더 크게" },
];
export const FONTS = [
  { v: "system", label: "기본", family: "" },
  {
    v: "pretendard",
    label: "프리텐다드",
    family: "'Pretendard Variable', Pretendard, system-ui, sans-serif",
    href: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
  },
  {
    v: "nanum",
    label: "나눔고딕",
    family: "'Nanum Gothic', system-ui, sans-serif",
    href: "https://fonts.googleapis.com/css2?family=Nanum+Gothic:wght@400;700;800&display=swap",
  },
];
// 테마 색 — 라이트·다크 각각 고름 (배경 + 강조 + 교번 색)
export const THEMES_LIGHT = [{"v": "blue", "label": "화이트", "bg": "#f2f4f6", "card": "#ffffff", "c": ["#3182f6", "#e37400", "#1688d6", "#8a3ffc"]}, {"v": "sky", "label": "스카이", "bg": "#d7e9fa", "card": "#f1f7fd", "c": ["#1c7ed6", "#e8590c", "#0b7285", "#7048e8"]}, {"v": "indigo", "label": "라벤더", "bg": "#e2dffc", "card": "#f4f3fe", "c": ["#5b5bf0", "#e8590c", "#0b8fb8", "#c2255c"]}, {"v": "green", "label": "민트", "bg": "#d0efe4", "card": "#eef9f5", "c": ["#00a073", "#e37400", "#2f6feb", "#8a3ffc"]}, {"v": "coral", "label": "피치", "bg": "#fce5db", "card": "#fef6f2", "c": ["#e8552f", "#b97800", "#2b6cb0", "#7b4fd6"]}, {"v": "pink", "label": "로즈", "bg": "#fbdfe9", "card": "#fdf3f7", "c": ["#e03e79", "#e8590c", "#1c7ed6", "#7048e8"]}, {"v": "cream", "label": "크림", "bg": "#f3ebdb", "card": "#fbf8f2", "c": ["#9c6b30", "#d9480f", "#1c64c4", "#7c3aed"]}, {"v": "mono", "label": "그레이", "bg": "#e3e5e8", "card": "#f7f8f9", "c": ["#4e5968", "#e37400", "#1688d6", "#8a3ffc"]}];
export const THEMES_DARK = [{"v": "blue", "label": "차콜", "bg": "#17171c", "card": "#212128", "c": ["#4b91f7", "#ffc342", "#5bc0ff", "#c69cff"]}, {"v": "oled", "label": "블랙", "bg": "#000000", "card": "#131315", "c": ["#4b91f7", "#ffc342", "#5bc0ff", "#c69cff"]}, {"v": "navy", "label": "네이비", "bg": "#0b1830", "card": "#142645", "c": ["#5ea2ff", "#ffc342", "#63d3ff", "#c69cff"]}, {"v": "indigo", "label": "퍼플", "bg": "#191433", "card": "#251e48", "c": ["#9a8bff", "#ffb454", "#4cd3f5", "#ff8cc6"]}, {"v": "green", "label": "포레스트", "bg": "#0a1f19", "card": "#133129", "c": ["#2ed3a0", "#ffc342", "#6ea8ff", "#c69cff"]}, {"v": "coral", "label": "브라운", "bg": "#24170f", "card": "#33231a", "c": ["#ff8a6b", "#ffd15c", "#63b3ff", "#b794f4"]}, {"v": "pink", "label": "와인", "bg": "#26101c", "card": "#36192a", "c": ["#ff7aae", "#ffb454", "#74c0fc", "#b197fc"]}, {"v": "mono", "label": "그래파이트", "bg": "#121212", "card": "#1e1e1e", "c": ["#c9d1db", "#ffc342", "#5bc0ff", "#c69cff"]}];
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
  const fs = Number(p.fs) || 1;
  root.style.setProperty("--ui-fs", String(fs));
  // Tailwind rem 기반 글씨(text-xs 등)도 같이 커지도록 기준 크기 조절
  root.style.fontSize = fs === 1 ? "" : `${16 * fs}px`;
  const f = FONTS.find((x) => x.v === p.font) || FONTS[0];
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
  syncThemeColor();
  if (f.family) root.dataset.uiFont = f.v;
  else delete root.dataset.uiFont;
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

// 상태표시줄(theme-color)도 지금 배경색과 맞춤
export function syncThemeColor() {
  try {
    const root = document.documentElement;
    const dark = root.dataset.theme === "dark";
    const t = (dark ? THEMES_DARK : THEMES_LIGHT).find((x) => x.v === (dark ? root.dataset.uiPd : root.dataset.uiPl));
    const bg = t ? t.bg : dark ? "#17171c" : "#f2f4f6";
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
    new MutationObserver(syncThemeColor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  } catch {}
}
