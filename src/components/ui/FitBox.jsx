// 행로표 그림: 화면 높이에 딱 맞게 폭을 줄여서 아래가 잘리지 않게 (A4 세로 비율)
import React from "react";

export default function FitBox({ ratio = 1.414, pad = 16, deps = [], children, className, style, boxRef, ...rest }) {
  const ref = React.useRef(null);
  const [maxW, setMaxW] = React.useState(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const run = () => {
      let sc = el.parentElement;
      while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
      if (!sc) return;
      const scR = sc.getBoundingClientRect();
      const top = el.getBoundingClientRect().top + sc.scrollTop - scR.top;
      const padB = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
      const avail = sc.clientHeight - top - padB - 2;
      const w = (avail - pad) / ratio + pad;
      setMaxW(w > 200 ? Math.floor(w) : null);
    };
    run();
    window.addEventListener("resize", run);
    window.addEventListener("ui-refit", run);
    const t1 = setTimeout(run, 500);
    return () => {
      clearTimeout(t1);
      window.removeEventListener("resize", run);
      window.removeEventListener("ui-refit", run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return (
    <div
      ref={(n) => {
        ref.current = n;
        if (boxRef) boxRef.current = n;
      }}
      className={className}
      style={{ ...style, maxWidth: maxW ? `${maxW}px` : undefined, marginLeft: "auto", marginRight: "auto" }}
      {...rest}
    >
      {children}
    </div>
  );
}
