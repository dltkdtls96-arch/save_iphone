// 아래에서 올라오는 창 — 머리/본문(스크롤)/바닥(고정 버튼) 3단
//  · 바닥 버튼은 어떤 폰 크기에서도 항상 보임
//  · 손잡이나 머리를 아래로 끌면(본문이 맨 위일 땐 본문에서도) 손가락을 그대로 따라오고,
//    놓으면 속도를 이어받아 닫히거나 제자리로 돌아감. 위로 당기면 고무줄처럼 버팀.
//  · 열릴 때 아래에서 올라오고, 닫힐 때 같은 길로 내려감. 움직이는 중에도 다시 잡을 수 있음.
import React from "react";
import { createPortal } from "react-dom";
import { springTo, rubber, currentTranslate, stopAnim, isAnimating, project, springOf, velocityOf } from "./spring";

export default function BottomSheet({ open, onClose, head, foot, children, tall = false, label }) {
  const ref = React.useRef(null);
  const backRef = React.useRef(null);
  const [mounted, setMounted] = React.useState(open);
  const closing = React.useRef(false);
  const backDown = React.useRef(false);
  const openedAt = React.useRef(0);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  const H = () => ref.current?.offsetHeight || 500;
  const fmt = (y) => `translate3d(0,${Math.max(-60, y).toFixed(2)}px,0)`;
  const setBack = (y) => {
    if (backRef.current) backRef.current.style.opacity = String(Math.max(0, Math.min(1, 1 - y / H())));
  };
  if (open && !mounted) setMounted(true);

  React.useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  // 열림: 아래에서 올라옴 (안 튕김)
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    closing.current = false;
    backDown.current = false;
    openedAt.current = performance.now();
    const from = isAnimating(el) ? currentTranslate(el, "y") : H();
    springTo(el, from, 0, 0, fmt, springOf(0.38, 1));
    if (backRef.current) {
      backRef.current.style.transition = "opacity .3s ease";
      setBack(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted]);

  // 닫힘(밖에서 닫은 경우): 온 길 그대로 내려간 뒤 사라짐
  React.useEffect(() => {
    if (open || !mounted) return;
    const el = ref.current;
    if (!el) return setMounted(false);
    const y = isAnimating(el) ? currentTranslate(el, "y") : currentTranslate(el, "y");
    if (y >= H() - 2) return setMounted(false);
    if (backRef.current) {
      backRef.current.style.transition = "opacity .25s ease";
      backRef.current.style.opacity = "0";
    }
    springTo(el, y, H() + 20, 0, fmt, { ...springOf(0.34, 1), onDone: () => setMounted(false) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted]);

  // 끌기 (네이티브 리스너 — 끄는 동안 화면 스크롤 막기)
  React.useEffect(() => {
    const el = ref.current;
    if (!el || !mounted) return;
    let st = null;
    const start = (e) => {
      if (e.touches.length !== 1 || closing.current) return (st = null);
      const t = e.touches[0];
      const body = e.target.closest(".ui-sheet-body");
      const inFoot = e.target.closest(".ui-sheet-foot");
      if (inFoot || e.target.closest("input,textarea,select,[data-no-gesture]")) return (st = null);
      const moving = isAnimating(el);
      const y0 = moving ? currentTranslate(el, "y") : 0;
      if (moving) {
        stopAnim(el);
        el.style.transform = fmt(y0);
      }
      st = { y: t.clientY, x: t.clientX, base: y0, body, lock: moving ? "v" : null, hist: [[t.clientY, performance.now()]], d: y0 };
      if (backRef.current) backRef.current.style.transition = "none";
    };
    const move = (e) => {
      if (!st) return;
      const t = e.touches[0];
      const dy = t.clientY - st.y,
        dx = t.clientX - st.x;
      if (!st.lock) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) return (st = null);
        // 본문에서는: 맨 위에서 아래로 끌 때만 창을 끌고, 나머지는 본문 스크롤
        if (st.body && (st.body.scrollTop > 0 || dy < 0)) return (st = null);
        st.lock = "v";
        st.y = t.clientY - (dy > 0 ? 0.01 : -0.01);
      }
      if (e.cancelable) e.preventDefault();
      const raw = st.base + (t.clientY - st.y);
      const y = raw < 0 ? rubber(raw, H()) : raw;
      st.d = y;
      st.hist.push([t.clientY, performance.now()]);
      if (st.hist.length > 6) st.hist.shift();
      el.style.transition = "none";
      el.style.transform = fmt(y);
      setBack(y);
    };
    const end = () => {
      const s = st;
      st = null;
      if (!s || s.lock !== "v") return;
      const v = velocityOf(s.hist);
      const y = s.d || 0;
      const h = H();
      // 손 뗀 속도로 멈출 곳을 내다보고 가까운 쪽(열림/닫힘)으로
      if (y + project(v) > Math.min(h * 0.4, 200) && y > 0) {
        closing.current = true;
        if (backRef.current) {
          backRef.current.style.transition = "opacity .25s ease";
          backRef.current.style.opacity = "0";
        }
        springTo(el, y, h + 20, v, fmt, {
          ...springOf(0.34, 1),
          onDone: () => {
            onCloseRef.current?.();
          },
        });
      } else {
        if (backRef.current) {
          backRef.current.style.transition = "opacity .25s ease";
          setBack(0);
        }
        springTo(el, y, 0, v, fmt, springOf(0.34, Math.abs(v) > 0.3 ? 0.82 : 1));
      }
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  if (!mounted) return null;
  return createPortal(
    <>
      <div
        ref={backRef}
        className="ui-backdrop"
        // 꾹 눌러 연 뒤 손을 뗄 때 생기는 클릭으로 바로 닫히지 않게: 배경을 새로 눌렀을 때만 닫음
        onTouchStart={() => (backDown.current = true)}
        onMouseDown={() => (backDown.current = true)}
        onClick={() => {
          if (!backDown.current || performance.now() - openedAt.current < 350) return;
          backDown.current = false;
          onCloseRef.current?.();
        }}
        style={{ opacity: 0, animation: "none" }}
      />
      <div
        ref={ref}
        className={"ui-sheet ui-sheet-spring" + (tall ? " tall" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={{ transform: "translate3d(0,100%,0)", animation: "none" }}
      >
        <div style={{ flex: "none" }}>
          <div className="ui-grab" />
          {head && <div className="ui-sheet-head">{head}</div>}
        </div>
        <div className="ui-sheet-body">{children}</div>
        {foot && <div className="ui-sheet-foot">{foot}</div>}
      </div>
    </>,
    document.body
  );
}
