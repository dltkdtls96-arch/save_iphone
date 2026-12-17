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

function Chip({ e, me, editMode, color, onTap }) {
  const cls =
    "ui-rchip" +
    (me ? " me" : "") +
    (editMode && !me ? " edit" : "") +
    (color ? (isLight(color) ? " colored lite" : " colored") : "");
  return (
    <button
      className={cls}
      style={color ? { background: color } : undefined}
      onClick={(ev) => onTap?.(e, ev)}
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
function useFit(ref, deps) {
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const run = () => {
      // 날짜 넘기기의 옆 판은 가운데 판 크기를 그대로 씀 (DayCarousel 이 복사)
      if (el.closest(".ui-daycar-pg[aria-hidden]")) return;
      const sc = scrollParent(el);
      if (!sc || !el.offsetParent) return;
      const scR = sc.getBoundingClientRect();
      const top = el.getBoundingClientRect().top + sc.scrollTop - scR.top;
      const padB = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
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
      const avail = sc.clientHeight - top - padB - Math.min(after, 60) - 4;
      if (avail < 120) return;
      const W = el.clientWidth;
      const fs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui-fs")) || 1;
      const gap = W < 360 ? 3 : 4;
      const set = (cols, ch) => {
        const cw = (W - gap * (cols - 1)) / cols;
        const m = Math.min(cw, ch);
        el.style.setProperty("--cols", cols);
        el.style.setProperty("--ch", ch + "px");
        el.style.setProperty("--gap", gap + "px");
        el.style.setProperty("--fc", Math.max(8, Math.min(13.5 * fs, m * 0.3, cw / 3.1)) + "px");
        el.style.setProperty("--fn", Math.max(8, Math.min(12.5 * fs, ch * 0.27, (cw - 2) / 3.15)) + "px");
        el.style.setProperty("--fl", Math.max(10, Math.min(20 * fs, m * 0.44)) + "px");
        el.style.setProperty("--fs2", Math.max(7.5, Math.min(10.5 * fs, m * 0.22)) + "px");
        return el.scrollHeight;
      };
      const sq = (cols) => (W - gap * (cols - 1)) / cols;
      // 1) 정사각형 그대로 열 수만 늘려서 들어가면 그걸로
      for (let cols = 7; cols <= 9; cols++) {
        const h0 = set(cols, sq(cols));
        if (h0 <= avail) {
          // 남는 공간이 있으면 칸을 세로로 조금 늘려 꽉 채움 (최대 1.25배)
          const h1 = set(cols, sq(cols) + 10);
          const sl = (h1 - h0) / 10 || 1;
          const ch = Math.min(sq(cols) * 1.25, sq(cols) + Math.max(0, (avail - h0) / sl));
          set(cols, Math.floor(ch * 10) / 10);
          return;
        }
      }
      // 2) 그래도 넘치면 9열에서 칸 높이를 줄여 맞춤 (높이에 대해 거의 일차식)
      const cols = sq(8) * 0.62 > 24 ? 8 : 9;
      const a = 26,
        b = 40;
      const ha = set(cols, a),
        hb = set(cols, b);
      const slope = (hb - ha) / (b - a) || 1;
      let ch = Math.max(22, Math.min(sq(cols), a + (avail - ha) / slope));
      // 한두 번 더 다듬어서 남는 공간 없이 꽉 차게
      for (let k = 0; k < 2; k++) {
        const h = set(cols, ch);
        if (Math.abs(avail - h) < 3) break;
        ch = Math.max(22, Math.min(sq(cols), ch + (avail - h) / slope));
      }
      set(cols, Math.floor(ch * 10) / 10);
    };
    const go = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(run);
    };
    run();
    // 내용 높이가 바뀌어도 다시 재지 않음 (재면 칸 크기 ↔ 영역 크기가 서로 흔들림) — 화면 크기 바뀔 때만
    window.addEventListener("resize", go);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", go);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default function RosterBoard({ entries, grouped, bySurname, editMode, myName, highlightMap, onTap, swipe, short }) {
  const fitRef = React.useRef(null);
  useFit(fitRef, [entries.length, grouped, bySurname, short]);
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
            <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} />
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
              <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} />
            ))}
          </div>
        </section>
      );
    })
  ) : (
    <div className="ui-rgrid" style={{ marginTop: 10 }}>
      {entries.map((e) => (
        <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} />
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
