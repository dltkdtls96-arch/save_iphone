// 아이폰 같은 스프링 움직임 (손 뗀 속도를 그대로 이어받아 감속·살짝 튕김)
// el.animate 로 미리 계산한 프레임을 돌려서 메인 스레드가 바빠도 부드럽게 움직임

// 끝에서 당길 때 고무줄처럼 (iOS UIScrollView 와 같은 식)
export function rubber(x, dim) {
  const c = 0.55;
  const s = Math.sign(x);
  const a = Math.abs(x);
  return s * (1 - 1 / ((a * c) / dim + 1)) * dim;
}

// from → to, v0 = 손 뗄 때 속도(px/ms). fmt(x) 로 transform 문자열을 만듦
// 동작 줄이기(손쉬운 사용) 켠 사람은 튕김 없이 바로
const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
// 손 뗀 속도로 어디까지 갈지 (애플 스크롤 감속식) — v: px/ms
export const project = (v, rate = 0.995) => (v * rate) / (1 - rate);
// 튕김 정도: ratio 1 = 안 튕김, 0.8 = 살짝 (휙 넘겼을 때만)
export const springOf = (response = 0.36, ratio = 1) => {
  const k = Math.pow((2 * Math.PI) / response, 2);
  return { stiffness: k, damping: 2 * ratio * Math.sqrt(k) };
};
// 최근 80ms 손가락 속도 (px/ms)
export function velocityOf(hist) {
  const now = performance.now();
  if (!hist || hist.length < 2 || now - hist[hist.length - 1][1] > 60) return 0;
  let i = 0;
  while (i < hist.length - 2 && now - hist[i][1] > 80) i++;
  const a = hist[i],
    b = hist[hist.length - 1];
  return (b[0] - a[0]) / Math.max(8, b[1] - a[1]);
}

export function springTo(el, from, to, v0, fmt, opts = {}) {
  if (!el) return null;
  if (reduceMotion()) {
    stopAnim(el);
    el.style.transition = "none";
    el.style.transform = fmt(to);
    opts.onDone?.();
    return null;
  }
  const k = opts.stiffness ?? 260;
  const c = opts.damping ?? 28;
  const m = 1;
  let x = from - to;
  let v = (v0 || 0) * 1000; // px/s
  const dt = 1 / 120;
  const frames = [fmt(from)];
  const xs = [from],
    vs = [(v0 || 0)];
  let t = 0;
  // 최대 1.2초
  for (let i = 0; i < 144 * 2; i++) {
    const a = (-k * x - c * v) / m;
    v += a * dt;
    x += v * dt;
    t += dt;
    xs.push(to + x);
    vs.push(v / 1000);
    if (i % 2 === 1) frames.push(fmt(to + x));
    if (Math.abs(x) < 0.4 && Math.abs(v) < 8) break;
  }
  frames.push(fmt(to));
  const dur = Math.max(120, Math.round(t * 1000));
  stopAnim(el);
  el.style.transition = "none";
  el.style.transform = fmt(to);
  if (!el.animate) {
    opts.onDone?.();
    return null;
  }
  const an = el.animate(
    frames.map((transform) => ({ transform })),
    { duration: dur, easing: "linear" }
  );
  el.__anim = an;
  el.__sim = { xs, vs, t0: performance.now(), dtms: dt * 1000, to };
  an.onfinish = () => {
    if (el.__anim === an) el.__anim = null;
    an.cancel();
    opts.onDone?.();
  };
  return an;
}

// 움직이는 중에 다시 잡았을 때 지금 보이는 위치(px)
export function currentTranslate(el, axis = "x") {
  const tr = getComputedStyle(el).transform;
  if (!tr || tr === "none") return 0;
  const m = tr.match(/matrix(3d)?\(([^)]+)\)/);
  if (!m) return 0;
  const p = m[2].split(",").map(parseFloat);
  if (m[1]) return axis === "x" ? p[12] : p[13];
  return axis === "x" ? p[4] : p[5];
}

export function stopAnim(el) {
  if (el?.__anim) {
    el.__anim.cancel();
    el.__anim = null;
  }
}
export const isAnimating = (el) => !!el?.__anim;

// 지금 움직이는 중인 위치·속도 (스프링 계산값) — 움직이는 도중 판을 바꿔 끼울 때 이어서 움직이려고
export function simState(el) {
  const s = el?.__anim && el.__sim;
  if (!s) return null;
  const i = Math.min(s.xs.length - 1, Math.max(0, Math.floor((performance.now() - s.t0) / s.dtms)));
  return { x: s.xs[i], v: s.vs[i] };
}
