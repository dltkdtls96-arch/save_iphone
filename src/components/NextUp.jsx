// 홈 맨 위 — 근무 중일 때 "다음 할 일" (승강장 이동·출고 입력·대기실 복귀·셔틀·하차·퇴근)
import React from "react";
import ReactDOM from "react-dom";
import { BellRing, ChevronRight, ChevronDown, ChevronUp, Bus, RefreshCw, Phone, Users } from "lucide-react";
import { BUS_RIDE } from "../crew/busTT";
import { buildTimeline, hm, placeLabel, dayTypeOf, RULES, SITES, isNightDia, trainCands, addTrain } from "../crew/engine";

const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};
const left = (m) => {
  if (m <= 0) return "지금";
  if (m < 10) {
    // 10분 안쪽은 초까지 (회차 출발 신호 등)
    const s = Math.ceil(m * 60);
    const mm = Math.floor(s / 60),
      ss = s % 60;
    return mm ? `${mm}분${ss ? ` ${ss}초` : ""} 남음` : `${ss}초 남음`;
  }
  const x = Math.ceil(m);
  if (x < 60) return `${x}분 남음`;
  return `${Math.floor(x / 60)}시간${x % 60 ? ` ${x % 60}분` : ""} 남음`;
};
// 기간: 9분 / 8분 30초
const dur = (m) => {
  const s = Math.round(m * 60);
  const mm = Math.floor(s / 60),
    ss = s % 60;
  return ss ? `${mm}분 ${ss}초` : `${mm}분`;
};
// 초가 있으면 HH:MM:SS
const hms = (m) => {
  const s = Math.round(m * 60);
  return s % 60 ? `${hm(Math.floor(s / 60))}:${String(s % 60).padStart(2, "0")}` : hm(m);
};

// 타임라인 → 할 일 목록
// 오늘 안심·월배 전원 동선 → 열차번호별 운전자 (승계 상대 찾기)
export function useCrewToday({ parsedByDepot, rowAtDateFor, computeInOut, holidaySet, date }) {
  const key = date ? new Date(date).toDateString() : "";
  return React.useMemo(() => {
    const byTrain = new Map();
    const riders = new Map();
    if (!parsedByDepot || !rowAtDateFor) return { byTrain, riders };
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const tm = new Date(d);
    tm.setDate(tm.getDate() + 1);
    const nd = dayTypeOf(tm, holidaySet);
    for (const depot of SITES) {
      for (const name of parsedByDepot[depot]?.names || []) {
        const row = rowAtDateFor(name, depot, d);
        if (!row) continue;
        let segs = [];
        try {
          segs = buildTimeline({ depot, row, inOut: computeInOut(row, d, holidaySet), date: d, holidaySet, nextDayType: nd }).segs;
        } catch {}
        const dia = typeof row.dia === "number" ? `${row.dia}D` : String(row.dia || "");
        segs.forEach((s, j) => {
          if (s.type === "DRIVE") addTrain(byTrain, s.leg, { id: `${depot}::${name}`, name, depot, dia, leg: s.leg });
          // 같은 셔틀 타는 사람 (먼저 승강장에 와 있는 사람이 잡아줄 수 있음)
          if (s.type === "BUS" && !/셔틀 없음/.test(s.text)) {
            let ready = s.s;
            for (let k = j - 1; k >= 0 && (segs[k].type === "S_BUS" || segs[k].type === "S_WAIT" || segs[k].type === "B_BUS"); k--) ready = segs[k].s;
            const key = busKey(s);
            if (!riders.has(key)) riders.set(key, []);
            riders.get(key).push({ id: `${depot}::${name}`, name, depot, dia, ready });
          }
        });
      }
    }
    return { byTrain, riders };
  }, [parsedByDepot, rowAtDateFor, computeInOut, holidaySet, key]);
}
// 셔틀 한 대 = 사업소 · 방향(역→기지 S / 기지→역 B) · 출발 시각
const busKey = (s) => `${s.site}|${/→ 기지/.test(s.text) ? "S" : "B"}|${Math.round(s.s)}`;
// 빠듯한 셔틀: 먼저 승강장에 있을 같은 셔틀 탈 사람 (잡아달라고 전화)
function holdersOf(crew, me, s) {
  const R = crew?.riders;
  if (!R) return [];
  // 1) 같은 셔틀 탈 사람 중 먼저 승강장에 와 있는 사람
  const same = (R.get(busKey(s)) || []).filter((x) => x.id !== me && x.ready <= s.s - 2).map((x) => ({ ...x, how: "같이 탐", k: x.ready }));
  // 2) 기지에서 그 셔틀 타고 막 역에 내리는 사람 (기사님 바로 옆)
  const come = [];
  const t = Math.round(s.s);
  for (let d = t - BUS_RIDE - 8; d <= t - BUS_RIDE; d++)
    for (const x of R.get(`${s.site}|B|${d}`) || []) if (x.id !== me) come.push({ ...x, how: "셔틀 타고 옴", k: s.s - (d + BUS_RIDE) });
  const seen = new Set();
  return [...same.sort((a, b) => a.k - b.k), ...come.sort((a, b) => a.k - b.k)].filter((x) => !seen.has(x.id) && seen.add(x.id)).slice(0, 3);
}
// 내린 뒤 기지(사업소)로 가는 방법: 셔틀이면 탈 수 있는 첫 셔틀 시각
export function rideAfter(segs, i, arr) {
  for (let j = i + 1; j < segs.length && j < i + 6; j++) {
    const x = segs[j];
    if (x.type === "DRIVE" || x.type === "S_PLAT") return null; // 또 운전하면 아님
    if (x.type === "BUS") return `셔틀 ${hm(x.s)} (내리고 ${Math.max(0, Math.round(x.s - arr))}분)${x.alt != null ? ` · 놓치면 ${hm(x.alt)}` : ""}`;
    if (x.type === "CAR") return "자기차로 기지";
    if (x.type === "WALK") return "걸어서 사업소";
  }
  return null;
}
const who = (x) => (x ? `${String(x.depot).charAt(0)} ${x.dia} ${x.name}` : "");
function giverOf(crew, me, L) {
  const c = trainCands(crew?.byTrain, L).filter((x) => x.id !== me && x.leg.to === L.from && x.leg.arr <= L.dep + 1 && x.leg.arr >= L.dep - 30);
  return c.sort((a, b) => b.leg.arr - a.leg.arr)[0] || null;
}
// 넘겨받은 사람이 그 뒤에 어디서 몇 분 회차하는지 (짧게)
function legAfter(crew, id, t, skip) {
  let best = null;
  for (const arr of crew?.byTrain?.values?.() || [])
    for (const x of arr) if (x.id === id && x.leg !== skip && !x.leg.take && x.leg.dep >= t - 0.1 && (!best || x.leg.dep < best.leg.dep)) best = x;
  return best;
}
function takerPlan(crew, k, L) {
  if (!k) return null;
  const gap = k.leg.dep - L.arr;
  // 종착역 회차 승계(행로표 "#1027(안심회차)"): 받은 뒤 다음 열차로 회차해서 나감
  if (k.leg.take) {
    const n = legAfter(crew, k.id, L.arr, k.leg);
    return n && n.leg.from === L.to ? { where: L.to, turn: Math.round(n.leg.dep - L.arr), no: n.leg.no, dep: n.leg.dep, to: n.leg.to } : null;
  }
  if (gap >= 3) return { where: L.to, turn: Math.round(gap), no: k.leg.no, dep: k.leg.dep, to: k.leg.to };
  const n = legAfter(crew, k.id, k.leg.arr, k.leg);
  const p = { thru: k.leg.to, arr: k.leg.arr };
  if (n && n.leg.from === k.leg.to && n.leg.dep - k.leg.arr <= 60) Object.assign(p, { where: k.leg.to, turn: Math.round(n.leg.dep - k.leg.arr), no: n.leg.no, dep: n.leg.dep, to: n.leg.to });
  return p;
}
function takerOf(crew, me, L) {
  const c = trainCands(crew?.byTrain, L).filter((x) => x.id !== me && x.leg.from === L.to && x.leg.dep >= L.arr - 1 && x.leg.dep <= L.arr + 30);
  return c.sort((a, b) => a.leg.dep - b.leg.dep)[0] || null;
}

export function actionsOf(segs, crew, me) {
  const out = [];
  segs.forEach((s, i) => {
    const prev = segs[i - 1];
    switch (s.type) {
      case "S_PLAT": {
        const no = (s.text.match(/(\S+) 승계/) || [])[1];
        const next = segs[i + 1];
        if (prev?.type === "DRIVE") {
          // 내리자마자 같은 승강장에서 이어 타기 (승계는 DRIVE 쪽에서 따로 넣음)
          {
            const k = takerOf(crew, me, prev.leg);
            out.push({ t: s.s, imp: 2, title: `${prev.leg.to} 도착 · 승강장 대기`, sub: (k ? `→ ${who(k)}에게 ${prev.leg.no} 승계 · ` : "") + (next?.type === "DRIVE" ? `${next.leg.no} 승계 ${hm(next.s)}` : ""), swap: k ? { dir: "out", w: k, where: prev.leg.to, no: prev.leg.no, t: s.s, plan: takerPlan(crew, k, prev.leg), dest: k.leg.take || k.leg.dep - prev.leg.arr >= 3 ? prev.leg.to : k.leg.to } : null });
          }
        } else if (next?.type === "DRIVE") {
          // 누구에게서 차를 받는지 (모든 소속 · 1·2호선)
          const g = giverOf(crew, me, next.leg);
          out.push({ t: s.s, imp: 3, title: "승강장으로 나가기", sub: `${next.leg.from} ${next.leg.no} 승계 ${hm(next.s)}`, swap: g ? { dir: "in", w: g, where: next.leg.from, no: next.leg.no, t: next.s, dest: next.leg.to } : null });
        }
        else if (no) out.push({ t: s.s, imp: 3, title: "승강장으로 나가기", sub: `${no} 승계` });
        break;
      }
      case "B_YARD": {
        const next = segs[i + 1];
        out.push({ t: s.s, imp: 3, title: "출고선으로 이동", sub: next?.type === "DRIVE" ? `${next.leg.no} 출고 ${hm(next.s)}` : "출고 준비" });
        break;
      }
      case "TURN": {
        // 종착역 회차: 출발 신호는 출발 4분 30초 전, 그리고 출발
        const go = segs[i + 1];
        if (go?.type === "DRIVE" && !s.cont && !/승강장/.test(s.text || "")) {
          const slack = go.s - s.s; // 회차 여유 (출발 − 도착)
          const tinfo = { where: s.where, no: go.leg.no, arr: s.s, dep: go.s };
          out.push({ t: go.s - 4.5, imp: 3, turn: tinfo, title: "출발 신호", sub: `${s.where} ${go.leg.no} ${hms(go.s)} 출발 · 회차 ${dur(slack)}` });
          const rs = go.leg.k === "R" ? " (회송 · 입고행)" : "";
          out.push({ t: go.s, imp: 3, turn: tinfo, title: `${s.where} ${go.leg.no} 출발${rs}`, sub: `회차 ${dur(slack)} · → ${go.leg.to} ${hm(go.e)} 도착` });
        }
        break;
      }
      case "MEAL":
        out.push({ t: s.s, imp: 1, title: "식사", sub: placeLabel(s) });
        break;
      case "S_WAIT":
      case "B_WAIT":
        if (/출고 입력/.test(s.text)) out.push({ t: s.s, imp: 2, title: "출고 입력", sub: `출고 ${RULES.inputBefore}분 전 · ${placeLabel(s)}` });
        else if (prev?.type === "MEAL") out.push({ t: s.s, imp: 2, title: "대기실 복귀", sub: placeLabel(s) });
        else if (/종무/.test(s.text)) out.push({ t: s.s, imp: 2, title: "종무 입력", sub: placeLabel(s) });
        else if (/퇴근/.test(s.text)) out.push({ t: s.s, imp: 1, title: "기지 도착", sub: "퇴근 준비" });
        break;
      case "S_BUS":
      case "B_BUS":
        out.push({ t: s.s, imp: 2, title: "셔틀 승강장으로", sub: s.text });
        break;
      case "BUS":
        out.push({ t: s.s, imp: 3, alt: s.alt, holders: s.alt != null ? holdersOf(crew, me, s) : null, bus: !/셔틀 없음/.test(s.text), title: /셔틀 없음/.test(s.text) ? s.text : `셔틀 출발 ${hm(s.s)}`, sub: s.text.replace(/^\d\d:\d\d /, "") });
        break;
      case "DRIVE": {
        const L = s.leg;
        if (L.k === "F") out.push({ t: s.s, imp: 3, title: `${L.no} 출고`, sub: `${L.from} → ${L.to}` });
        else if (prev?.type === "TURN" && segs[i - 2]?.type === "SLEEP")
          // 역 주박 뒤 첫 열차: 차받기 아님
          out.push({ t: s.s, imp: 3, title: `${L.from} ${L.no} 첫 열차 출발`, sub: `${L.from} 주박 → ${L.to} ${hm(s.e)} 도착` });
        else if ((prev?.type === "TURN" && prev.cont) || (prev?.type === "DRIVE" && String(prev.leg.no).replace(/\D/g, "") === String(L.no).replace(/\D/g, "")))
          // 같은 열차 이어서 (입고 등) — 차받기 아님
          out.push({ t: s.s, imp: 2, title: `${L.from} ${L.no} ${L.k === "G" ? "입고" : "이어서 출발"}`, sub: `${L.from} → ${L.to} ${hm(s.e)} 도착` });
        else if (!(prev?.type === "TURN" && !/승강장/.test(prev.text || "")))
          // 차받기 · 승계 시각은 항상 표시 (승강장으로 나가는 시각이 지나도 남아 있게)
          {
            const g = giverOf(crew, me, L);
            const where = L.take ? "" : `${L.to} ${hm(s.e)} 도착`;
            out.push({ t: s.s, imp: 3, title: `${L.from} ${L.no} 차받기 · 승계`, sub: g ? `← ${who(g)}에게 받음${where ? ` · ${where}` : ""}` : L.take ? "" : `${L.from} → ${where}`, swap: g ? { dir: "in", w: g, where: L.from, no: L.no, t: s.s, dest: L.to } : null });
            // 출무 입력: 차타기 30분 전까지 (그날 첫 차는 출근이 곧 출무라 뺌, 내리고 바로 타면 내린 뒤 입력으로 대신)
            let pj = i - 1;
            while (pj >= 0 && segs[pj].type !== "DRIVE") pj--;
            const prevArr = pj >= 0 ? segs[pj].e : null;
            const due = s.s - RULES.backBefore;
            if (prevArr != null && prevArr + RULES.enter < due - 1)
              out.push({ t: due, imp: 3, punch: true, title: "중간출무 입력", sub: `${L.from} ${L.no} ${hm(s.s)} 승계 · ${RULES.backBefore}분 전까지` });
          }
        const nx = segs[i + 1];
        if (nx?.type === "TURN" && nx.cont) {
          const go = segs[i + 2];
          out.push({ t: s.e, imp: 2, title: `${L.to} 도착 · ${go?.type === "DRIVE" ? `${go.leg.no} ${go.leg.k === "G" ? "입고" : "이어서"}` : "정차"}`, sub: go?.type === "DRIVE" ? `${hm(go.s)} 출발 → ${go.leg.to}` : "" });
        } else if (nx?.type === "TURN" && !/승강장/.test(nx.text || "")) {
          const go = segs[i + 2];
          // 회차 여유 = 시발역 출발 − 종착역 도착
          out.push({
            t: s.e,
            imp: 3,
            turn: go?.type === "DRIVE" ? { where: L.to, no: go.leg.no, arr: s.e, dep: go.s } : null,
            title: go?.type === "DRIVE" ? `${L.to} 도착 · 회차 ${dur(go.s - s.e)}` : `${L.to} 도착 · 회차`,
            sub: `${L.no} ${L.to}행 · ` + (go?.type === "DRIVE" ? `${hms(s.e)} 도착 → ${hms(go.s)} ${go.leg.no} 출발 · 신호 ${hms(go.s - 4.5)}` : ""),
          });
        } else if (nx?.type === "DRIVE" && String(nx.leg.no).replace(/\D/g, "") === String(L.no).replace(/\D/g, "")) {
          // 같은 열차 바로 이어짐 (출고 → 영업 등): 따로 할 일 없음
        } else if (!nx || (nx.type !== "TURN" && !(nx.type === "S_PLAT" && nx.e - nx.s < 25))) {
          const k = L.k === "G" ? null : takerOf(crew, me, L);
          const ride = rideAfter(segs, i, s.e);
          out.push({
            t: s.e,
            imp: k ? 3 : 2,
            title: L.k === "G" ? "입고 끝" : k ? `${L.to} 하차 · ${k.dia} ${k.name}에게 교대` : `${L.to} 도착 · 하차`,
            sub: (k ? `${L.no} ${k.leg.take || k.leg.dep - L.arr >= 3 ? L.to : k.leg.to}행 · ${k.depot} ${k.dia} ${k.name}` : L.k === "G" ? `${L.no}` : `${L.no} ${L.to}행`) + (ride ? ` · ${ride}` : ""),
            swap: k ? { dir: "out", w: k, where: L.to, no: L.no, t: s.e, plan: takerPlan(crew, k, L), dest: k.leg.take || k.leg.dep - L.arr >= 3 ? L.to : k.leg.to } : null,
          });
        }
        break;
      }
      default:
    }
  });
  // 비번 아침: 첫 열차 1시간 전까지 입력 (기지 출고는 기지에서, 역 주박은 운용에 전화)
  const si = segs.findIndex((x) => (x.type === "B_SLEEP" || x.type === "SLEEP") && x.s % 1440 < 1);
  if (si >= 0) {
    const sl = segs[si];
    const fd = segs.find((x, j) => j > si && x.type === "DRIVE");
    if (fd) {
      const L = fd.leg;
      const at = L.k === "F" || sl.type === "SLEEP" ? L.dep - 60 : L.dep - 30; // 역 승계면 30분 전 입력
      if (sl.type === "SLEEP") out.push({ t: at, imp: 3, title: `운용에 전화로 입력`, sub: `${sl.where} 주박 · 첫 열차 ${L.no} ${hm(L.dep)} 1시간 전까지` });
      else out.push({ t: at, imp: 3, title: L.k === "F" ? "출고 입력 (기지)" : "입력 (기지)", sub: `${L.no} ${hm(L.dep)} ${L.k === "F" ? "출고 1시간" : `${L.from} 승계 30분`} 전까지` });
      if (sl.type === "B_SLEEP") out.push({ t: sl.e, imp: 2, title: "기상", sub: `${L.no} ${hm(L.dep)} ${L.k === "F" ? "출고" : L.from}` });
    }
  }
  const last = segs[segs.length - 1];
  if (last?.type === "B_SLEEP" && last.s >= 1) out.push({ t: last.s, imp: 2, title: "야간기지입고 · 휴게", sub: "다음날 첫 열차 1시간 전까지 입력" });
  else if (last) out.push({ t: last.e, imp: 2, title: "퇴근", sub: "" });
  out.sort((a, b) => a.t - b.t);
  // 같은 시각(1분 안) 할 일은 하나로 합치기
  const merged = [];
  for (const a of out) {
    const p = merged[merged.length - 1];
    if (p && Math.abs(p.t - a.t) < 1) {
      // 같은 시각 할 일: 중요한 쪽이 제목, 나머지는 아랫줄로
      const [main, sub] = a.imp > p.imp ? [a, p] : [p, a];
      const extra = /셔틀/.test(main.sub || "") && /셔틀/.test(sub.title) ? null : sub.title; // 셔틀 안내 중복 빼기
      merged[merged.length - 1] = { ...main, sub: [main.sub, extra].filter(Boolean).join(" · "), bus: main.bus || sub.bus, alt: main.alt ?? sub.alt, holders: main.holders || sub.holders, swap: main.swap || sub.swap };
    } else merged.push({ ...a });
  }
  return merged;
}

// 근무 중이면 { now, acts } — 아니면 null
export function useNextUp({ depot, row, inOut, holidaySet, crew, me }) {
  const [t, setT] = React.useState(nowMin);
  React.useEffect(() => {
    const id = setInterval(() => setT(nowMin()), 5000);
    const vis = () => document.visibilityState === "visible" && setT(nowMin());
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  const dayKey = new Date().toDateString();
  const segs = React.useMemo(() => {
    if (!row || !SITES.includes(depot)) return [];
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tm = new Date(today);
      tm.setDate(tm.getDate() + 1);
      return buildTimeline({ depot, row, inOut, date: today, holidaySet, nextDayType: dayTypeOf(tm, holidaySet) }).segs;
    } catch {
      return [];
    }
  }, [depot, row?.dia, inOut?.in, inOut?.out, holidaySet, dayKey]);
  // 야간이면 다음날 비번 아침(주박 → 입력 → 첫 열차)까지 이어서
  const morning = React.useMemo(() => {
    const n = typeof row?.dia === "number" ? row.dia : null;
    if (n == null || !isNightDia(depot, n) || !SITES.includes(depot)) return [];
    try {
      const tm = new Date();
      tm.setHours(0, 0, 0, 0);
      tm.setDate(tm.getDate() + 1);
      return buildTimeline({ depot, row: { dia: `${n}~` }, inOut: null, date: tm, holidaySet }).segs.map((s) => ({ ...s, s: s.s + 1440, e: s.e + 1440, ...(s.leg ? { leg: { ...s.leg, dep: s.leg.dep + 1440, arr: s.leg.arr + 1440 } } : {}) }));
    } catch {
      return [];
    }
  }, [depot, row?.dia, holidaySet, dayKey]);
  if (!segs.length) return null;
  const start = segs[0].s,
    end = Math.max(segs[segs.length - 1].e, morning.length ? morning[morning.length - 1].e : 0);
  // 출근 30분 전부터 퇴근(야간이면 다음날 아침)까지
  if (t < start || t > end) return null;
  const acts = [...actionsOf(segs, crew, me), ...(morning.length ? actionsOf(morning, crew, me) : [])].filter((a) => a.t > t - 0.5).sort((a, b) => a.t - b.t);
  if (!acts.length) return null;
  return { t, acts, segs: morning.length ? [...segs, ...morning] : segs };
}

// 홈 "오늘" 카드 자리에 들어가는 다음 할 일 카드
// 작게 2줄(잘림 없이) → 누르면 아래로 자세히 (달력 위에 겹쳐서 열림 · 달력 크기 그대로)
export default function NextUp({ data, dia, outTime, night, onOpen, kind, phoneOf }) {
  const [open, setOpen] = React.useState(false); // "full" = 본문 눌러 자세히
  // 더보기(원래 펼쳐 보이던 것) 펼침 상태 기억
  const [more, setMore] = React.useState(() => {
    try { return localStorage.getItem("nx_more") !== "0"; } catch { return true; }
  });
  const toggleMore = (e) => {
    e.stopPropagation();
    setMore((m) => {
      try { localStorage.setItem("nx_more", m ? "0" : "1"); } catch {}
      return !m;
    });
    setTimeout(() => window.dispatchEvent(new Event("nx-fold")), 0);
  };
  const cardRef = React.useRef(null);
  // 내용 높이가 바뀌면(교대·셔틀 줄이 생기거나 없어지면) 카드 칸 높이를 다시 맞춤 → 빈 공간 안 남게
  const innerRef = React.useRef(null);
  React.useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let last = null;
    const ro = new ResizeObserver(() => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (last != null && Math.abs(h - last) > 2) window.dispatchEvent(new Event("nx-fold"));
      last = h;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!data]);
  const [top, setTop] = React.useState(0);
  React.useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    setTop(Math.round(r.bottom + 6));
  }, [open]);
  React.useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("resize", close);
    window.addEventListener("popstate", close);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("popstate", close);
    };
  }, [open]);
  if (!data) return null;
  const { t, acts } = data;
  const [a0, ...rest] = acts;
  const m0 = a0.t - t;
  const urg = m0 <= 5 ? "hot" : m0 <= 15 ? "soon" : "";
  // 회차 중이거나 곧 회차면 회차 줄, 교대·하차 뒤 셔틀이면 셔틀 줄
  const turnAct = (acts.slice(0, 3).find((a) => a.turn && a.turn.dep - t <= 40) || {}).turn || null;
  // 교대(받기·넘기기) 상대: 1시간 안에 있으면
  const swapAct = (acts.find((a) => a.swap && a.swap.t - t <= 60 && a.swap.t >= t - 2) || {}).swap || null;
  const busAct = turnAct ? null : acts.slice(0, 5).find((a) => a.bus && a.t - a0.t <= 40 && a !== a0) || null;
  const swapInTitle = swapAct && a0.title.includes(swapAct.w.name);
  const moreHint = [swapAct ? "교대" : null, turnAct ? "회차" : null, busAct ? "셔틀" : null, rest.length ? `다음 ${rest.length}개` : null].filter(Boolean).join(" · ");
  const bandsEl = (
    <>
        {swapAct && (
          <div className={"nx-swap " + swapAct.dir}>
            <Users size={16} />
            <span className="nx-swap-lb">{swapAct.dir === "in" ? "받는 사람" : "넘길 사람"}</span>
            <b>
              {swapAct.w.depot} {swapAct.w.dia} {swapAct.w.name}
            </b>
            <i>{swapAct.t > t ? left(swapAct.t - t).replace(" 남음", "") : "지금"}</i>
            <small>
              {swapAct.where} {swapAct.no}
              {swapAct.dest ? <b className="nx-dest">{swapAct.dest}행</b> : " "}
              {hm(swapAct.t)} · {swapAct.dir === "in" ? "이 사람에게 차 받기" : "이 사람에게 차 넘기기"}
            </small>
            {swapAct.plan?.turn != null && (
              <div className="nx-plan">
                <RefreshCw size={13} />
                <span className="nx-plan-k">{swapAct.plan.where} 회차</span>
                <b className="nx-plan-m">{swapAct.plan.turn}분</b>
                <span className="nx-plan-d">
                  {swapAct.w.name}{swapAct.plan.thru ? ` · ${hm(swapAct.plan.arr)} 도착` : ""} → {swapAct.plan.no} {hm(swapAct.plan.dep)} {swapAct.plan.to}행
                </span>
              </div>
            )}
            {swapAct.plan && swapAct.plan.turn == null && swapAct.plan.thru && (
              <div className="nx-plan">
                <span>
                  {swapAct.w.name} · {swapAct.plan.thru}까지 ({hm(swapAct.plan.arr)} 도착)
                </span>
              </div>
            )}
          </div>
        )}
        {turnAct && (
          <div className="nx-bus nx-turn nx-turn2">
            <RefreshCw size={15} />
            <b>
              {turnAct.where} 회차 <span className="nx-tmin">{dur(turnAct.dep - turnAct.arr)}</span>
            </b>
            <i>{turnAct.dep > t ? `출발 ${left(turnAct.dep - t).replace(" 남음", "")} 전` : "출발"}</i>
            <div className="nx-tgrid">
              <div className={turnAct.arr <= t ? "done" : ""}>
                <em>도착</em>
                <b>{hms(turnAct.arr)}</b>
              </div>
              <div className={turnAct.dep - 4.5 <= t ? "done" : "sig"}>
                <em>신호</em>
                <b>{hms(turnAct.dep - 4.5)}</b>
                <small>{turnAct.dep - 4.5 > t ? `${left(turnAct.dep - 4.5 - t).replace(" 남음", "")} 뒤` : "났음"}</small>
              </div>
              <div className="go">
                <em>출발 {turnAct.no}</em>
                <b>{hms(turnAct.dep)}</b>
              </div>
            </div>
          </div>
        )}
        {(() => {
          // 셔틀: 곧 탈 셔틀은 따로 크게
          const b = busAct;
          if (!b) return null;
          const drop = acts.find((a) => a.t <= b.t && /하차|도착/.test(a.title));
          return (
            <div className="nx-bus">
              <Bus size={16} />
              <b>{hm(b.t)} 셔틀</b>
              <span>{String(b.sub || "").replace(/ · 놓치면 \d\d:\d\d/, "")}</span>
              <i>{left(b.t - t)}</i>
              {drop && drop !== b && <small>내린 뒤 {Math.round(b.t - drop.t)}분{b.alt != null ? ` · 놓치면 ${hm(b.alt)} (${left(b.alt - t)})` : ""}</small>}
              {b.holders?.length > 0 && b.t >= t && (
                <div className="nx-hold" onClick={(e) => e.stopPropagation()}>
                  <em>잡아달라고 전화</em>
                  {b.holders.map((h) => {
                    const num = String(phoneOf?.(h.name, h.depot) || "").replace(/[^0-9+]/g, "");
                    const label = `${String(h.depot).charAt(0)} ${h.dia} ${h.name} · ${h.how}`;
                    return num.length >= 7 ? (
                      <span
                        key={h.id}
                        role="link"
                        className="call"
                        aria-label={`${h.name}에게 전화`}
                        onClick={(e) => {
                          e.stopPropagation();
                          window.location.href = `tel:${num}`;
                        }}
                      >
                        <Phone size={13} /> {label}
                      </span>
                    ) : (
                      <span key={h.id}>{label}</span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
    </>
  );
  const chipsEl = (
    <>
        {rest.length > 0 && (
          <div className="nx-rest">
            {rest.filter((a) => a !== busAct && !(turnAct && a.turn)).slice(0, 4).map((a, i) => (
              <span key={i} className={a.imp >= 3 ? "imp" : ""}>
                <b>{hms(a.t)}</b> {a.title}
                <i>{left(a.t - t).replace(" 남음", "")}</i>
              </span>
            ))}
          </div>
        )}
    </>
  );
  const panel =
    open === "full" &&
    ReactDOM.createPortal(
      <div className="nx-ov" onClick={() => setOpen(false)}>
        <div className="nx-pop full" style={{ top, maxHeight: `calc(100dvh - ${top}px - 90px)` }} onClick={(e) => e.stopPropagation()}>
        {bandsEl}
        {open === "full" && rest.length > 0 && (
          <div className="nx-list">
            {rest.filter((a) => a !== busAct && !(turnAct && a.turn)).map((a, i) => (
              <div key={i} className={"nx-li" + (a.imp >= 3 ? " imp" : "")}>
                <b>{hms(a.t)}</b>
                <span>
                  {a.title}
                  {a.sub ? <small>{a.sub}</small> : null}
                </span>
                <i>{left(a.t - t).replace(" 남음", "")}</i>
              </div>
            ))}
          </div>
        )}
          {<div className="nx-pop-btns">
            <button
              type="button"
              className="ui-btn"
              onClick={() => {
                setOpen(false);
                onOpen?.();
              }}
            >
              그날 근무 자세히 <ChevronRight size={15} />
            </button>
            <button type="button" className="ui-btn primary" onClick={() => setOpen(false)}>
              닫기 <ChevronUp size={15} />
            </button>
          </div>}
        </div>
      </div>,
      document.body
    );
  return (
    <>
      <button ref={cardRef} type="button" className={"nx ui-today nx-c " + urg + (open ? " on" : "")} onClick={() => setOpen((o) => (o === "full" ? false : "full"))}>
        <div ref={innerRef} style={{ flex: 1, minWidth: 0, alignSelf: "flex-start" }}>
          <div className="nx-top">
            <span className="nx-lb">
              <BellRing size={13} /> 다음 할 일
            </span>
            <span className="nx-go">
              <b className={"k-" + (kind || "day")}>{dia}</b>
              {outTime && outTime !== "-" ? ` · 퇴근 ${outTime}${night ? " 다음날" : ""}` : ""}
              <ChevronRight size={13} />
            </span>
          </div>
          <div className="nx-main">
            <div className="nx-left">
              <b>{left(m0)}</b>
              <small>{hms(a0.t)}</small>
            </div>
            <div className="nx-what nx-wrap">
              <b>{a0.title}</b>
              {a0.sub && <small>{a0.sub}</small>}
              {!more && swapAct && !swapInTitle && !(a0.sub || "").includes(swapAct.w.name) ? (
                <small className={"nx-c-swap " + swapAct.dir}>
                  {swapAct.dir === "in" ? "← " : "→ "}
                  {swapAct.w.depot} {swapAct.w.dia} {swapAct.w.name}
                  {swapAct.dir === "in" ? "에게 받음" : "에게 넘김"}
                </small>
              ) : null}
            </div>
          </div>
          {more && (
            <div className="nx-inline">
              {bandsEl}
              {chipsEl}
            </div>
          )}
          {(moreHint || more) && (
            <span className="nx-more" role="button" aria-label={more ? "접기" : "더보기"} onClick={toggleMore}>
              {more ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {more ? "접기" : "더보기"}
              {!more && moreHint ? <em>{moreHint}</em> : null}
            </span>
          )}
        </div>
      </button>
      {panel}
    </>
  );
}
