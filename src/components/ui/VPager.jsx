// 위아래 두 장 넘기기 (쇼츠처럼): 첫 장 맨 아래에서 위로 밀면 둘째 장, 둘째 장 맨 위에서 아래로 밀면 첫 장
// 손가락 1:1, 놓으면 속도 이어받는 스프링, 더 못 가는 끝에서는 고무줄처럼 당겨졌다 튕겨 돌아옴
import React from "react";
import { springTo, rubber, currentTranslate, stopAnim, isAnimating } from "./spring";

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
  const inner = React.useRef(null);
  const st = React.useRef(null);
  const pageRef = React.useRef(page);
  const onPageRef = React.useRef(onPage);
  onPageRef.current = onPage;
  const hRef = React.useRef(0);
  const H = () => hRef.current || (hRef.current = ref.current?.clientHeight || 600);
  // y = 지금 장 기준으로 얼마나 밀렸는지(px)
  const fmt = (y) => `translate3d(0,${(-pageRef.current * H() + y).toFixed(2)}px,0)`;
  const setY = (y) => {
    const t = inner.current;
    if (!t) return;
    stopAnim(t);
    t.style.transition = "none";
    t.style.transform = fmt(y);
  };
  // 장이 바뀌면 (손으로든 버튼으로든) 스프링으로 그 장까지
  const lastV = React.useRef(0);
  React.useLayoutEffect(() => {
    const t = inner.current;
    const prevPage = pageRef.current;
    if (!t) return;
    if (prevPage === page) {
      setY(0);
      return;
    }
    hRef.current = 0;
    // 지금 보이는 위치에서 출발
    const curPx = currentTranslate(t, "y");
    pageRef.current = page;
    const from = curPx + page * H();
    springTo(t, from, 0, lastV.current, fmt, { stiffness: 280, damping: 34 });
    lastV.current = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onResize = () => {
      hRef.current = 0;
      setY(0);
    };
    window.addEventListener("resize", onResize);
    const start = (e) => {
      if (e.touches.length !== 1 || e.target.closest("[data-no-gesture],input,textarea,select,.ui-sheet")) return (st.current = null);
      const t = e.touches[0];
      const tr = inner.current;
      // 움직이는 중이면 그 자리에서 잡기
      hRef.current = 0;
      const y0 = isAnimating(tr) ? currentTranslate(tr, "y") + pageRef.current * H() : 0;
      const moving = Math.abs(y0) > 1;
      if (moving) setY(y0);
      st.current = { x: t.clientX, y: t.clientY, lock: moving ? "v" : null, base: moving ? y0 : 0, raw: moving ? y0 : 0, sc: scrollerOf(e.target, el), hist: [[t.clientY, performance.now()]] };
      if (moving) st.current.y0 = t.clientY;
    };
    const move = (e) => {
      const s = st.current;
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x,
        dy = t.clientY - s.y;
      if (s.lock == null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) return (st.current = null);
        const p = pageRef.current;
        // 넘기기: 첫 장 맨 아래에서 위로 / 둘째 장 맨 위에서 아래로
        // 고무줄: 첫 장 맨 위에서 아래로 / 둘째 장 맨 아래에서 위로
        if (p === 0 && dy < 0 && atBottom(s.sc)) s.lock = "v";
        else if (p === 1 && dy > 0 && atTop(s.sc)) s.lock = "v";
        else if (p === 0 && dy > 0 && atTop(s.sc)) s.lock = "v";
        else if (p === 1 && dy < 0 && atBottom(s.sc)) s.lock = "v";
        else return (st.current = null);
        s.y0 = t.clientY;
      }
      if (e.cancelable) e.preventDefault();
      const h = H();
      const p = pageRef.current;
      const raw = s.base + (t.clientY - s.y0);
      // 넘어가는 쪽은 1:1, 반대쪽(끝)은 고무줄
      const toward = p === 0 ? raw < 0 : raw > 0;
      const y = toward ? Math.sign(raw) * Math.min(Math.abs(raw), h) : rubber(raw, h);
      s.raw = raw;
      s.d = y;
      s.toward = toward;
      const now = performance.now();
      s.hist.push([t.clientY, now]);
      if (s.hist.length > 6) s.hist.shift();
      setY(y);
    };
    const end = () => {
      const s = st.current;
      st.current = null;
      if (!s || s.lock !== "v") return;
      const h = H();
      const hs = s.hist;
      const now = performance.now();
      let i = 0;
      while (i < hs.length - 1 && now - hs[i][1] > 80) i++;
      const v = hs.length > 1 && now - hs[hs.length - 1][1] < 60 ? (hs[hs.length - 1][0] - hs[i][0]) / Math.max(8, hs[hs.length - 1][1] - hs[i][1]) : 0;
      const d = s.d || 0;
      const p = pageRef.current;
      const proj = d + v * 160;
      const go = s.toward && Math.abs(proj) > h * 0.22 && (p === 0 ? proj < 0 : proj > 0);
      if (go) {
        lastV.current = v;
        onPageRef.current(p === 0 ? 1 : 0);
      } else {
        // 제자리로 튕겨 돌아옴
        springTo(inner.current, d, 0, s.toward ? v : v * 0.4, fmt, { stiffness: 300, damping: 26 });
      }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="ui-vpager" ref={ref}>
      <div ref={inner} className="ui-vpager-in">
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
