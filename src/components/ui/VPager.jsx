// 위아래 두 장 넘기기 (쇼츠처럼): 첫 장 맨 아래에서 위로 밀면 둘째 장, 둘째 장 맨 위에서 아래로 밀면 첫 장
import React from "react";

const atBottom = (el) => !el || el.scrollHeight - el.clientHeight - el.scrollTop < 2;
const atTop = (el) => !el || el.scrollTop < 2;
// 손가락 아래에서 실제로 스크롤되는 요소
function scrollerOf(target, stop) {
  for (let el = target; el && el !== stop; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) return el;
  }
  return null;
}

export default function VPager({ page, onPage, first, second, hint }) {
  const ref = React.useRef(null);
  const [drag, setDrag] = React.useState(0);
  const [anim, setAnim] = React.useState(false);
  const st = React.useRef(null);
  const pageRef = React.useRef(page);
  pageRef.current = page;
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const start = (e) => {
      if (e.touches.length !== 1 || e.target.closest("[data-no-gesture],input,textarea,select,.ui-sheet")) return (st.current = null);
      const t = e.touches[0];
      st.current = { x: t.clientX, y: t.clientY, t: performance.now(), lock: null, sc: scrollerOf(e.target, el) };
    };
    const move = (e) => {
      const s = st.current;
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x,
        dy = t.clientY - s.y;
      if (s.lock == null) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dx) > Math.abs(dy)) return (st.current = null);
        const p = pageRef.current;
        // 첫 장: 맨 아래에서 위로 / 둘째 장: 맨 위에서 아래로
        if (p === 0 && dy < 0 && atBottom(s.sc)) s.lock = "v";
        else if (p === 1 && dy > 0 && atTop(s.sc)) s.lock = "v";
        else return (st.current = null);
        s.y0 = t.clientY;
      }
      if (e.cancelable) e.preventDefault();
      const d = t.clientY - s.y0;
      const h = el.clientHeight || 600;
      const lim = pageRef.current === 0 ? Math.min(0, d) : Math.max(0, d);
      setAnim(false);
      setDrag(Math.sign(lim) * Math.min(Math.abs(lim), h) * 0.9);
      s.last = { y: t.clientY, t: performance.now() };
      s.d = lim;
    };
    const end = () => {
      const s = st.current;
      st.current = null;
      if (!s || s.lock !== "v") return;
      const h = el.clientHeight || 600;
      const v = s.last ? (s.last.y - s.y0) / Math.max(1, s.last.t - s.t) : 0;
      const go = Math.abs(s.d || 0) > h * 0.12 || Math.abs(v) > 0.5;
      setAnim(true);
      setDrag(0);
      if (go) onPage(pageRef.current === 0 ? 1 : 0);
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
  }, [onPage]);
  React.useEffect(() => setAnim(true), [page]);
  return (
    <div className="ui-vpager" ref={ref}>
      <div
        className="ui-vpager-in"
        style={{
          transform: `translateY(calc(${-page * 50}% + ${drag}px))`,
          transition: anim ? "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)" : "none",
        }}
      >
        <div className="ui-vpage" aria-hidden={page !== 0}>
          {first}
          {hint && page === 0 && <div className="ui-vhint">{hint}</div>}
        </div>
        <div className="ui-vpage two" aria-hidden={page !== 1}>
          {second}
        </div>
      </div>
    </div>
  );
}
