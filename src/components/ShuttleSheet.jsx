// 셔틀 바로 보기 — 지금 있는 곳을 고르면 지금부터 탈 수 있는 가장 빠른 셔틀
import React, { useEffect, useMemo, useState } from "react";
import { Bus, ArrowRight } from "lucide-react";
import BottomSheet from "./ui/BottomSheet";
import { busList, BUS_RIDE } from "../crew/busTT";

const PLACES = [
  { k: "안심역", site: "안심", from: "st", to: "안심기지" },
  { k: "안심기지", site: "안심", from: "base", to: "안심역" },
  { k: "대곡역", site: "월배", from: "st", to: "월배기지" },
  { k: "월배기지", site: "월배", from: "base", to: "대곡역" },
];
const LS = "shuttlePlaceV1";
const LSV = "shuttleViewV1";
const IMG = { 안심: `${import.meta.env.BASE_URL}bus/timetable.png`, 월배: `${import.meta.env.BASE_URL}bus/wolbus.png` };
const hm = (x) => `${String(Math.floor(x / 60) % 24).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
const left = (m) => (m < 1 ? "곧 출발" : m < 60 ? `${m}분 남음` : `${Math.floor(m / 60)}시간 ${m % 60}분 남음`);
const DAY = { 평: "평일", 토: "토요일", 휴: "공휴일" };

// 내 근무 흐름(segs)으로 지금·곧 탈 셔틀 자리 짐작
const ST_OF = { 안심: "안심역", 월배: "대곡역" };
const BA_OF = { 안심: "안심기지", 월배: "월배기지" };
export function guessPlace(segs, t) {
  if (!segs?.length) return null;
  for (const s of segs) {
    if (s.e < t - 1 || s.s > t + 120 || !ST_OF[s.site]) continue;
    const at = s.type === "BUS" ? s.s : s.e;
    if (s.type === "S_BUS" || (s.type === "S_WAIT" && s.orType === "S_BUS")) {
      const b = segs.find((x) => x.type === "BUS" && x.s >= s.e - 0.01 && x.s <= s.e + 1);
      return { k: ST_OF[s.site], at: b ? b.s : at, alt: b?.alt };
    }
    if (s.type === "B_BUS") return { k: BA_OF[s.site], at };
    if (s.type === "BUS") return { k: /기지/.test(s.text) ? ST_OF[s.site] : BA_OF[s.site], at, alt: s.alt };
  }
  const cur = segs.find((s) => t >= s.s && t < s.e);
  if (cur && ST_OF[cur.site]) {
    if (/^B_/.test(cur.type)) return { k: BA_OF[cur.site] };
    if (/^S_/.test(cur.type)) return { k: ST_OF[cur.site] };
  }
  return null;
}

export default function ShuttleSheet({ open, onClose, depot, dayTypeOf, segs }) {
  const [place, setPlace] = useState(() => {
    try {
      const v = localStorage.getItem(LS);
      if (PLACES.some((p) => p.k === v)) return v;
    } catch {}
    return depot === "월배" ? "월배기지" : "안심역";
  });
  const [showPast, setShowPast] = useState(false);
  const [view, setView] = useState(() => {
    try {
      return localStorage.getItem(LSV) === "photo" ? "photo" : "list";
    } catch {
      return "list";
    }
  });
  const pickView = (v) => {
    setView(v);
    try {
      localStorage.setItem(LSV, v);
    } catch {}
  };
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    setShowPast(false);
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, [open]);
  const [auto, setAuto] = useState(null);
  // 열 때마다 근무 흐름으로 자동 선택 (못 짐작하면 마지막 고른 곳)
  useEffect(() => {
    if (!open) return;
    const d = new Date();
    const g = guessPlace(segs, d.getHours() * 60 + d.getMinutes());
    if (g) {
      setPlace(g.k);
      setAuto(g);
    } else setAuto(null);
  }, [open]);
  const pick = (k) => {
    setAuto(null);
    setPlace(k);
    try {
      localStorage.setItem(LS, k);
    } catch {}
  };

  const p = PLACES.find((x) => x.k === place) || PLACES[0];
  const dt = dayTypeOf(now); // 평 · 토 · 휴
  const day = DAY[dt] || "평일";
  const t = now.getHours() * 60 + now.getMinutes();
  const list = useMemo(() => busList(p.site, p.from, day), [p.site, p.from, day]);
  const next = list.filter((x) => x >= t);
  // 자동으로 고른 내 셔틀이 시간표에 있으면 그걸 크게
  const mine = auto && auto.at != null && auto.k === place && auto.at >= t && list.includes(Math.round(auto.at)) ? Math.round(auto.at) : null;
  const first = mine ?? next[0];
  // 다 끊겼으면 내일 첫차
  const tmr = useMemo(() => {
    if (first != null) return null;
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    const td = DAY[dayTypeOf(d)] || "평일";
    return { day: td, at: busList(p.site, p.from, td)[0] };
  }, [first, now, p.site, p.from, dayTypeOf]);

  // 시간별 묶음 (지난 건 흐리게)
  const hours = useMemo(() => {
    const g = new Map();
    for (const x of list) {
      const h = Math.floor(x / 60);
      if (!g.has(h)) g.set(h, []);
      g.get(h).push(x);
    }
    return [...g.entries()];
  }, [list]);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      label="셔틀"
      head={
        <div className="ui-between">
          <div style={{ fontSize: "calc(19px * var(--ui-fs, 1))", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
            <Bus size={20} /> 셔틀
          </div>
          <span className="ui-muted" style={{ fontSize: 13, fontWeight: 600 }}>
            지금 {hm(t)} · {day}
          </span>
        </div>
      }
    >
      <div className="sh-wrap">
        <div className="sh-q">지금 어디 있어요?</div>
        <div className="sh-places">
          {PLACES.map((x) => (
            <button key={x.k} type="button" className={"sh-place" + (x.k === place ? " on" : "")} onClick={() => pick(x.k)}>
              {x.k}
              {auto && x.k === place && <em className="sh-auto">자동</em>}
            </button>
          ))}
        </div>
        {auto && (
          <div className="sh-autonote">
            내 근무 기준 자동 선택 · 틀리면 눌러서 바꾸기
          </div>
        )}

        <div className="sh-seg">
          <button type="button" className={view === "list" ? "on" : ""} onClick={() => pickView("list")}>
            빠른 셔틀
          </button>
          <button type="button" className={view === "photo" ? "on" : ""} onClick={() => pickView("photo")}>
            사진으로 보기
          </button>
        </div>
        {view === "photo" ? (
          <div className="sh-photo">
            <div className="sh-q" style={{ marginTop: 12 }}>
              {p.site === "안심" ? "안심기지 ↔ 안심역" : "월배기지 ↔ 대곡역"} 시간표 <span className="ui-muted">· 눌러서 크게</span>
            </div>
            <a href={IMG[p.site]} target="_blank" rel="noreferrer">
              <img src={IMG[p.site]} alt={`${p.site} 셔틀 시간표`} loading="lazy" />
            </a>
          </div>
        ) : (
          <>
        <div className="sh-dir">
          <b>{p.k}</b> <ArrowRight size={15} /> <b>{p.to}</b>
          <span className="ui-muted"> · 타는 시간 약 {BUS_RIDE}분</span>
        </div>

        {first != null ? (
          <div className="sh-big">
            <div className="l">
              <div className="lab">{mine != null ? (auto?.alt != null ? "내 근무로 탈 셔틀 · 빠듯 (말해서 잡기)" : "내 근무로 탈 셔틀") : "가장 빠른 셔틀"}</div>
              <div className="tm">{hm(first)}</div>
              <div className="ar">{p.to} 도착 약 {hm(first + BUS_RIDE)}</div>
            </div>
            <div className="r">
              {left(first - t)}
              {first === list[list.length - 1] && <div className="sh-lastb">막차</div>}
            </div>
          </div>
        ) : (
          <div className="sh-big end">
            <div className="l">
              <div className="lab">오늘 셔틀은 끝났어요</div>
              <div className="tm sm">{tmr?.at != null ? `내일 첫차 ${hm(tmr.at)}` : "내일 시간표 없음"}</div>
              <div className="ar">{tmr?.day} · 지금은 걸어서 또는 자기차로</div>
            </div>
          </div>
        )}

        {next.filter((x) => x !== first).length > 0 && (
          <div className="sh-next">
            {next.filter((x) => x !== first).slice(0, 3).map((x) => (
              <div key={x} className={"sh-nx" + (x < first ? " early" : "")}>
                <b>{hm(x)}</b>
                <span>
                  {x - t < 1 ? "지금" : x - t < 60 ? `${x - t}분 뒤` : `${Math.floor((x - t) / 60)}시간 ${(x - t) % 60}분 뒤`}{x < first ? " · 더 이름" : ""}{mine != null && x === auto?.alt ? " · 놓치면" : ""}{x === list[list.length - 1] ? <em className="sh-lastb"> · 막차</em> : null}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="sh-q" style={{ marginTop: 14 }}>
          오늘 시간표 <span className="ui-muted">· {p.k} 출발</span>
        </div>
        <div className="sh-tt">
          {!showPast && hours.some(([h]) => h < Math.floor(t / 60)) && (
            <button type="button" className="sh-more" onClick={() => setShowPast(true)}>
              지난 시간 보기
            </button>
          )}
          {hours.filter(([h]) => showPast || h >= Math.floor(t / 60)).map(([h, ms]) => (
            <div key={h} className="sh-row">
              <span className="h">{String(h).padStart(2, "0")}</span>
              <span className="ms">
                {ms.map((x) => (
                  <i key={x} className={x < t ? "past" : x === first ? "nx" : ""}>
                    {String(x % 60).padStart(2, "0")}
                  </i>
                ))}
              </span>
            </div>
          ))}
        </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
