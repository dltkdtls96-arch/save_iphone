// 본선 노선도 — 세로 노선. 내가 운전 중이면 내 방향이 오른쪽, 아니면 상선(위로 가는 쪽)이 오른쪽
import React from "react";
import { TrainFront } from "lucide-react";
import { trainPos, STATIONS } from "../crew/engine";

const ROW = 24;
const KEY_ST = new Set(["설화명곡", "대곡", "진천", "반월당1", "동대구역", "방촌", "안심", "하양", "문양", "이곡", "반월당", "수성구청", "사월", "영남대"]);

export function LineMap({ now, t, onOpen, myId, track, stations = STATIONS, firstDepot = "안심", secondDepot = "월배" }) {
  const STATIONS_ = stations;
  // 오른쪽에 둘 방향: 내가 본선 운전 중이면 내 열차 방향, 아니면 상선(위쪽 = 노선 첫 역 방향)
  const myDir = React.useMemo(() => {
    const me = now.find((p) => p.id === myId);
    if (me?.cur?.type !== "DRIVE" || me.cur.leg?.take) return null;
    const tp = trainPos(me.cur.leg, t);
    return tp && !tp.base ? tp.dir : null;
  }, [now, myId, t]);
  const rightDir = myDir ?? -1;
  // 열차번호별 구간 → 진짜 행선지 (중간에 교대하는 역은 따로)
  const legsByNo = React.useMemo(() => {
    const m = new Map();
    for (const p of now)
      for (const sg of p.segs || [])
        if (sg.type === "DRIVE" && sg.leg?.no) {
          if (!m.has(sg.leg.no)) m.set(sg.leg.no, []);
          m.get(sg.leg.no).push(sg.leg);
        }
    return m;
  }, [now.length, now[0]?.segs]);
  const isLine1 = stations[0] === "설화명곡";
  // 열차는 계속 가는데 기관사만 바뀌는 역 (예: 대곡) — 노선도에 ⇄ 표시
  const swapSt = React.useMemo(() => {
    const set = new Set();
    for (const arr of legsByNo.values())
      for (const L of arr) {
        if (/기지$/.test(L.to)) continue;
        if (arr.some((x) => x !== L && x.from === L.to && x.dep >= L.arr - 1 && x.dep <= L.arr + 12)) set.add(L.to);
      }
    return set;
  }, [legsByNo]);
  const terminusOf = (leg, dir) => {
    let L = leg;
    for (let k = 0; k < 6; k++) {
      const nx = (legsByNo.get(L.no) || []).find((x) => x !== L && x.from === L.to && x.dep >= L.arr - 1 && x.dep <= L.arr + 12);
      if (!nx) break;
      L = nx;
    }
    let to = L.to;
    // 1호선 상선은 모두 설화명곡행 (기지로 들어가는 것만 빼고)
    if (isLine1 && dir < 0 && !/기지$/.test(to)) to = "설화명곡";
    return to;
  };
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
        {
          const term = terminusOf(c.leg, tp.dir);
          // 행선지 전에 내리는 역 = 교대역 (예: 대곡에서 교대)
          const swap = c.leg.to !== term && !/기지$/.test(c.leg.to) ? c.leg.to : null;
          (tp.dir === rightDir ? R : L).push({ p, pos: tp.pos, no: c.leg.no, dir: tp.dir, to: term, swap });
        }
      } else if (c.type === "TURN" || c.type === "SLEEP") {
        const i = STATIONS_.indexOf(c.where);
        if (i >= 0) I.push({ p, pos: i, no: c.type === "SLEEP" ? "주박" : "회차" });
      }
    }
    const lay = (arr) => {
      arr.sort((a, b) => a.pos - b.pos);
      let last = -99;
      for (const x of arr) {
        let y = x.pos * ROW + ROW / 2 - 12;
        if (y < last + 26) y = last + 26;
        x.y = y;
        last = y;
      }
      return arr;
    };
    // 회차·주박은 왼쪽 열에 같이 (오른쪽은 내 방향만 깔끔하게)
    return { left: lay([...L, ...I.map((x) => ({ ...x, idle: true }))]), right: lay(R), idle: I.length };
  }, [now, t, STATIONS_, rightDir]);
  const H = Math.max(STATIONS_.length * ROW, ...left.map((x) => x.y + 28), ...right.map((x) => x.y + 28));
  const cls = (x, side) =>
    "cm-train " + side + (x.idle ? " idle" : "") + " " + (x.p.depot === firstDepot ? "an" : "wol") + (x.p.id === myId ? " me" : "") + (track.includes(x.p.id) ? " tr" : "");
  const top = STATIONS_[0].replace(/1$/, ""),
    bot = STATIONS_[STATIONS_.length - 1].replace(/1$/, "");
  const line1 = STATIONS_[0] === "설화명곡";
  const dirName = (d) => (d < 0 ? (line1 ? "상선 · " : "") + top + " 방향" : (line1 ? "하선 · " : "") + bot + " 방향");
  // 행선지 짧게 (기지로 들어가면 입고)
  const dest = (to) => (/기지$/.test(to || "") ? "입고" : String(to || "").replace(/역$/, "").replace(/1$/, "").slice(0, 2));
  const train = (x, side) => (
    <button key={x.p.id} type="button" className={cls(x, side)} style={{ top: x.y }} onClick={() => onOpen(x.p.id)}>
      {x.idle ? (
        <i className="cm-arr idle">{x.no}</i>
      ) : (
        <strong className={"cm-dest d-" + dest(x.to)} aria-label={`${x.to}행`}>
          <i className="cm-dir">{x.dir < 0 ? "▲" : "▼"}</i>
          {dest(x.to)}
        </strong>
      )}
      {!x.idle && <em>{x.no}</em>}
      <b>{x.p.dia}</b>
      <span className={String(x.p.name).length > 3 ? "long" : ""}>{x.p.name}</span>
    </button>
  );

  return (
    <div className="cm-line">
      <div className="cm-site-h">
        <TrainFront size={15} /> 본선 <small>운전 {left.length + right.length - idle}명</small>
      </div>
      <div className="cm-dirs">
        <span>
          {rightDir < 0 ? "▼ " : "▲ "}
          {dirName(-rightDir)}
        </span>
        <span>
          {dirName(rightDir)}
          {myDir != null ? " · 내 열차" : ""} {rightDir < 0 ? "▲" : "▼"}
        </span>
      </div>
      <div className="cm-legend">
        <span><i className="an" /> {firstDepot}</span>
        <span><i className="wol" /> {secondDepot}</span>
        <span className="muted">▲▼ 가는 쪽 · 행선지 · 열차번호 · 역 이름 옆 ⇄ = 기관사 교대역</span>
      </div>
      <div className="cm-track" style={{ height: H }}>
        <div className="cm-rail" style={{ height: STATIONS_.length * ROW - ROW }} />
        {STATIONS_.map((s, i) => (
          <div key={s} className={"cm-st" + (KEY_ST.has(s) ? " key" : "")} style={{ top: i * ROW }}>
            <span>
              {s.replace(/1$/, "")}
              {swapSt.has(s) && <i className="cm-stswap" title="여기서 기관사 교대">⇄</i>}
            </span>
          </div>
        ))}
        {left.map((x) => train(x, "l"))}
        {right.map((x) => train(x, "r"))}
      </div>
    </div>
  );
}
export default LineMap;
