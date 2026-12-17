// 날짜 넘기기 (쇼츠·사진첩처럼): 손가락을 따라 지금 날이 밀리면서 옆에서 전날/다음날이 같이 들어옴
import React from "react";

const DUR = 260;
export default function DayCarousel({ dayKey, prev, cur, next, onPrev, onNext }) {
  const ref = React.useRef(null);
  const track = React.useRef(null);
  const st = React.useRef(null);
  const busy = React.useRef(false);
  const cb = React.useRef({ onPrev, onNext });
  cb.current = { onPrev, onNext };
  const setX = (px, anim) => {
    const t = track.current;
    if (!t) return;
    t.style.transition = anim ? `transform ${DUR}ms cubic-bezier(0.22, 1, 0.36, 1)` : "none";
    t.style.transform = `translate3d(calc(-100% / 3 + ${px}px), 0, 0)`;
  };
  // 옆 판은 가운데 판과 똑같은 칸 크기로 (전체 교번 자동 맞춤 값 복사)
  const syncSides = () => {
    const t = track.current;
    if (!t) return;
    const src = t.children[1]?.querySelector(".ui-fit");
    if (!src) return;
    for (const i of [0, 2]) {
      const dst = t.children[i]?.querySelector(".ui-fit");
      if (!dst) continue;
      for (const k of ["--cols", "--ch", "--gap", "--fc", "--fn", "--fl", "--fs2"]) dst.style.setProperty(k, src.style.getPropertyValue(k));
    }
  };
  React.useLayoutEffect(() => {
    syncSides();
  });
  // 날짜가 바뀌면(= 옆 판이 가운데로 옴) 즉시 가운데로 되돌림 — 그려지기 전에
  React.useLayoutEffect(() => {
    setX(0, false);
    busy.current = false;
  }, [dayKey]);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const start = (e) => {
      if (busy.current || e.touches.length !== 1 || e.target.closest("[data-no-gesture],input,textarea,select")) return (st.current = null);
      const t = e.touches[0];
      st.current = { x: t.clientX, y: t.clientY, lock: null, lx: t.clientX, lt: performance.now(), vx: 0 };
      syncSides();
    };
    const move = (e) => {
      const s = st.current;
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x,
        dy = t.clientY - s.y;
      if (!s.lock) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) s.lock = "h";
        else if (Math.abs(dy) > 10) return (st.current = null);
        else return;
      }
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      s.vx = (t.clientX - s.lx) / Math.max(1, now - s.lt);
      s.lx = t.clientX;
      s.lt = now;
      s.dx = dx;
      setX(dx, false);
    };
    const end = () => {
      const s = st.current;
      st.current = null;
      if (!s || s.lock !== "h") return;
      const w = el.offsetWidth || window.innerWidth;
      const dx = s.dx || 0;
      const go = Math.abs(dx) > w * 0.18 || (Math.abs(s.vx) > 0.35 && Math.sign(s.vx) === Math.sign(dx));
      if (!go || !dx) return setX(0, true);
      busy.current = true;
      setX(dx < 0 ? -w : w, true);
      setTimeout(() => {
        (dx < 0 ? cb.current.onNext : cb.current.onPrev)?.();
        // 날짜가 안 바뀌는 경우 대비
        setTimeout(() => {
          if (busy.current) {
            busy.current = false;
            setX(0, false);
          }
        }, 300);
      }, DUR);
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
