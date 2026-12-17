// 하단 알림(토스트) — 어디서든 toast("메시지", { actionLabel, onAction }) 로 띄움
import React from "react";

const EVT = "app-toast";
let seq = 0;

export function toast(message, opts = {}) {
  try {
    window.dispatchEvent(
      new CustomEvent(EVT, { detail: { id: ++seq, message, ...opts } })
    );
  } catch {}
}
export const toastError = (message, opts = {}) =>
  toast(message, { kind: "err", duration: 6000, ...opts });

export function ToastHost() {
  const [item, setItem] = React.useState(null);
  const timer = React.useRef(null);
  React.useEffect(() => {
    const on = (e) => {
      const d = e.detail || {};
      clearTimeout(timer.current);
      setItem(d);
      timer.current = setTimeout(
        () => setItem((cur) => (cur && cur.id === d.id ? null : cur)),
        d.duration || (d.onAction ? 5000 : 2600)
      );
    };
    window.addEventListener(EVT, on);
    return () => {
      window.removeEventListener(EVT, on);
      clearTimeout(timer.current);
    };
  }, []);
  if (!item) return null;
  return (
    <div className="ui-toast-wrap" role="status" aria-live="polite">
      <div className={"ui-toast" + (item.kind === "err" ? " err" : "")}>
        <span>{item.message}</span>
        {item.onAction && (
          <button
            onClick={() => {
              try {
                item.onAction();
              } finally {
                setItem(null);
              }
            }}
          >
            {item.actionLabel || "되돌리기"}
          </button>
        )}
      </div>
    </div>
  );
}
