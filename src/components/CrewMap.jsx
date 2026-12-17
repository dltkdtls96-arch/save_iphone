// 본선 노선도 — 세로 노선, 왼쪽 상선(하양→설화명곡) · 오른쪽 하선(설화명곡→하양)
import React from "react";
import { TrainFront } from "lucide-react";
import { trainPos, STATIONS } from "../crew/engine";

const ROW = 24;
const KEY_ST = new Set(["설화명곡", "대곡", "진천", "반월당1", "동대구역", "방촌", "안심", "하양", "문양", "이곡", "반월당", "수성구청", "사월", "영남대"]);

export function LineMap({ now, t, onOpen, myId, track, stations = STATIONS, firstDepot = "안심" }) {
  const STATIONS_ = stations;
  const { left, right, idle } = React.useMemo(() => {
    const L = [],
      R = [],
      I = [];
    for (const p of now) {
      const c = p.cur;
      if (!c) continue;
      if (c.type === "DRIVE") {
        if (c.leg?.take) continue;
        const tp = trainPos(c.leg, t);
        if (!tp) continue;
        (tp.dir > 0 ? R : L).push({ p, pos: tp.pos, no: c.leg.no });
      } else if (c.type === "TURN" || c.type === "SLEEP") {
        const i = STATIONS_.indexOf(c.where);
        if (i >= 0) I.push({ p, pos: i, no: c.type === "SLEEP" ? "주박" : "회차" });
      }
    }
    const lay = (arr) => {
      arr.sort((a, b) => a.pos - b.pos);
      let last = -99;
      for (const x of arr) {
        let y = x.pos * ROW + ROW / 2 - 11;
        if (y < last + 23) y = last + 23;
        x.y = y;
        last = y;
      }
      return arr;
    };
    // 회차·주박은 오른쪽 열에 같이
    return { left: lay(L), right: lay([...R, ...I.map((x) => ({ ...x, idle: true }))]), idle: I.length };
  }, [now, t, STATIONS_]);
  const H = Math.max(STATIONS_.length * ROW, ...left.map((x) => x.y + 26), ...right.map((x) => x.y + 26));
  const cls = (x, side) =>
    "cm-train " + side + (x.idle ? " idle" : "") + " " + (x.p.depot === firstDepot ? "an" : "wol") + (x.p.id === myId ? " me" : "") + (track.includes(x.p.id) ? " tr" : "");

  return (
    <div className="cm-line">
      <div className="cm-site-h">
        <TrainFront size={15} /> 본선 <small>운전 {left.length + right.length - idle}명</small>
      </div>
      <div className="cm-dirs">
        <span>▲ 상선 (설화명곡 방향)</span>
        <span>하선 (하양 방향) ▼</span>
      </div>
      <div className="cm-track" style={{ height: H }}>
        <div className="cm-rail" style={{ height: STATIONS_.length * ROW - ROW }} />
        {STATIONS_.map((s, i) => (
          <div key={s} className={"cm-st" + (KEY_ST.has(s) ? " key" : "")} style={{ top: i * ROW }}>
            <span>{s.replace(/1$/, "")}</span>
          </div>
        ))}
        {left.map((x) => (
          <button key={x.p.id} type="button" className={cls(x, "l")} style={{ top: x.y }} onClick={() => onOpen(x.p.id)}>
            <em>{x.no}</em>
            <b>{x.p.dia}</b>
            <span>{x.p.name}</span>
          </button>
        ))}
        {right.map((x) => (
          <button key={x.p.id} type="button" className={cls(x, "r")} style={{ top: x.y }} onClick={() => onOpen(x.p.id)}>
            <em>{x.no}</em>
            <b>{x.p.dia}</b>
            <span>{x.p.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
export default LineMap;
