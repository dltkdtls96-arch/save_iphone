// 전체 교번 — 한 화면에 75명이 들어가는 작은 칸 그리드
//  entries: [{ name, shownName, label, kind, overridden, nameOv }]
//  grouped=true 면 주간/야간/교육·휴가/비번/휴무 로 묶어서 보여줌
import React from "react";

// 주간·야간(대기 포함)은 한 묶음, 비번·휴무도 한 묶음 — 칸 글씨 색으로 구분돼서 따로 안 나눔
const GROUPS = [
  { key: "work", title: "근무", note: " · 주간·야간·대기", color: "var(--accent)", kinds: ["day", "dae", "night"] },
  { key: "etc", title: "교육·휴가 등", color: "var(--accent-orange)", kinds: ["etc"] },
  { key: "rest", title: "비번·휴무", color: "var(--dia-off)", kinds: ["off", "hol"] },
];
const KIND_ORDER = { day: 0, dae: 1, night: 2, off: 0, hol: 1 };

// 밝은 색이면 글씨를 어둡게
function isLight(col) {
  const m = String(col || "").trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return false;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

function Chip({ e, me, editMode, color, onTap, onLong }) {
  // 꾹 누르기 → 바꾸기 메뉴 (손가락이 움직이면 취소 → 좌우 넘기기와 안 겹침)
  const lp = React.useRef({ t: 0, fired: false, x: 0, y: 0 });
  const lpH = onLong
    ? {
        onTouchStart: (ev) => {
          const t0 = ev.touches?.[0];
          lp.current.fired = false;
          lp.current.x = t0?.clientX || 0;
          lp.current.y = t0?.clientY || 0;
          clearTimeout(lp.current.t);
          lp.current.t = setTimeout(() => {
            lp.current.fired = true;
            try {
              navigator.vibrate?.(12);
            } catch {}
            onLong(e);
          }, 450);
        },
        onTouchMove: (ev) => {
          const t0 = ev.touches?.[0];
          if (Math.abs((t0?.clientX || 0) - lp.current.x) > 8 || Math.abs((t0?.clientY || 0) - lp.current.y) > 8) clearTimeout(lp.current.t);
        },
        onTouchEnd: () => clearTimeout(lp.current.t),
        onContextMenu: (ev) => ev.preventDefault(),
      }
    : {};
  const cls =
    "ui-rchip" +
    (me ? " me" : "") +
    (editMode && !me ? " edit" : "") +
    (color ? " hl" : "");
  return (
    <button
      className={cls}
      style={color ? { "--hl": color } : undefined}
      {...lpH}
      onClick={(ev) => {
        if (lp.current.fired) {
          lp.current.fired = false;
          return;
        }
        onTap?.(e, ev);
      }}
      aria-label={`${e.shownName} ${e.label}`}
    >
      {(e.overridden || e.nameOv) && <span className="dot" />}
      <span className={"c k-" + e.kind}>{e.label}</span>
      <span className="n">{e.shownName}</span>
    </button>
  );
}

// 한 화면에 다 들어가게: 칸 수(열)·칸 높이·글씨를 화면 높이에 맞춰 자동 조절
function scrollParent(el) {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if (oy === "auto" || oy === "scroll") return p;
  }
  return null;
}
// secs: 묶음별 칸 수 (성씨칸 포함). 줄 수를 계산으로 구해서 화면을 몇 번만 재고 끝냄 (넘길 때 버벅임 방지)
function useFit(ref, secs, deps) {
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const run = () => {
      // 날짜 넘기기의 옆 판은 가운데 판 크기를 그대로 씀 (DayCarousel 이 복사)
      if (el.closest(".ui-daycar-pg[aria-hidden]")) return;
      const sc = scrollParent(el);
      if (!sc || !el.offsetParent || !secs.length) return;
      const scR = sc.getBoundingClientRect();
      const elR = el.getBoundingClientRect();
      const padB = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
      // 보일 때의 영역 아래 끝 (탭바에 가리는 만큼은 뺌)
      let limit = sc.clientHeight - padB;
      const nav = document.querySelector("nav.ui-tabbar");
      if (nav) {
        const vp = sc.closest(".ui-vpager");
        const pg = sc.closest(".ui-vpage");
        const shownTop = vp && pg ? vp.getBoundingClientRect().top + (scR.top - pg.getBoundingClientRect().top) : scR.top;
        const navTop = nav.getBoundingClientRect().top;
        if (navTop > 100) limit = Math.min(limit, navTop - shownTop - 4);
      }
      const top = elR.top + sc.scrollTop - scR.top;
      // 판 아래 안내 글씨 등 같은 스크롤 안의 뒷 내용
      let after = 0;
      for (let n = el; n && n !== sc; n = n.parentElement) {
        const pcs = n.parentElement && getComputedStyle(n.parentElement);
        // 가로로 늘어선 형제(날짜 넘기기의 옆 판)는 아래 공간과 상관없음
        if (pcs && pcs.display.includes("flex") && !pcs.flexDirection.startsWith("column")) continue;
        for (let s = n.nextElementSibling; s; s = s.nextElementSibling) {
          const cs = getComputedStyle(s);
          if (cs.position === "absolute" || cs.position === "fixed" || cs.display === "none") continue;
          after += s.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
        }
      }
      const avail = limit - top - Math.min(after, 60) - 4;
      if (avail < 120) return;
      const W = el.clientWidth;
      const fs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui-fs")) || 1;
      const gap = W < 360 ? 3 : 4;
      const S = secs.length;
      const rows = (cols) => secs.reduce((a, n) => a + Math.ceil(n / cols), 0);
      const sq = (cols) => (W - gap * (cols - 1)) / cols;
      const set = (cols, ch) => {
        const cw = sq(cols);
        const m = Math.min(cw, ch);
        const st = el.style;
        st.setProperty("--cols", cols);
        st.setProperty("--ch", ch.toFixed(1) + "px");
        st.setProperty("--gap", gap + "px");
        st.setProperty("--fc", Math.max(8, Math.min(13.5 * fs, m * 0.3, cw / 3.1)).toFixed(1) + "px");
        st.setProperty("--fn", Math.max(8, Math.min(12.5 * fs, ch * 0.27, (cw - 2) / 3.15)).toFixed(1) + "px");
        st.setProperty("--fl", Math.max(10, Math.min(20 * fs, m * 0.44)).toFixed(1) + "px");
        st.setProperty("--fs2", Math.max(7.5, Math.min(10.5 * fs, m * 0.22)).toFixed(1) + "px");
      };
      // 한 번 재서 칸 말고 나머지(제목 등) 높이를 구함
      const c0 = 40;
      set(7, c0);
      const R7 = rows(7);
      const F = el.scrollHeight - R7 * c0 - (R7 - S) * gap;
      const Hof = (cols, ch) => F + rows(cols) * ch + (rows(cols) - S) * gap;
      const chFor = (cols) => (avail - F - (rows(cols) - S) * gap) / rows(cols);
      let cols = 0,
        ch = 0;
      // 1) 정사각형 그대로 들어가는 가장 적은 열 수 → 남는 높이만큼 칸을 세로로 (최대 1.25배)
      for (let c = 7; c <= 9; c++) {
        if (Hof(c, sq(c)) <= avail) {
          cols = c;
          ch = Math.min(sq(c) * 1.25, chFor(c));
          break;
        }
      }
      // 2) 그래도 넘치면 8~9열에서 칸 높이를 줄여 맞춤
      if (!cols) {
        cols = sq(8) * 0.62 > 24 ? 8 : 9;
        ch = Math.max(22, Math.min(sq(cols), chFor(cols)));
      }
      ch = Math.floor(ch * 10) / 10;
      set(cols, ch);
      // 확인: 넘치면 그만큼만 줄임
      const R = rows(cols);
      let over = el.scrollHeight - avail;
      if (sc.scrollHeight > sc.clientHeight + 1 && sc.scrollHeight - sc.clientHeight < 120) over = Math.max(over, sc.scrollHeight - sc.clientHeight);
      if (over > 0.5 && ch > 22) set(cols, Math.max(22, Math.floor((ch - over / R - 0.2) * 10) / 10));
    };
    const go = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(run);
    };
    run();
    // 화면(영역) 크기가 바뀔 때만 다시 — 내용 높이로 다시 재면 서로 흔들림
    window.addEventListener("resize", go);
    window.addEventListener("ui-refit", go);
    const sc = scrollParent(el);
    let ro = null;
    if (sc && window.ResizeObserver) {
      let w0 = sc.clientWidth,
        h0 = sc.clientHeight;
      ro = new ResizeObserver(() => {
        if (sc.clientWidth === w0 && sc.clientHeight === h0) return;
        w0 = sc.clientWidth;
        h0 = sc.clientHeight;
        go();
      });
      ro.observe(sc);
    }
    document.fonts?.ready?.then(go);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", go);
      window.removeEventListener("ui-refit", go);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default function RosterBoard({ entries, grouped, bySurname, editMode, myName, highlightMap, onTap, onLong, swipe, short }) {
  const fitRef = React.useRef(null);
  // 이름순: 성(첫 글자)별로 묶어서 가나다순
  const surnameGroups = React.useMemo(() => {
    if (!bySurname) return null;
    const m = new Map();
    for (const e of entries) {
      const k = String(e.shownName || e.name || "").trim().charAt(0) || "?";
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "ko"));
  }, [bySurname, entries]);
  // 묶음별 칸 수 → 자동 맞춤
  const secs = React.useMemo(() => {
    if (surnameGroups) return [entries.length + surnameGroups.length];
    if (grouped) return GROUPS.map((g) => entries.filter((e) => g.kinds.includes(e.kind)).length).filter((n) => n > 0);
    return entries.length ? [entries.length] : [];
  }, [entries, grouped, surnameGroups]);
  useFit(fitRef, secs, [secs.join(","), short]);
  const body = surnameGroups ? (
    // 성씨 표시는 칸 하나로 끼워 넣어 촘촘하게 — 강조색 테두리만
    <div className="ui-rgrid" style={{ marginTop: 10 }}>
      {surnameGroups.map(([k, list]) => (
        <React.Fragment key={k}>
          <div className="ui-rlabel" aria-label={`${k}씨 ${list.length}명`}>
            <b>{k}</b>
            <small>{list.length}명</small>
          </div>
          {list.map((e) => (
            <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} onLong={onLong} />
          ))}
        </React.Fragment>
      ))}
    </div>
  ) : grouped ? (
    GROUPS.map((g) => {
      let list = entries.filter((e) => g.kinds.includes(e.kind));
      if (g.kinds.length > 1) {
        // 묶음 안에서는 주간→대기→야간 / 비번→휴무 순, 휴무는 번호순
        const n = (e) => +(String(e.label).match(/\d+/) || [999])[0];
        list = list
          .map((e, i) => [e, i])
          .sort((A, B) => (KIND_ORDER[A[0].kind] ?? 9) - (KIND_ORDER[B[0].kind] ?? 9) || (A[0].kind === "hol" && B[0].kind === "hol" ? n(A[0]) - n(B[0]) : A[1] - B[1]))
          .map(([e]) => e);
      }
      if (!list.length) return null;
      return (
        <section key={g.key}>
          <h2 className="ui-sec">
            <i style={{ background: g.color }} />
            {g.title}
            <span>
              {list.length}명{g.note || ""}
            </span>
          </h2>
          <div className="ui-rgrid">
            {list.map((e) => (
              <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} onLong={onLong} />
            ))}
          </div>
        </section>
      );
    })
  ) : (
    <div className="ui-rgrid" style={{ marginTop: 10 }}>
      {entries.map((e) => (
        <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} onLong={onLong} />
      ))}
    </div>
  );
  return (
    <div
      className={(short ? "ui-short " : "") + "ui-fit"}
      ref={(n) => {
        fitRef.current = n;
        if (swipe?.ref) {
          if (typeof swipe.ref === "function") swipe.ref(n);
          else swipe.ref.current = n;
        }
      }}
      onTouchStart={swipe?.onStart}
      onTouchMove={swipe?.onMove}
      onTouchEnd={swipe?.onEnd}
      style={swipe?.style}
    >
      {body}
    </div>
  );
}
