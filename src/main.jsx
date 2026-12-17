// /project/workspace/src/main.jsx
import React from "react";
import "./index.css";
import "./ui.css";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { registerSW } from "virtual:pwa-register";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { ToastHost } from "./components/ui/toast";
import { applyUiPrefs } from "./uiPrefs";

// 글자 크기·글꼴은 첫 화면 그리기 전에 적용 (깜빡임 방지)
try {
  applyUiPrefs();
} catch {}
// 아이폰 사파리에서 눌림 효과(:active)가 동작하도록
try {
  document.addEventListener("touchstart", () => {}, { passive: true });
  document.documentElement.style.setProperty("--app-h", `${window.innerHeight}px`);
} catch {}

const updateSW = registerSW({
  immediate: true,
  // 앱을 다시 열거나 화면에 돌아올 때마다 새 버전 확인 → 바로 반영
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => {
      try {
        if (document.visibilityState === "visible") reg.update();
      } catch {}
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    setInterval(check, 30 * 60 * 1000);
  },
  onNeedRefresh() {
    /* 업데이트 알림 띄우기 */
  },
  onOfflineReady() {
    /* 오프라인 준비됨 토스트 등 */
  },
});

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <ToastHost />
  </React.StrictMode>
);
