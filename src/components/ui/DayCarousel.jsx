// 날짜 넘기기 (사진첩처럼): 손가락을 1:1로 따라가고, 놓으면 속도를 이어받아 스프링으로 멈춤
import React from "react";
import { springTo, currentTranslate, stopAnim, isAnimating, simState } from "./spring";

const FIT_VARS = ["--cols", "--ch", "--gap", "--fc", "--fn", "--fl", "--fs2"];
export default function DayCarousel({ dayKey, prev, cur, next, onPrev, onNext }) {
  const ref = React.useRef(null);
  const track = React.useRef(null);
  const st = React.useRef(null);
  const busy = React.useRef(false);
  const cb = React.useRef({ onPrev, onNext });
  cb.current = { onPrev, onNext };
  const wRef = React.useRef(0);
  const W = () => wRef.current || (wRef.current = ref.current?.offsetWidth || window.innerWidth);
  const fmt = (x) => `translate3d(${(x - W()).toFixed(2)}px,0,0)`;
  const setX = (x) => {
    const t = track.current;
    if (!t) return;
    stopAnim(t);
    t.style.transition = "none";
    t.style.transform = fmt(x);
  };
  // 옆 판은 가운데 판과 똑같은 칸 크기·높이로 (높이가 달라 영역이 늘어나지 않게)
  const syncSides = () => {
    const t = track.current;
    if (!t) return;
    const pg = t.children[1];
    const src = pg?.querySelector(".ui-fit");
    if (!src) return;
    const h = pg.offsetHeight;
    for (const i of [0, 2]) {
      const side = t.children[i];
      if (!side) continue;
      side.style.height = h + "px";
      const dst = side.querySelector(".ui-fit");
      if (!dst) continue;
      for (const k of FIT_VARS) dst.style.setProperty(k, src.style.getPropertyValue(k));
    }
  };
  React.useLayoutEffect(() => {
    syncSides();
  });
  // 날짜가 바뀌면(= 옆 판이 가운데로 옴) 그리기 전에 자리 맞춤.
  //  넘어가는 중이었으면 새 가운데 판 기준으로 위치·속도를 그대로 이어서 계속 움직임 → 끝나기 전에 또 넘길 수 있음
  const pending = React.useRef(0);
  const tokRef = React.useRef(0); // -1: 다음날로, +1: 전날로
  React.useLayoutEffect(() => {
    const t = track.current;
    const dir = pending.current;
    pending.current = 0;
    busy.current = false;
    const s = dir ? simState(t) : null;
    if (s) {
      const w = W();
      springTo(t, s.x + (dir < 0 ? w : -w), 0, s.v, fmt, { stiffness: 300, damping: 36 });
    } else setX(0);
  }, [dayKey]);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onResize = () => {
      wRef.current = 0;
      if (!busy.current) setX(0);
    };
    window.addEventListener("resize", onResize);
    const start = (e) => {
      if (pending.current || e.touches.length !== 1 || e.target.closest("[data-no-gesture],input,textarea,select")) return (st.current = null);
      const t = e.touches[0];
      // 되돌아가는 중에 다시 잡으면 그 자리에서 이어서
      wRef.current = 0;
      const x0 = isAnimating(track.current) ? currentTranslate(track.current, "x") + W() : 0;
      const moving = Math.abs(x0) > 1;
      if (moving) setX(x0);
      st.current = { x: t.clientX, y: t.clientY, lock: moving ? "h" : null, base: moving ? x0 : 0, hist: [[t.clientX, performance.now()]] };
      if (moving) el.classList.add("drag");
    };
    const move = (e) => {
      const s = st.current;
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x,
        dy = t.clientY - s.y;
      if (!s.lock) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.1) {
          s.lock = "h";
          s.x = t.clientX - (dx > 0 ? 0.01 : -0.01); // 잡힌 순간부터 1:1
          el.classList.add("drag");
        } else if (Math.abs(dy) > 10) return (st.current = null);
        else return;
      }
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      s.hist.push([t.clientX, now]);
      if (s.hist.length > 6) s.hist.shift();
      s.dx = s.base + (t.clientX - s.x);
      setX(s.dx);
    };
    const end = () => {
      const s = st.current;
      st.current = null;
      el.classList.remove("drag");
      if (!s || s.lock !== "h") return;
      const w = W();
      const dx = s.dx ?? s.base ?? 0;
      // 최근 80ms 속도
      const h = s.hist;
      const now = performance.now();
      let i = 0;
      while (i < h.length - 1 && now - h[i][1] > 80) i++;
      const v = h.length > 1 && now - h[h.length - 1][1] < 60 ? (h[h.length - 1][0] - h[i][0]) / Math.max(8, h[h.length - 1][1] - h[i][1]) : 0;
      const proj = dx + v * 160;
      const t = track.current;
      // 손 뗀 위치 + 속도로 갈 곳을 정함 (넘어가는 중에 다시 잡아 반대로 튕겨도 자연스럽게)
      const dir = proj < -w * 0.35 ? -1 : proj > w * 0.35 ? 1 : 0;
      if (!dir) {
        // 제자리로 — 살짝 튕기며
        springTo(t, dx, 0, v, fmt, { stiffness: 320, damping: 26 });
        return;
      }
      springTo(t, dx, dir * w, v, fmt, { stiffness: 300, damping: 36 });
      // 움직이는 동안 바로 날짜를 바꿔 끼움 (움직임은 따로 돌아가서 안 멈춤)
      pending.current = dir;
      const tok = ++tokRef.current;
      requestAnimationFrame(() => {
        (dir < 0 ? cb.current.onNext : cb.current.onPrev)?.();
        // 날짜가 안 바뀌는 경우 대비
        setTimeout(() => {
          if (pending.current && tokRef.current === tok) {
            pending.current = 0;
            setX(0);
          }
        }, 400);
      });
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      window.removeEventListener("resize", onResize);
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, []);
  return (
    <div ref={ref} className="ui-daycar">
      <div ref={track} className="ui-daycar-track" style={{ transform: "translate3d(calc(-100% / 3), 0, 0)" }}>
        <div className="ui-daycar-pg" aria-hidden>
          {prev}
        </div>
        <div className="ui-daycar-pg">{cur}</div>
        <div className="ui-daycar-pg" aria-hidden>
          {next}
        </div>
      </div>
    </div>
  );
}
