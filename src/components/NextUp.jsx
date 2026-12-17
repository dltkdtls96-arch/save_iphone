// 홈 맨 위 — 근무 중일 때 "다음 할 일" (승강장 이동·출고 입력·대기실 복귀·셔틀·하차·퇴근)
import React from "react";
import { BellRing, ChevronRight } from "lucide-react";
import { buildTimeline, hm, placeLabel, dayTypeOf, RULES } from "../crew/engine";

const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};
const left = (m) => {
  const x = Math.max(0, Math.ceil(m));
  if (x < 1) return "지금";
  if (x < 60) return `${x}분 남음`;
  return `${Math.floor(x / 60)}시간${x % 60 ? ` ${x % 60}분` : ""} 남음`;
};

// 타임라인 → 할 일 목록
export function actionsOf(segs) {
  const out = [];
  segs.forEach((s, i) => {
    const prev = segs[i - 1];
    switch (s.type) {
      case "S_PLAT": {
        const no = (s.text.match(/(\S+) 승계/) || [])[1];
        const next = segs[i + 1];
        if (prev?.type === "DRIVE") {
          // 내리자마자 같은 승강장에서 이어 타기 (승계는 DRIVE 쪽에서 따로 넣음)
          out.push({ t: s.s, imp: 2, title: `${prev.leg.to} 도착 · 승강장 대기`, sub: next?.type === "DRIVE" ? `${next.leg.no} 승계 ${hm(next.s)}` : "" });
        } else if (next?.type === "DRIVE") out.push({ t: s.s, imp: 3, title: "승강장으로 나가기", sub: `${next.leg.from} ${next.leg.no} 승계 ${hm(next.s)}` });
        else if (no) out.push({ t: s.s, imp: 3, title: "승강장으로 나가기", sub: `${no} 승계` });
        break;
      }
      case "B_YARD": {
        const next = segs[i + 1];
        out.push({ t: s.s, imp: 3, title: "출고선으로 이동", sub: next?.type === "DRIVE" ? `${next.leg.no} 출고 ${hm(next.s)}` : "출고 준비" });
        break;
      }
      case "MEAL":
        out.push({ t: s.s, imp: 1, title: "식사", sub: placeLabel(s) });
        break;
      case "S_WAIT":
      case "B_WAIT":
        if (/출고 입력/.test(s.text)) out.push({ t: s.s, imp: 2, title: "출고 입력", sub: `출고 ${RULES.inputBefore}분 전 · ${placeLabel(s)}` });
        else if (prev?.type === "MEAL") out.push({ t: s.s, imp: 3, title: "대기실 복귀 · 입력", sub: `승계 ${RULES.backBefore}분 전까지 · ${placeLabel(s)}` });
        else if (/종무/.test(s.text)) out.push({ t: s.s, imp: 2, title: "종무 입력", sub: placeLabel(s) });
        else if (/퇴근/.test(s.text)) out.push({ t: s.s, imp: 1, title: "기지 도착", sub: "퇴근 준비" });
        break;
      case "S_BUS":
      case "B_BUS":
        out.push({ t: s.s, imp: 2, title: "셔틀 승강장으로", sub: s.text });
        break;
      case "BUS":
        out.push({ t: s.s, imp: 3, title: /셔틀 없음/.test(s.text) ? s.text : `셔틀 출발 ${hm(s.s)}`, sub: s.text.replace(/^\d\d:\d\d /, "") });
        break;
      case "DRIVE": {
        const L = s.leg;
        if (L.k === "F") out.push({ t: s.s, imp: 3, title: `${L.no} 출고`, sub: `${L.from} → ${L.to}` });
        else if (!(prev?.type === "TURN" && !/승강장/.test(prev.text || "")))
          // 차받기 · 승계 시각은 항상 표시 (승강장으로 나가는 시각이 지나도 남아 있게)
          out.push({ t: s.s, imp: 3, title: `${L.from} ${L.no} 차받기 · 승계`, sub: `${L.from} → ${L.to} ${hm(s.e)} 도착` });
        const nx = segs[i + 1];
        if (nx?.type === "TURN" && !/승강장/.test(nx.text || "")) {
          const go = segs[i + 2];
          out.push({ t: s.e, imp: 1, title: `${L.to} 회차`, sub: go?.type === "DRIVE" ? `${go.leg.no} ${hm(go.s)} 출발` : "" });
        } else if (!nx || (nx.type !== "TURN" && !(nx.type === "S_PLAT" && nx.e - nx.s < 25)))
          out.push({ t: s.e, imp: 2, title: L.k === "G" ? "입고 끝" : `${L.to} 도착 · 하차`, sub: `${L.no}` });
        break;
      }
      default:
    }
  });
  const last = segs[segs.length - 1];
  if (last) out.push({ t: last.e, imp: 2, title: "퇴근", sub: "" });
  out.sort((a, b) => a.t - b.t);
  // 같은 시각(1분 안) 할 일은 하나로 합치기
  const merged = [];
  for (const a of out) {
    const p = merged[merged.length - 1];
    if (p && Math.abs(p.t - a.t) < 1) {
      p.title = `${p.title} · ${a.title}`;
      p.imp = Math.max(p.imp, a.imp);
      if (!p.sub) p.sub = a.sub;
    } else merged.push({ ...a });
  }
  return merged;
}

// 근무 중이면 { now, acts } — 아니면 null
export function useNextUp({ depot, row, inOut, holidaySet }) {
  const [t, setT] = React.useState(nowMin);
  React.useEffect(() => {
    const id = setInterval(() => setT(nowMin()), 15000);
    const vis = () => document.visibilityState === "visible" && setT(nowMin());
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  const dayKey = new Date().toDateString();
  const segs = React.useMemo(() => {
    if (!row || (depot !== "안심" && depot !== "월배")) return [];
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
  if (!segs.length) return null;
  const start = segs[0].s,
    end = segs[segs.length - 1].e;
  // 출근 30분 전부터 퇴근까지
  if (t < start || t > end) return null;
  const acts = actionsOf(segs).filter((a) => a.t > t - 0.5);
  if (!acts.length) return null;
  return { t, acts };
}

// 홈 "오늘" 카드 자리에 들어가는 다음 할 일 카드
export default function NextUp({ data, dia, outTime, night, onOpen, kind }) {
  if (!data) return null;
  const { t, acts } = data;
  const [a0, ...rest] = acts;
  const m0 = a0.t - t;
  const urg = m0 <= 5 ? "hot" : m0 <= 15 ? "soon" : "";
  return (
    <button type="button" className={"nx ui-today " + urg} onClick={onOpen}>
      <div style={{ flex: 1, minWidth: 0 }}>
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
            <small>{hm(a0.t)}</small>
          </div>
          <div className="nx-what">
            <b>{a0.title}</b>
            {a0.sub && <small>{a0.sub}</small>}
          </div>
        </div>
        {rest.length > 0 && (
          <div className="nx-rest">
            {rest.slice(0, 4).map((a, i) => (
              <span key={i} className={a.imp >= 3 ? "imp" : ""}>
                <b>{hm(a.t)}</b> {a.title}
                <i>{left(a.t - t).replace(" 남음", "")}</i>
              </span>
            ))}
          </div>
        )}
      </div>
    </button>
  );
}
