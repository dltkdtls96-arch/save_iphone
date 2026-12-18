// 지금 위치 (GPS 없이 교번 + 시각표 + 셔틀로 추정)
// 구성: 고정 머리(시각·탭·검색) → 나 카드(지금·다음·승계 상대) → 탭별 지도
import React from "react";
import { Phone, MessageSquare, Star, Search, X, Bus, TrainFront, Users, Utensils, ArrowLeftRight, ArrowUpDown, SlidersHorizontal, Heart, Feather, Pencil, Building2 } from "lucide-react";
import BottomSheet from "./ui/BottomSheet";
import { rideAfter } from "./NextUp";
import { LineMap } from "./CrewMap";
import {
  buildTimeline,
  stateAt,
  shortName,
  nextSeg,
  placeKey,
  placeLabel,
  trainSpot,
  trainPos,
  hm,
  opsTeams,
  guideOpen,
  dayTypeOf,
  passTime,
  dirOf,
  STATIONS,
  RULES,
  setRules,
  LINE_SITES,
  lineOfDepot,
  stationsOf,
  BASE_OF,
  ST_OF,
  trainCands,
  addTrain,
} from "../crew/engine";

// 위치 추정 기준 (사용자가 바꿀 수 있음)
const RULE_KEY = "crewRules_v1";
const RULE_DEF = [
  ["preWork", "출근 몇 분 전부터 기지에", 0, 60],
  ["enter", "내린 뒤 대기실 입력까지", 0, 30],
  ["mealMin", "틈이 이보다 짧으면 식사 안 감", 5, 60],
  ["mealMax", "식사 최대 길이", 20, 90],
  ["backBefore", "다음 승계 몇 분 전 대기실 복귀", 10, 60],
  ["platBefore", "몇 분 전 승강장으로", 1, 10],
  ["inputBefore", "출고 몇 분 전 입력", 40, 90],
  ["yardBefore", "출고 몇 분 전 출고선으로", 30, 80],
  ["wakeBefore", "주박 후 첫 열차 몇 분 전 기상", 30, 120],
  ["offSure", "내린 뒤 셔틀까지 이만큼 남으면 대기실 들렀다 감", 5, 20],
  ["offDirect", "이보다 빠듯하면 바로 셔틀 (사이는 반반)", 0, 10],
];
const RULE_DEFAULT = { ...RULES };

// 운용실 · 지도실 명단 (설정에서 바꿀 수 있음)
const STAFF_KEY = "crewStaff_v1";
const STAFF_DEFAULT = {
  안심: {
    guide: ["이정식", "박종태", "임정재", "임민우", "박문우"],
    갑: ["손홍석", "구민혁", "이상훈"],
    을: ["전경구", "김관동", "김병국"],
    병: ["남태문", "박정식", "김현우"],
  },
  월배: { guide: [], 갑: [], 을: [], 병: [] },
  // 운용 근무 시간 (분) — 주간 08:40~18:00, 야간 17:40~다음날 09:00
  opsDayIn: 520,
  opsDayOut: 1080,
  opsNightIn: 1060,
  opsNightOut: 540,
};
const loadStaff = () => {
  try {
    const s = JSON.parse(localStorage.getItem(STAFF_KEY) || "null");
    if (s && typeof s === "object") return { ...STAFF_DEFAULT, ...s, 안심: { ...STAFF_DEFAULT.안심, ...(s.안심 || {}) }, 월배: { ...STAFF_DEFAULT.월배, ...(s.월배 || {}) } };
  } catch {}
  return STAFF_DEFAULT;
};
const splitNames = (s) =>
  String(s || "")
    .split(/[\s,·/]+/)
    .map((x) => x.trim())
    .filter(Boolean);
try {
  const saved = JSON.parse(localStorage.getItem(RULE_KEY) || "null");
  if (saved && typeof saved === "object") setRules(saved);
} catch {}

const TRACK_KEY = "crewTrack_v1";
// 노선별: 1호선 안심·월배 / 2호선 문양·경산
const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};
const diaLabel = (row) => {
  if (!row) return "";
  const d = row.dia;
  if (typeof d === "number") return `${d}D`;
  return String(d ?? "").replace(/\s/g, "");
};
const until = (m) => {
  const x = Math.max(0, Math.round(m));
  if (x < 60) return `${x}분 후`;
  return `${Math.floor(x / 60)}시간${x % 60 ? ` ${x % 60}분` : ""} 후`;
};
const CONF = ["", "추정", "높음", "확실"];

const STEPS = [-10, -5, -1, 1, 3, 5, 10, 30];
// t 시각에 있는 곳이 이어지는 구간 (같은 곳 연달아는 하나로)
function spanAt(segs, t) {
  const i = segs.findIndex((s) => t >= s.s && t < s.e);
  if (i < 0) return null;
  const k = placeKey(segs[i]);
  let a = i,
    b = i;
  while (a > 0 && placeKey(segs[a - 1]) === k) a--;
  while (b < segs.length - 1 && placeKey(segs[b + 1]) === k) b++;
  return { s: segs[a].s, e: segs[b].e };
}

export default function CrewLive({ selectedDepot, myName, parsedByDepot, rowAtDateFor, computeInOut, holidaySet, date, rulesVer: rulesVerProp = 0, extraTop, phoneOf, routeView }) {
  const line = lineOfDepot(selectedDepot);
  const LIVE_DEPOTS = LINE_SITES[line];
  const [ruleTick, setRuleTick] = React.useState(0);
  const [rulesOpen, setRulesOpen] = React.useState(false);
  const rulesVer = rulesVerProp * 1000 + ruleTick;
  const changeRule = (patch) => {
    setRules(patch);
    try {
      const diff = {};
      for (const k of Object.keys(RULE_DEFAULT)) if (RULES[k] !== RULE_DEFAULT[k]) diff[k] = RULES[k];
      localStorage.setItem(RULE_KEY, JSON.stringify(diff));
    } catch {}
    setRuleTick((x) => x + 1);
  };
  // 다른 날 미리 보기: 0 = 오늘
  const [dayOff, setDayOff] = React.useState(0);
  const [dayKey, setDayKey] = React.useState(() => new Date().toDateString());
  React.useEffect(() => {
    const id = setInterval(() => setDayKey(new Date().toDateString()), 60000);
    return () => clearInterval(id);
  }, []);
  const today = React.useMemo(() => {
    const d = date ? new Date(date) : new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOff);
    return d;
  }, [date ? new Date(date).toDateString() : "", dayOff, dayKey]);
  const tomorrowType = React.useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return dayTypeOf(d, holidaySet);
  }, [today, holidaySet]);

  const [live, setLive] = React.useState(true);
  const [t, setT] = React.useState(nowMin);
  React.useEffect(() => {
    if (!live) return;
    setT(nowMin());
    const id = setInterval(() => setT(nowMin()), 20000);
    return () => clearInterval(id);
  }, [live]);

  const [tab, setTab] = React.useState(() => {
    try {
      const v = localStorage.getItem("crewTab_v2") || "with";
      return v === "with" || v === "line" || LINE_SITES[lineOfDepot(selectedDepot)].includes(v) ? v : "with";
    } catch {
      return "안심";
    }
  });
  React.useEffect(() => {
    // 소속(노선)이 바뀌면 없는 탭은 "함께"로
    if (tab !== "with" && tab !== "line" && !LIVE_DEPOTS.includes(tab)) setTab("with");
  }, [line]);
  React.useEffect(() => {
    try {
      localStorage.setItem("crewTab_v2", tab);
    } catch {}
  }, [tab]);
  const [track, setTrack] = React.useState(() => {
    try {
      return JSON.parse(localStorage.getItem(TRACK_KEY) || "[]");
    } catch {
      return [];
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem(TRACK_KEY, JSON.stringify(track));
    } catch {}
  }, [track]);
  const [open, setOpen] = React.useState(null);
  // 사람 눌렀을 때: 시간표(기본) / 행로표
  const [selView, setSelView] = React.useState("tl");
  // 행로 탭에서 "지도 ›" 눌러 왔으면 그 사람 바로 열기
  React.useEffect(() => {
    const id = window.__crewOpen;
    if (id) {
      window.__crewOpen = null;
      setTimeout(() => setOpen(id), 150);
    }
  }, []);
  React.useEffect(() => setSelView("tl"), [open]);
  const [q, setQ] = React.useState("");
  const [staff, setStaffState] = React.useState(loadStaff);
  const [staffOpen, setStaffOpen] = React.useState(false);
  const setStaff = (fn) =>
    setStaffState((prev) => {
      const n = typeof fn === "function" ? fn(prev) : fn;
      try {
        localStorage.setItem(STAFF_KEY, JSON.stringify(n));
      } catch {}
      return n;
    });
  // 사람 표시: close = 가까운 동료, space = 적당한 거리 (이 폰에만 저장)
  const [tags, setTags] = React.useState(() => {
    try {
      return JSON.parse(localStorage.getItem("crewTags_v1") || "{}") || {};
    } catch {
      return {};
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem("crewTags_v1", JSON.stringify(tags));
    } catch {}
  }, [tags]);
  const setTag = (id, v) =>
    setTags((prev) => {
      const n = { ...prev };
      if (!v || n[id] === v) delete n[id];
      else n[id] = v;
      return n;
    });
  const [lineDetail, setLineDetail] = React.useState(false);
  // 시각줄·탭 고정 — 탭이 시각줄 바로 아래 붙도록 높이 재고, 붙었을 때 구분선
  const rootRef = React.useRef(null);
  const stk1Ref = React.useRef(null);
  const [stuck, setStuck] = React.useState(false);
  React.useLayoutEffect(() => {
    const el = stk1Ref.current,
      root = rootRef.current;
    if (!el || !root) return;
    const sc = root.closest(".ui-scroll") || root.parentElement;
    const pad = sc ? parseFloat(getComputedStyle(sc).paddingTop) || 0 : 0;
    root.style.setProperty("--cl-pad", pad + "px");
    const measure = () => root.style.setProperty("--cl-stk1", el.offsetHeight + "px");
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro && ro.observe(el);
    const onScroll = () => setStuck(sc.scrollTop > 56);
    sc && sc.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      ro && ro.disconnect();
      sc && sc.removeEventListener("scroll", onScroll);
    };
  }, []);

  // 오늘 모든 사람 동선 (안심 + 월배)
  const people = React.useMemo(() => {
    const list = [];
    for (const depot of LIVE_DEPOTS) {
      const names = parsedByDepot?.[depot]?.names || [];
      for (const name of names) {
        const row = rowAtDateFor(name, depot, today);
        if (!row) continue;
        const io = computeInOut(row, today, holidaySet);
        let tl;
        try {
          tl = buildTimeline({ depot, row, inOut: io, date: today, holidaySet, nextDayType: tomorrowType });
        } catch {
          tl = { segs: [] };
        }
        list.push({ id: `${depot}::${name}`, name, depot, dia: diaLabel(row), segs: tl.segs, key: tl.key });
      }
    }
    return list;
  }, [parsedByDepot, rowAtDateFor, computeInOut, holidaySet, today, tomorrowType, rulesVer, line]);

  // 열차번호 → 운전한 사람들 (승계 상대 찾기)
  const byTrain = React.useMemo(() => {
    const m = new Map();
    for (const p of people)
      for (const s of p.segs)
        if (s.type === "DRIVE") addTrain(m, s.leg, { p, leg: s.leg });
    return m;
  }, [people]);

  const now = React.useMemo(
    () =>
      people.map((p) => {
        const st = stateAt(p.segs, t);
        return { ...p, cur: st.cur, alt: st.alt, fuzzy: st.fuzzy, next: nextSeg(p.segs, t) };
      }),
    [people, t]
  );
  const byId = React.useMemo(() => new Map(now.map((p) => [p.id, p])), [now]);
  const me = byId.get(`${selectedDepot}::${myName}`);

  const groups = React.useMemo(() => {
    const m = new Map();
    const add = (k, p) => {
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(p);
    };
    for (const p of now) {
      if (!p.cur) continue;
      add(placeKey(p.cur), p);
      // 경계에 걸친 사람은 다른 쪽 칸에도 (점선)
      if (p.fuzzy && p.alt && p.alt.type !== "DRIVE") {
        const k2 = placeKey(p.alt);
        if (k2 !== placeKey(p.cur)) add(k2, { ...p, mirror: true });
      }
    }
    for (const v of m.values()) v.sort((a, b) => (a.mirror ? 1 : 0) - (b.mirror ? 1 : 0) || String(a.dia).localeCompare(String(b.dia), "ko", { numeric: true }));
    return m;
  }, [now]);
  const driving = now.filter((p) => p.cur?.type === "DRIVE");
  const onDuty = now.filter((p) => p.cur).length;

  const whereText = (p) => {
    if (!p?.cur) return "근무 시간 아님";
    if (p.cur.type === "DRIVE") return `${p.cur.leg.no} 운전 · ${trainSpot(p.cur.leg, t)}`;
    if (p.fuzzy === "or") return `${shortName(p.cur)} 또는 ${shortName(p.alt)} (반반)`;
    if (p.fuzzy) {
      const a = p.fuzzy === "to" ? p.cur : p.alt,
        b = p.fuzzy === "to" ? p.alt : p.cur;
      return `${shortName(a)} → ${shortName(b)} (추정)`;
    }
    return placeLabel(p.cur);
  };

  // 승계: 다음에 탈 열차를 넘겨줄 사람 / 지금(또는 방금) 열차를 받을 사람
  const handover = (p) => {
    if (!p) return {};
    const nextDrive = p.segs.find((s) => s.type === "DRIVE" && s.e > t && s.leg.k !== "F" && !(p.cur?.type === "DRIVE" && p.cur === s));
    let giver = null;
    if (nextDrive) {
      const L = nextDrive.leg;
      const cand = trainCands(byTrain, L).filter((x) => x.p.id !== p.id && x.leg.to === L.from && x.leg.arr <= L.dep + 1 && x.leg.arr >= L.dep - 30);
      cand.sort((a, b) => b.leg.arr - a.leg.arr);
      if (cand[0]) giver = { ...cand[0], at: L.dep, where: L.from, mine: L };
    }
    let taker = null;
    const curDrive = p.cur?.type === "DRIVE" ? p.cur : null;
    if (curDrive && curDrive.leg.k !== "G") {
      const L = curDrive.leg;
      const cand = trainCands(byTrain, L).filter((x) => x.p.id !== p.id && x.leg.from === L.to && x.leg.dep >= L.arr - 1 && x.leg.dep <= L.arr + 30);
      cand.sort((a, b) => a.leg.dep - b.leg.dep);
      if (cand[0]) taker = { ...cand[0], at: L.arr, where: L.to };
    }
    return { giver, taker };
  };

  const toggleTrack = (id) => setTrack((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const chipCls = (p) =>
    "cm-dot " + (p.depot === LIVE_DEPOTS[0] ? "an" : "wol") + " c" + (p.fuzzy ? 1 : p.cur?.conf || 1) + (p.fuzzy ? " fz" : "") + (me && p.id === me.id ? " me" : "") + (track.includes(p.id) ? " tr" : "") + (tags[p.id] ? " tg-" + tags[p.id] : "");
  const Chip = ({ p }) => (
    <button type="button" className={chipCls(p)} onClick={() => setOpen(p.id)}>
      {tags[p.id] === "close" && <Heart size={11} className="tgi" fill="currentColor" />}
      {tags[p.id] === "space" && <Feather size={11} className="tgi" />}
      <b>{p.dia}</b>
      <span>{p.name}</span>
      {p.fuzzy && p.alt && (
        <em>
          {p.fuzzy === "to"
            ? `${shortName(p.cur)} → ${shortName(p.alt)}`
            : p.fuzzy === "from"
            ? `${shortName(p.alt)} → ${shortName(p.cur)}`
            : `${shortName(p.cur)} 또는 ${shortName(p.alt)}`}
        </em>
      )}
    </button>
  );
  const Room = ({ title, list, tone }) => (
    <div className={"cm-room" + (list.length ? "" : " empty") + (tone ? " " + tone : "")}>
      <div className="cm-room-h">
        <span>{title}</span>
        <small>
          {list.filter((x) => !x.mirror).length || ""}
          {list.some((x) => x.mirror) ? <i className="cm-plus">+{list.filter((x) => x.mirror).length} 이동 중</i> : null}
        </small>
      </div>
      {list.length > 0 && (
        <div className="cm-room-b">
          {list.map((p) => (
            <Chip key={p.id + (p.mirror ? "~" : "")} p={p} />
          ))}
        </div>
      )}
    </div>
  );

  // 이 쪽 역으로 곧 들어오는 열차 (30분 안)
  const incoming = (site) => {
    const st = ST_OF[site];
    const out = [];
    for (const p of driving) {
      const L = p.cur.leg;
      if (L.take) continue;
      if (L.to === st || L.to === BASE_OF[site]) {
        if (L.arr - t <= 30) out.push({ p, L });
      }
    }
    return out.sort((a, b) => a.L.arr - b.L.arr);
  };

  const Site = ({ site }) => {
    const g = (type) => groups.get(`${site}|${type}`) || [];
    const st = `${ST_OF[site]}역`;
    const walk = line === 2;
    const bus = [...g("BUS"), ...g("CAR"), ...g("WALK")];
    const inc = incoming(site);
    const ops = opsTeams(today);
    // 들어오는 열차는 내가 곧 여기서 열차를 받을 때만 위에, 아니면 맨 아래에 참고로
    const myGiver = me ? handover(me).giver : null;
    const incTop = !!(myGiver && (myGiver.where === ST_OF[site] || myGiver.where === BASE_OF[site]) && myGiver.at - t <= 30 && myGiver.at >= t);
    const incCard = (
      inc.length > 0 && (
          <div className="cl-card">
            <div className="cl-card-h">
              <TrainFront size={15} /> {st}로 들어오는 열차 <small>30분 안</small>
            </div>
            {inc.map(({ p, L }) => (
              <button key={p.id} type="button" className="cl-inc" onClick={() => setOpen(p.id)}>
                <span className="eta"><b>{Math.max(0, Math.round(L.arr - t))}분</b><small>후 도착</small></span>
                <span className="no">{L.no}</span>
                <span className="mid">{trainSpot(L, t)}</span>
                <Chip p={p} />
              </button>
            ))}
          </div>
        )
    );
    return (
      <>
        {incTop && incCard}
        <div className="cm-site">
          <div className="cm-grid">
            <div className="cm-col">
              <div className="cm-col-h">{st}</div>
              <Room title="승강장 (승계)" list={g("S_PLAT")} tone="hot" />
              <Room title="대기실" list={g("S_WAIT")} />
              {!walk && <Room title="셔틀 승강장" list={g("S_BUS")} />}
            </div>
            <div className="cm-lane">
              <div className="cm-lane-line" />
              <div className="cm-lane-ic">
                {walk ? <span style={{ fontSize: 11, fontWeight: 800 }}>도보</span> : <Bus size={15} />}
              </div>
              {bus.map((p) => (
                <button key={p.id} type="button" className={"cm-busdot " + (p.depot === LIVE_DEPOTS[0] ? "an" : "wol") + (p.cur?.type === "CAR" ? " car" : "")} onClick={() => setOpen(p.id)}>
                  {p.name.slice(-2)}
                </button>
              ))}
            </div>
            <div className="cm-col">
              <div className="cm-col-h">{BASE_OF[site]}</div>
              <Room title={line === 2 ? "사업소" : "대기실"} list={g("B_WAIT")} />
              {site !== "경산" && <Room title="출고선 (입환)" list={g("B_YARD")} tone="hot" />}
              {!walk && <Room title="셔틀 승강장" list={g("B_BUS")} />}
            </div>
          </div>
          <div className="cm-grid2">
            <Room title={site === "월배" ? "식사 (대곡·월배)" : "식사"} list={g("MEAL")} tone="meal" />
            <Room
              title={site === "경산" ? `${st} 주박 · 사업소 휴게` : "야간기지입고 · 비번기지출고"}
              list={now.filter((p) => (p.cur?.type === "B_SLEEP" && p.cur.site === site) || (site === "경산" && p.cur?.type === "SLEEP" && p.cur.where === ST_OF[site]))}
              tone="dim"
            />
          </div>
          {(() => {
            const sl = site === "경산" ? [] : now.filter((p) => p.cur?.type === "SLEEP" && p.cur.where === ST_OF[site]);
            return sl.length ? (
              <div className="cm-grid2 one">
                <Room title={`${st} 주박`} list={sl} tone="dim" />
              </div>
            ) : null;
          })()}
          {(() => {
            const sb = now.filter((p) => p.cur?.type === "STANDBY" && p.depot === site);
            return sb.length ? (
              <div className="cm-grid2 one">
                <Room title="대기 근무 · 위치 모름" list={sb} tone="dim" />
              </div>
            ) : null;
          })()}
          {(() => {
            // 지금 운용실에 있는 반 (교대 시간엔 두 반 다)
            const S = (k) => staff[k] ?? STAFF_DEFAULT[k];
            const y = new Date(today);
            y.setDate(y.getDate() - 1);
            const shifts = [];
            if (t < S("opsNightOut")) shifts.push({ team: opsTeams(y).night, shift: "야간" });
            if (t >= S("opsDayIn") && t < S("opsDayOut")) shifts.push({ team: ops.day, shift: "주간" });
            if (t >= S("opsNightIn")) shifts.push({ team: ops.night, shift: "야간" });
            const cur = shifts.length
              ? { team: shifts.map((x) => x.team).join("·"), shift: shifts.map((x) => x.shift).join("→") }
              : { team: "", shift: "근무 없음" };
            const opsNames = shifts.flatMap((x) => staff[site]?.[x.team] || []);
            const gOpen = site === "안심" && guideOpen(today, holidaySet, t);
            const gNames = staff[site]?.guide || [];
            return (
              <div className="cm-grid2">
                <div className="cm-room staff">
                  <div className="cm-room-h">
                    <span>
                      <Building2 size={12} /> 운용실 · {cur.shift} {cur.team ? `${cur.team}반` : ""}{shifts.length > 1 ? " (교대 중)" : ""}
                    </span>
                    <small>{opsNames.length || ""}</small>
                  </div>
                  <div className="cm-room-b">
                    {opsNames.length ? opsNames.map((n) => <span key={n} className="cm-staff">{n}</span>) : <span className="cm-staff none">명단 없음</span>}
                  </div>
                  {line === 1 && (
                    <div className="cm-staff-sub">
                      오늘 주간 {ops.day}반 · 야간 {ops.night}반
                    </div>
                  )}
                </div>
                <div className={"cm-room staff" + (gOpen ? "" : " off")}>
                  <div className="cm-room-h">
                    <span>
                      <Building2 size={12} /> 지도실
                    </span>
                    <small>{gOpen ? gNames.length || "" : ""}</small>
                  </div>
                  <div className="cm-room-b">
                    {site !== "안심" && !gNames.length ? (
                      <span className="cm-staff none">명단 없음</span>
                    ) : gOpen ? (
                      gNames.map((n) => (
                        <span key={n} className="cm-staff">
                          {n}
                        </span>
                      ))
                    ) : (
                      <span className="cm-staff none">근무 시간 아님</span>
                    )}
                  </div>
                  <div className="cm-staff-sub">평일 08:20 ~ 18:15</div>
                </div>
              </div>
            );
          })()}
          <button type="button" className="cl-staffedit" onClick={() => setStaffOpen(true)}>
            <Pencil size={13} /> 운용실 · 지도실 명단 바꾸기
          </button>
        </div>
        {!incTop && incCard}
      </>
    );
  };

  const trainHits = React.useMemo(() => {
    const s = q.trim().toUpperCase().replace(/\s/g, "");
    if (!/^[FG]?\d{3,4}$/.test(s)) return [];
    const out = [];
    for (const [no, arr] of byTrain) if (!no.startsWith("car:") && (no === s || no.endsWith(s))) for (const x of arr) out.push(x);
    // 지금 그 열차를 몰고 있는 사람 먼저, 다음은 곧 탈 사람, 지난 구간은 뒤로
    const rank = (x) => (t >= x.leg.dep && t < x.leg.arr ? 0 : x.leg.dep >= t ? 1 : 2);
    return out.sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? b.leg.dep - a.leg.dep : a.leg.dep - b.leg.dep));
  }, [q, byTrain, Math.floor(t)]);
  const results = React.useMemo(() => {
    const s = q.trim().replace(/\s/g, "");
    if (!s) return [];
    return now
      .filter((p) => p.name.includes(s) || p.dia.replace(/\s/g, "").toLowerCase() === s.toLowerCase() || p.dia.toLowerCase().startsWith(s.toLowerCase()))
      .slice(0, 12);
  }, [q, now]);

  const sel = open ? byId.get(open) : null;
  React.useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => {
      try {
        const el = document.querySelector(".cl-tli.now");
        const box = el?.closest(".ui-sheet-body");
        if (el && box) box.scrollTo({ top: Math.max(0, el.offsetTop - box.clientHeight / 2), behavior: "smooth" });
      } catch {}
    }, 350);
    return () => clearTimeout(id);
  }, [open]);

  // 내 기준점: 출근 · 셔틀 · 승계 · 하차 · 식사 · 출고선 · 퇴근
  const keyPoints = React.useMemo(() => {
    if (!me?.segs?.length) return [];
    const pts = [];
    const segs = me.segs;
    pts.push({ t: segs[0].s, label: "출근 전" });
    segs.forEach((s, i) => {
      if (s.type === "DRIVE") {
        const L = s.leg;
        const prev = segs[i - 1],
          next = segs[i + 1];
        const fromTurn = prev?.type === "TURN" && !/승강장/.test(prev.text || "");
        const contd = prev?.cont || (prev?.type === "DRIVE" && String(prev.leg.no).replace(/\D/g, "") === String(L.no).replace(/\D/g, ""));
        pts.push({ t: s.s, label: L.k === "F" ? `${L.no} 출고` : L.k === "G" ? `${L.no} 입고` : contd ? `${L.from} ${L.no} 이어서` : fromTurn ? `${L.from} ${L.no} 출발` : `${L.from} ${L.no} 승계` });
        pts.push({ t: s.e, label: L.k === "G" ? "입고 끝" : next?.cont ? `${L.to} 정차` : next?.type === "TURN" && !/승강장/.test(next.text || "") ? `${L.to} 회차 ${Math.round(next.e - next.s)}분` : `${L.to} 하차` });
        return;
      } else if (s.type === "BUS") pts.push({ t: s.s, label: s.text.includes("기지") ? "셔틀 → 기지" : "셔틀 → 역" });
      else if (s.type === "MEAL") pts.push({ t: s.s, label: "식사" });
      else if (s.type === "B_YARD") pts.push({ t: s.s, label: "출고선" });
      else if (s.type === "B_SLEEP") {
        // 야간: 퇴근이 아니라 기지에서 다음날 첫 출고까지 휴게
        if (s.s >= 1) pts.push({ t: s.s, label: "야간기지입고 · 휴게" });
        else pts.push({ t: s.e, label: "기상" });
      }
    });
    const last = segs[segs.length - 1];
    if (last.e < 1440) pts.push({ t: last.e, label: "퇴근" });
    // 같은 곳 연달아(회차 하차→곧 승계)는 승계만
    const out = [];
    for (const p of pts.sort((a, b) => a.t - b.t)) {
      const prev = out[out.length - 1];
      if (prev && Math.abs(prev.t - p.t) < 0.6) {
        prev.label = p.label;
        continue;
      }
      out.push({ ...p });
    }
    return out.filter((p) => p.t >= 0 && p.t < 1440);
  }, [me?.id, people]);
  const jump = (m) => {
    setLive(false);
    setT(Math.max(0, Math.min(1439, m + 0.5)));
  };
  const stepKey = (dir) => {
    if (!keyPoints.length) return;
    const tt = t;
    const target = dir > 0 ? keyPoints.find((p) => p.t + 0.5 > tt + 0.6) : [...keyPoints].reverse().find((p) => p.t + 0.5 < tt - 0.6);
    if (target) jump(target.t);
  };
  React.useEffect(() => {
    // 지금 기준점이 보이게
    // 그 줄만 옆으로 (scrollIntoView 는 iframe 안에서 화면 전체를 밀어버림)
    const el = document.querySelector(".cl-kp.on");
    const box = el?.closest(".cl-tbar2");
    if (el && box) {
      try {
        box.scrollTo({ left: Math.max(0, el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2), behavior: "smooth" });
      } catch {
        box.scrollLeft = Math.max(0, el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2);
      }
    }
  }, [Math.round(t), keyPoints.length]);

  // ── 오늘 나와 함께 ──
  const together = React.useMemo(() => {
    if (!me?.segs?.length) return null;
    const mine = me.segs;
    // 승계 (오늘 전체)
    const hands = [];
    for (const s of mine) {
      if (s.type !== "DRIVE") continue;
      const L = s.leg;
      const g = trainCands(byTrain, L).filter((x) => x.p.id !== me.id && x.leg.to === L.from && x.leg.arr <= L.dep + 1 && x.leg.arr >= L.dep - 30).sort((a, b) => b.leg.arr - a.leg.arr)[0];
      if (g && L.k !== "F") hands.push({ t: L.dep, where: L.from, no: L.no, dir: "in", p: g.p });
      const k = trainCands(byTrain, L).filter((x) => x.p.id !== me.id && x.leg.from === L.to && x.leg.dep >= L.arr - 1 && x.leg.dep <= L.arr + 30).sort((a, b) => a.leg.dep - b.leg.dep)[0];
      if (k && L.k !== "G") hands.push({ t: L.arr, where: L.to, no: L.no, dir: "out", p: k.p });
    }
    hands.sort((a, b) => a.t - b.t);
    // 겹치는 시간 계산
    const meal = new Map(),
      bus = new Map(),
      same = new Map();
    for (const p of people) {
      if (p.id === me.id || !p.segs.length) continue;
      for (const a of mine) {
        if (a.type === "DRIVE") continue;
        for (const b of p.segs) {
          if (b.type === "DRIVE") continue;
          if (placeKey(a) !== placeKey(b)) continue;
          const ov = Math.min(a.e, b.e) - Math.max(a.s, b.s);
          if (ov <= 0) continue;
          if (a.type === "MEAL") {
            const cur = meal.get(p.id) || { m: 0, at: Math.max(a.s, b.s) };
            cur.m += ov;
            meal.set(p.id, cur);
          }
          if (a.type === "BUS" && Math.abs(a.s - b.s) < 0.5) bus.set(p.id, { at: a.s, text: a.text });
          same.set(p.id, (same.get(p.id) || 0) + ov);
        }
      }
    }
    const pick = (m, f) => [...m.entries()].map(([id, v]) => ({ p: byId.get(id), v })).filter((x) => x.p && f(x.v));
    // 때마다(출근 · 중간대기 · 퇴근) 같은 곳에 있는 사람
    const eps = [];
    let curEp = null;
    for (const s of mine) {
      if (s.type === "DRIVE") {
        if (curEp) eps.push(curEp), (curEp = null);
        continue;
      }
      if (!curEp) curEp = { segs: [], s: s.s, e: s.e };
      curEp.segs.push(s);
      curEp.e = s.e;
    }
    if (curEp) eps.push(curEp);
    const episodes = [];
    eps.forEach((ep, i) => {
      const len = ep.e - ep.s;
      const onlyTurn = ep.segs.every((x) => x.type === "TURN" || x.type === "S_PLAT");
      if (onlyTurn || len < 20) return;
      const hasSleep = ep.segs.some((x) => x.type === "B_SLEEP");
      const label = hasSleep && i === 0 ? "비번기지출고" : hasSleep ? "야간기지입고" : i === 0 ? "출근" : i === eps.length - 1 ? "퇴근" : ep.segs.some((x) => x.type === "MEAL") ? "중간대기" : "대기";
      const places = [];
      for (const x of ep.segs) {
        if (x.type === "TURN" || x.type === "SLEEP") continue;
        const nm = placeLabel(x);
        if (places[places.length - 1] !== nm) places.push(nm);
      }
      const acc = new Map();
      for (const p of people) {
        if (p.id === me.id) continue;
        for (const a of ep.segs) {
          if (a.type === "TURN") continue;
          for (const b of p.segs) {
            if (b.type === "DRIVE" || placeKey(a) !== placeKey(b)) continue;
            const ov = Math.min(a.e, b.e) - Math.max(a.s, b.s);
            if (ov <= 0) continue;
            const r = acc.get(p.id) || { m: 0, parts: new Map() };
            r.m += ov;
            const k = shortName(a);
            r.parts.set(k, (r.parts.get(k) || 0) + ov);
            acc.set(p.id, r);
          }
        }
      }
      const list = [...acc.entries()]
        .map(([id, v]) => ({ p: byId.get(id), v }))
        .filter((x) => x.p && x.v.m >= 5)
        .sort((a, b) => b.v.m - a.v.m);
      episodes.push({ label, s: ep.s, e: ep.e, places, list });
    });
    // 표시한 사람과 오늘 겹치는 때
    const tagged = [];
    for (const [id, kind] of Object.entries(tags)) {
      const p = people.find((x) => x.id === id);
      if (!p) continue;
      const meets = [];
      for (const a of mine) {
        if (a.type === "DRIVE" || a.type === "TURN") continue;
        for (const b of p.segs) {
          if (b.type === "DRIVE" || placeKey(a) !== placeKey(b)) continue;
          const s = Math.max(a.s, b.s),
            e = Math.min(a.e, b.e);
          if (e - s < 2) continue;
          const last = meets[meets.length - 1];
          if (last && last.where === shortName(a) && s - last.e < 3) last.e = e;
          else meets.push({ s, e, where: shortName(a) });
        }
      }
      const h = hands.find((x) => x.p.id === id);
      tagged.push({ id, kind, meets, hand: h });
    }
    return {
      tagged,
      episodes,
      hands,
      meal: pick(meal, (v) => v.m >= 10).sort((a, b) => b.v.m - a.v.m).slice(0, 10),
      bus: pick(bus, () => true).sort((a, b) => a.v.at - b.v.at),
      same: pick(same, (v) => v >= 15).sort((a, b) => b.v - a.v).slice(0, 8),
    };
  }, [me?.id, people, byTrain, byId, tags]);

  // 내 앞뒤 열차 (지금 운전 중이면 그 열차, 아니면 다음 운전 기준)
  const neighbors = React.useMemo(() => {
    if (!me) return null;
    const cur = me.cur?.type === "DRIVE" ? me.cur : me.segs.find((s) => s.type === "DRIVE" && s.s > t && dirOf(s.leg));
    if (!cur || !dirOf(cur.leg)) return null;
    const L = cur.leg,
      d = dirOf(L);
    let ref = L.from;
    if (me.cur?.type === "DRIVE") {
      const tp = trainPos(L, t);
      if (tp) {
        const i = Math.max(0, Math.min(STATIONS.length - 1, tp.dir > 0 ? Math.ceil(tp.pos) : Math.floor(tp.pos)));
        if (passTime(L, STATIONS[i]) != null) ref = STATIONS[i];
      }
    }
    const myT = passTime(L, ref);
    let ahead = null,
      behind = null;
    for (const [no, arr] of byTrain) {
      if (no === L.no || no.startsWith("car:")) continue;
      for (const x of arr) {
        if (dirOf(x.leg) !== d) continue;
        const pt = passTime(x.leg, ref);
        if (pt == null) continue;
        const gap = pt - myT;
        if (gap < 0 && gap > -40 && (!ahead || gap > ahead.gap)) ahead = { ...x, gap };
        if (gap > 0 && gap < 40 && (!behind || gap < behind.gap)) behind = { ...x, gap };
      }
    }
    return { L, ref, ahead, behind, isNow: me.cur?.type === "DRIVE" };
  }, [me?.id, me?.cur, byTrain, Math.floor(t)]);

  // 가까운 동료·적당한 거리·추적한 사람과 본선에서 마주 지나가는(교행) 곳 예상 — 오늘 전체
  const crossings = React.useMemo(() => {
    if (!me) return [];
    const targets = people.filter((p) => p.id !== me.id && (tags[p.id] || track.includes(p.id)));
    if (!targets.length) return [];
    const ST = stationsOf(line);
    const nm = (i) => String(ST[i] || "").replace(/1$/, "");
    const ok = (s) => s.type === "DRIVE" && !s.leg.take && dirOf(s.leg);
    const mine = me.segs.filter(ok);
    const out = [];
    for (const p of targets) {
      for (const s of p.segs) {
        if (!ok(s)) continue;
        for (const m of mine) {
          const a = Math.max(m.leg.dep, s.leg.dep),
            b = Math.min(m.leg.arr, s.leg.arr);
          if (b - a < 0.5) continue;
          let prev = null,
            hit = null;
          for (let x = a; x <= b + 1e-6; x += 0.25) {
            const A = trainPos(m.leg, x),
              B = trainPos(s.leg, x);
            if (!A || !B || A.base || B.base || A.dir === B.dir) {
              prev = null;
              continue;
            }
            const d = A.pos - B.pos;
            if (Math.abs(d) < 0.04) hit = { at: x, pos: A.pos };
            else if (prev && Math.sign(d) !== Math.sign(prev.d)) {
              const f = prev.d / (prev.d - d);
              hit = { at: prev.x + (x - prev.x) * f, pos: prev.pa + (A.pos - prev.pa) * f };
            }
            if (hit) break;
            prev = { x, d, pa: A.pos };
          }
          if (!hit) continue;
          const r = Math.round(hit.pos);
          const where = Math.abs(hit.pos - r) < 0.2 ? nm(r).replace(/역$/, "") + "역" : `${nm(Math.floor(hit.pos))}~${nm(Math.ceil(hit.pos))} 사이`;
          out.push({ at: hit.at, where, p, kind: tags[p.id] || "track", mine: m.leg, theirs: s.leg });
        }
      }
    }
    return out.sort((x, y) => x.at - y.at);
  }, [me?.id, people, tags, track, line]);
  const nextCross = crossings.filter((c) => c.at >= t - 1);
  const crossCard = nextCross.length > 0 && (
    <div className="cl-card">
      <div className="cl-card-h">
        <ArrowLeftRight size={15} /> 교행 예상 <small>표시한 사람과 본선에서 마주 지나갈 때</small>
      </div>
      {nextCross.slice(0, 6).map((c, i) => (
        <button key={i} type="button" className="cl-inc" onClick={() => setOpen(c.p.id)}>
          <span className="eta">
            <b>{hm(c.at)}</b>
            <small>{c.at - t > 0 ? until(c.at - t) : "지금"}</small>
          </span>
          <span className="mid">
            {c.where}
            <br />
            <small className="cl-xno">
              내 {c.mine.no} ↔ {c.theirs.no}
            </small>
          </span>
          <Chip p={byId.get(c.p.id)} />
        </button>
      ))}
    </div>
  );

  const EpisodeCard = ({ ep }) => {
    const [more, setMore] = React.useState(false);
    const nowIn = t >= ep.s && t < ep.e;
    const shown = more ? ep.list : ep.list.slice(0, 6);
    return (
      <div className={"cl-card cl-ep" + (nowIn ? " now" : "") + (ep.e <= t ? " past" : "")}>
        <div className="cl-card-h">
          <Users size={15} /> {ep.label} <small>{hm(ep.s)} ~ {hm(ep.e)}{nowIn ? " · 지금" : ""}</small>
        </div>
        <div className="cl-ep-pl">{ep.places.join(" → ")}</div>
        {ep.list.length === 0 && <div className="cl-empty">같이 있는 사람이 없어요</div>}
        {shown.map(({ p, v }) => (
          <button key={p.id} type="button" className="cl-inc" onClick={() => setOpen(p.id)}>
            <span className="eta"><b>{Math.round(v.m)}분</b><small>같이</small></span>
            <span className="mid">
              {[...v.parts.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([k, m]) => `${k} ${Math.round(m)}분`)
                .join(" · ")}
            </span>
            <Chip p={p} />
          </button>
        ))}
        {ep.list.length > 6 && (
          <button type="button" className="cl-more sm" onClick={() => setMore((x) => !x)}>
            {more ? "접기" : `${ep.list.length - 6}명 더 보기`}
          </button>
        )}
      </div>
    );
  };

  // 지금 나와 같은 곳에 있을 사람
  const withMe = React.useMemo(() => {
    if (!me?.cur || me.cur.type === "DRIVE") return [];
    // 기지에서 자는 중: 입고(저녁)·출고(아침) 시각이 25분 안쪽인 사람만
    if (me.cur.type === "B_SLEEP") {
      const eve = me.cur.s >= 1;
      const ref = eve ? me.cur.s : me.cur.e;
      return now
        .filter((p) => p.id !== me.id && p.cur?.type === "B_SLEEP" && p.cur.site === me.cur.site && (p.cur.s >= 1) === eve && Math.abs((eve ? p.cur.s : p.cur.e) - ref) <= 25)
        .map((p) => ({ p, sure: true, stay: Math.abs((eve ? p.cur.s : p.cur.e) - ref), when: eve ? p.cur.s : p.cur.e }))
        .sort((a, b) => a.stay - b.stay);
    }
    const myKeys = new Set([placeKey(me.cur)]);
    if (me.fuzzy && me.alt) myKeys.add(placeKey(me.alt));
    const out = [];
    for (const p of now) {
      if (p.id === me.id || !p.cur || p.cur.type === "DRIVE") continue;
      const k1 = placeKey(p.cur),
        k2 = p.fuzzy && p.alt ? placeKey(p.alt) : null;
      const main = k1 === placeKey(me.cur);
      if (!myKeys.has(k1) && !(k2 && myKeys.has(k2))) continue;
      const sure = main && !p.fuzzy && !me.fuzzy;
      // 같이 있을 예상 시간 = 두 사람이 그곳에 있는 구간이 겹치는 만큼
      const a = spanAt(me.segs, t),
        b = spanAt(p.segs, t);
      const from = a && b ? Math.max(a.s, b.s) : t,
        to = a && b ? Math.min(a.e, b.e) : t;
      out.push({ p, sure, stay: Math.max(0, to - t), from, to });
    }
    const tw = (p) => (tags[p.id] === "close" ? 0 : tags[p.id] === "space" ? 2 : 1);
    return out.sort((a, b) => (b.sure ? 1 : 0) - (a.sure ? 1 : 0) || tw(a.p) - tw(b.p) || b.stay - a.stay);
  }, [me, now, t, tags]);

  // 날짜 바꾸기: 다른 날이면 그날 내 첫 일정으로
  const dayJumpRef = React.useRef(false);
  const goDay = (d) => {
    const n = dayOff + d;
    setDayOff(n);
    if (n === 0) setLive(true);
    else {
      setLive(false);
      dayJumpRef.current = true;
    }
  };
  React.useEffect(() => {
    if (!dayJumpRef.current) return;
    dayJumpRef.current = false;
    setT(keyPoints.length ? Math.max(0, Math.round(keyPoints[0].t)) : 480);
  }, [keyPoints]);
  // 슬라이더 범위: 내 근무 앞뒤 30분 (근무 없으면 하루 전체) → 같은 길이에서 더 섬세하게
  const win = React.useMemo(() => {
    if (keyPoints.length >= 2) {
      const a = Math.max(0, Math.floor(keyPoints[0].t - 30));
      const b = Math.min(1439, Math.ceil(keyPoints[keyPoints.length - 1].t + 30));
      if (b - a >= 60) return [a, b];
    }
    return [0, 1439];
  }, [keyPoints]);
  // +/− 버튼: 한 번 누르면 한 번, 꾹 누르고 있으면 계속
  const holdRef = React.useRef(null);
  const stepBy = (d) => (setLive(false), setT((x) => Math.max(0, Math.min(1439, Math.round(x) + d))));
  const stopHold = () => {
    if (holdRef.current) clearTimeout(holdRef.current), clearInterval(holdRef.current), (holdRef.current = null);
  };
  const holdStep = (d) => {
    stopHold();
    stepBy(d);
    holdRef.current = setTimeout(() => {
      holdRef.current = setInterval(() => stepBy(d), 120);
    }, 420);
  };
  React.useEffect(() => stopHold, []);

  const meHand = handover(me);
  const selHand = handover(sel);
  const PersonRow = ({ p, label }) => (
    <button type="button" className="cl-prow" onClick={() => setOpen(p.id)}>
      {label && <span className="lb">{label}</span>}
      <span className={"tag " + (p.depot === LIVE_DEPOTS[0] ? "an" : "wol")}>{String(p.depot).charAt(0)}</span>
      <b>{p.dia}</b>
      <span className="nm">{p.name}</span>
      <span className="wh">{whereText(p)}</span>
    </button>
  );

  // 내가 본선 운전 중일 때만: 앞뒤 열차 (함께 · 본선 탭 둘 다)
  const neighborsCard = neighbors && neighbors.isNow && (
            <div className="cl-card">
              <div className="cl-card-h">
                <ArrowUpDown size={15} /> 앞뒤 열차 <small>지금 {neighbors.L.no} · {neighbors.ref} 기준</small>
              </div>
              {neighbors.ahead ? (
                <button type="button" className="cl-inc" onClick={() => setOpen(neighbors.ahead.p.id)}>
                  <span className="eta"><b>앞차</b><small>{Math.round(-neighbors.ahead.gap)}분 먼저</small></span>
                  <span className="mid">
                    {neighbors.ahead.leg.no}
                    {t >= neighbors.ahead.leg.dep && t < neighbors.ahead.leg.arr ? ` · ${trainSpot(neighbors.ahead.leg, t)}` : ""}
                  </span>
                  <Chip p={byId.get(neighbors.ahead.p.id)} />
                </button>
              ) : (
                <div className="cl-empty">앞차 없음</div>
              )}
              {neighbors.behind ? (
                <button type="button" className="cl-inc" onClick={() => setOpen(neighbors.behind.p.id)}>
                  <span className="eta"><b>뒤차</b><small>{Math.round(neighbors.behind.gap)}분 뒤</small></span>
                  <span className="mid">
                    {neighbors.behind.leg.no}
                    {t >= neighbors.behind.leg.dep && t < neighbors.behind.leg.arr ? ` · ${trainSpot(neighbors.behind.leg, t)}` : ""}
                  </span>
                  <Chip p={byId.get(neighbors.behind.p.id)} />
                </button>
              ) : (
                <div className="cl-empty">뒤차 없음</div>
              )}
            </div>
          );

  return (
    <div className="cl" ref={rootRef}>
      {extraTop}
      {/* 머리: 날짜(스크롤되면 사라짐) → 시각줄(고정) → 세밀 이동·기준점(사라짐) → 탭(고정) */}
      <div className="cl-day" data-no-gesture>
          <button type="button" aria-label="전날" onClick={() => goDay(-1)}>
            ‹
          </button>
          <span>
            {today.getMonth() + 1}월 {today.getDate()}일 ({"일월화수목금토"[today.getDay()]})
            {me?.dia ? <b> · 나 {me.dia}</b> : null}
            <em className={dayOff === 0 ? "on" : ""}>{dayOff === 0 ? "오늘" : dayOff === 1 ? "내일" : dayOff === -1 ? "어제" : dayOff > 0 ? `${dayOff}일 뒤` : `${-dayOff}일 전`}</em>
          </span>
          <button type="button" aria-label="다음날" onClick={() => goDay(1)}>
            ›
          </button>
        </div>
        <div className="cl-stk1" ref={stk1Ref}>
        <div className="cl-tbar" data-no-gesture>
          {keyPoints.length > 0 && (
            <button type="button" className="cl-kpbtn" aria-label="이전 기준점" onClick={() => stepKey(-1)}>
              ‹
            </button>
          )}
          <button type="button" className="cl-clock" onClick={() => (setDayOff(0), setLive(true))}>
            {hm(t)}
            <span className={"ui-badge" + (live ? "" : " go")}>{live ? "지금" : "지금으로"}</span>
          </button>
          <input
            type="range"
            min={win[0]}
            max={win[1]}
            step={1}
            value={Math.max(win[0], Math.min(win[1], Math.round(t)))}
            className="cl-range"
            aria-label="시각"
            onChange={(e) => {
              setLive(false);
              setT(Number(e.target.value));
            }}
            data-no-gesture
          />
          {keyPoints.length > 0 && (
            <button type="button" className="cl-kpbtn" aria-label="다음 기준점" onClick={() => stepKey(1)}>
              ›
            </button>
          )}
          <button type="button" className="cl-rbtn" aria-label="추정 기준 바꾸기" onClick={() => setRulesOpen(true)}>
            <SlidersHorizontal size={17} />
          </button>
        </div>
        </div>
        <div className="cl-steps" data-no-gesture>
          {STEPS.map((d) => (
            <button
              key={d}
              type="button"
              className={"cl-step" + (d > 0 ? " fwd" : "")}
              onPointerDown={() => holdStep(d)}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              onContextMenu={(e) => e.preventDefault()}
            >
              {d > 0 ? `+${d}` : `−${-d}`}
            </button>
          ))}
        </div>
        <div className="cl-tbar2" data-no-gesture>
          {keyPoints.length > 0 && (
            <>
              {keyPoints.map((p, i) => {
                const on = t >= p.t && (i === keyPoints.length - 1 || t < keyPoints[i + 1].t);
                return (
                  <button key={i} type="button" className={"cl-kp" + (on ? " on" : "") + (p.t < t && !on ? " past" : "")} onClick={() => jump(p.t)}>
                    <b>{hm(p.t)}</b>
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </>
          )}
        </div>
        <div className={"cl-stk2" + (stuck ? " stuck" : "")}>
        <div className="ui-seg" style={{ "--i": tab === "with" ? 0 : tab === LIVE_DEPOTS[0] ? 1 : tab === LIVE_DEPOTS[1] ? 2 : 3, "--n": 4 }} data-no-gesture>
          <button type="button" aria-selected={tab === "with"} onClick={() => setTab("with")}>
            함께
          </button>
          {LIVE_DEPOTS.map((d) => (
            <button key={d} type="button" aria-selected={tab === d} onClick={() => setTab(d)}>
              {d}
            </button>
          ))}
          <button type="button" aria-selected={tab === "line"} onClick={() => setTab("line")}>
            본선 {driving.length}
          </button>
        </div>
        </div>

      {/* 나 */}
      {me && (
        <div className="cl-me">
          <div role="button" tabIndex={0} className="cl-me-main" onClick={() => setOpen(me.id)}>
            <span className="ui-sub">나 · {me.dia}</span>
            <div className="cl-me-now">{whereText(me)}</div>
            {me.cur && me.cur.type !== "DRIVE" && (
              <div className="cl-with">
                <div className="cl-with-h">
                  {me.cur?.type === "B_SLEEP" ? (me.cur.s >= 1 ? "입고 시각 비슷한 사람 (±25분)" : "출고 시각 비슷한 사람 (±25분)") : "지금 같이 있을 사람"} <small>{withMe.length}명</small>
                </div>
                {withMe.length === 0 ? (
                  <span className="cl-with-none">혼자일 확률이 높아요</span>
                ) : (
                  <div className="cm-room-b" onClick={(e) => e.stopPropagation()}>
                    {withMe.slice(0, 12).map(({ p, sure, from, to, when }) => (
                      <span key={p.id} className={"cl-wm" + (sure ? "" : " maybe")}>
                        <Chip p={p} />
                        <small className="cl-wm-t">{when != null ? `${me.cur.s >= 1 ? "입고" : "출고"} ${hm(when)}` : to > from ? `${hm(from)}~${hm(to)}` : ""}</small>
                      </span>
                    ))}
                    {withMe.length > 12 && <span className="cl-with-more">+{withMe.length - 12}</span>}
                  </div>
                )}
              </div>
            )}
            {me.cur?.type === "DRIVE" && (() => {
              // 운전 중: 다음 역 대신 → 이번 열차 끝에서 회차 여유 / 누구에게 교대 / 입고
              const segs = me.segs;
              const i = segs.indexOf(me.cur);
              const L = me.cur.leg;
              const nx = segs[i + 1],
                nx2 = segs[i + 2];
              const arrIn = until(L.arr - t);
              let main = null,
                sub = null;
              if (nx?.type === "TURN" && !nx.cont && nx2?.type === "DRIVE") {
                const slack = Math.round(nx2.s - L.arr);
                main = `${L.to} 회차 여유 ${slack}분`;
                sub = `${hm(L.arr)} 도착 → ${nx2.leg.no} ${hm(nx2.s)} 출발 · 신호 ${hm(nx2.s - 4.5)}`;
              } else if ((nx?.type === "TURN" && nx.cont) || (nx?.type === "DRIVE" && nx.leg.k === "G")) {
                const n2 = nx.type === "DRIVE" ? nx : nx2;
                main = n2?.leg?.k === "G" ? `${L.to} 도착 → ${n2.leg.no} 입고` : `${L.to} 정차 → ${n2?.leg?.no || ""} 이어서`;
                sub = `${hm(L.arr)} 도착`;
              } else if (L.k === "G") {
                main = `${L.to} 입고`;
                sub = `${hm(L.arr)} 도착`;
              } else if (meHand.taker) {
                main = `${L.to}에서 ${meHand.taker.p.dia} ${meHand.taker.p.name}에게 교대`;
                sub = `${hm(L.arr)} 도착 · ${meHand.taker.leg.no} ${hm(meHand.taker.leg.dep)} 출발`;
              } else {
                main = `${L.to} 도착 · 하차`;
                sub = `${hm(L.arr)} 도착`;
              }
              // 내린 뒤 셔틀(또는 자기차·도보)
              const ride = rideAfter(segs, i, L.arr);
              if (ride && !(nx?.type === "TURN")) sub += ` · ${ride}`;
              const xc = crossings.find((c) => c.mine === L && c.at >= t - 0.5);
              return (
                <div className="cl-drv">
                  <div className="cl-drv-m">
                    {main}
                    <b>{arrIn}</b>
                  </div>
                  <small>{sub}</small>
                  {xc && (
                    <small className="cl-drv-x">
                      {hm(xc.at)} {xc.where} 교행 · {xc.p.dia} {xc.p.name}
                    </small>
                  )}
                </div>
              );
            })()}
            <div className="cl-next">
              {me.cur?.type === "DRIVE" ? null : me.next ? (
                <>
                  다음 {hm(me.next.s)} {shortName(me.next)}
                  <b>{until(me.next.s - t)}</b>
                </>
              ) : (
                "오늘 남은 이동 없음"
              )}
            </div>
          </div>
          {meHand.giver && (
            <div className="cl-hand">
              <span className="lb">
                {hm(meHand.giver.at)} {meHand.giver.where} {meHand.giver.mine.no} 넘겨줄 사람
              </span>
              <PersonRow p={byId.get(meHand.giver.p.id)} />
            </div>
          )}
          {meHand.taker && (
            <div className="cl-hand">
              <span className="lb">
                {hm(meHand.taker.at)} {meHand.taker.where}에서 받을 사람
              </span>
              <PersonRow p={byId.get(meHand.taker.p.id)} />
            </div>
          )}
        </div>
      )}

      {/* 검색 */}
      <label className="cl-search">
        <Search size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름 · 다이아 · 열차번호 (예: 김, 22D, 1186)" />
        {q && (
          <button type="button" aria-label="지우기" onClick={() => setQ("")}>
            <X size={16} />
          </button>
        )}
      </label>
      {q.trim() && (
        <div className="cl-card">
          {trainHits.length > 0 && (
            <div className="cl-lgrp-h" style={{ marginTop: 2 }}>
              열차 {trainHits[0].leg.no}
            </div>
          )}
          {trainHits.map((x, i) => (
            <button key={i} type="button" className={"cl-inc" + (t >= x.leg.dep && t < x.leg.arr ? " hit" : x.leg.arr <= t ? " past" : "")} onClick={() => setOpen(x.p.id)}>
              <span className="eta"><b>{t >= x.leg.dep && t < x.leg.arr ? "지금" : hm(x.leg.dep)}</b><small>{t >= x.leg.dep && t < x.leg.arr ? "운전 중" : x.leg.arr <= t ? "지난 구간" : "출발"}</small></span>
              <span className="mid">
                {x.leg.from} → {x.leg.to} {hm(x.leg.arr)}
                {t >= x.leg.dep && t < x.leg.arr ? ` · 지금 ${trainSpot(x.leg, t)}` : ""}
              </span>
              <Chip p={byId.get(x.p.id)} />
            </button>
          ))}
          {results.length === 0 && trainHits.length === 0 && <div className="cl-empty">없어요</div>}
          {results.map((p) => (
            <PersonRow key={p.id} p={p} />
          ))}
        </div>
      )}

      {/* 추적 */}
      {track.length > 0 && (
        <div className="cl-card">
          <div className="cl-card-h">
            <Star size={15} /> 추적 중
          </div>
          {track.map((id) => {
            const p = byId.get(id);
            return p ? <PersonRow key={id} p={p} /> : null;
          })}
        </div>
      )}

      {tab === "with" ? (
        <>
          {!together && <div className="cl-card"><div className="cl-empty">"나"를 정하면 오늘 함께하는 사람이 나와요</div></div>}
          {neighborsCard}
          {crossCard}
          {together && (
            <>
              {["close", "space"].map((kind) => {
                const list = together.tagged.filter((x) => x.kind === kind);
                const title = kind === "close" ? "가까운 동료" : "적당한 거리";
                const Icon = kind === "close" ? Heart : Feather;
                return (
                  <div key={kind} className={"cl-card cl-tag " + kind}>
                    <div className="cl-card-h">
                      <Icon size={15} fill={kind === "close" ? "currentColor" : "none"} /> {title} <small>{list.length}명</small>
                    </div>
                    {list.length === 0 && (
                      <div className="cl-empty">
                        {kind === "close" ? "자주 보고 싶은 동료를 사람 창에서 표시해 두세요" : "편하게 지내고 싶은 동료를 표시해 두면 오늘 마주칠 때를 미리 알려줘요"}
                      </div>
                    )}
                    {list.map((x) => {
                      const p = byId.get(x.id);
                      if (!p) return null;
                      const up = x.meets.filter((m) => m.e > t);
                      return (
                        <button key={x.id} type="button" className="cl-tagrow" onClick={() => setOpen(x.id)}>
                          <div className="top">
                            <Chip p={p} />
                            <span className="wh">{whereText(p)}</span>
                          </div>
                          <div className="mt">
                            {x.hand && (
                              <span className="m hand">
                                {hm(x.hand.t)} {x.hand.where} 승계 {x.hand.dir === "in" ? "받음" : "넘김"}
                              </span>
                            )}
                            {up.length === 0 && !x.hand && <span className="m none">{kind === "close" ? "오늘은 같은 곳에 있을 때가 없어요" : "오늘은 마주칠 일이 거의 없어요"}</span>}
                            {up.slice(0, 4).map((m, i) => (
                              <span key={i} className={"m" + (t >= m.s && t < m.e ? " now" : "")}>
                                {hm(m.s)}~{hm(m.e)} {m.where}
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
              <div className="cl-card">
                <div className="cl-card-h">
                  <ArrowLeftRight size={15} /> 오늘 승계 <small>{together.hands.length}번</small>
                </div>
                {together.hands.length === 0 && <div className="cl-empty">기지 출고·입고만 있어요</div>}
                {together.hands.map((h, i) => (
                  <button key={i} type="button" className={"cl-inc" + (h.t < t ? " past" : "")} onClick={() => setOpen(h.p.id)}>
                    <span className="eta"><b>{hm(h.t)}</b><small>{h.dir === "in" ? "받는 시각" : "넘기는 시각"}</small></span>
                    <span className="mid">
                      {h.where} {h.no} {h.dir === "in" ? "받음 ←" : "넘김 →"}
                    </span>
                    <Chip p={byId.get(h.p.id)} />
                  </button>
                ))}
              </div>
              <div className="cl-card">
                <div className="cl-card-h">
                  <Utensils size={15} /> 같이 밥 먹을 확률 높은 사람
                </div>
                {together.meal.length === 0 && <div className="cl-empty">오늘 식사 시간이 겹치는 사람이 없어요</div>}
                {together.meal.map(({ p, v }) => (
                  <button key={p.id} type="button" className="cl-inc" onClick={() => setOpen(p.id)}>
                    <span className="eta"><b>{hm(v.at)}</b><small>{Math.round(v.m)}분 같이</small></span>
                    <span className="mid">{whereText(p)}</span>
                    <Chip p={p} />
                  </button>
                ))}
              </div>
              {line === 1 && (
              <div className="cl-card">
                <div className="cl-card-h">
                  <Bus size={15} /> 같은 셔틀 타는 사람
                </div>
                {together.bus.length === 0 && <div className="cl-empty">같은 셔틀 타는 사람이 없어요</div>}
                {together.bus.map(({ p, v }) => (
                  <button key={p.id} type="button" className="cl-inc" onClick={() => setOpen(p.id)}>
                    <span className="eta"><b>{hm(v.at)}</b><small>출발</small></span>
                    <span className="mid">{v.text.includes("기지") ? "역 → 기지" : "기지 → 역"}</span>
                    <Chip p={p} />
                  </button>
                ))}
              </div>
              )}
              {together.episodes.map((ep, i) => (
                <EpisodeCard key={i} ep={ep} />
              ))}
              <div className="cl-card">
                <div className="cl-card-h">
                  <Users size={15} /> 하루 합계 · 같은 곳에 오래 있는 사람
                </div>
                {together.same.length === 0 && <div className="cl-empty">없어요</div>}
                {together.same.map(({ p, v }) => (
                  <button key={p.id} type="button" className="cl-inc" onClick={() => setOpen(p.id)}>
                    <span className="eta"><b>{Math.round(v)}분</b><small>하루 같이</small></span>
                    <span className="mid">{whereText(p)}</span>
                    <Chip p={p} />
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      ) : tab === "line" ? (
        <>
          {neighborsCard}
          {crossCard}
          <div className="cl-card">
            <div className="cl-card-h">
              <TrainFront size={15} /> 본선 운전 중 <small>{driving.length}명</small>
            </div>
            {LIVE_DEPOTS.map((dep) => {
              const list = driving.filter((p) => p.depot === dep).sort((a, b) => String(a.dia).localeCompare(String(b.dia), "ko", { numeric: true }));
              return (
                <div key={dep} className="cl-lgrp">
                  <div className="cl-lgrp-h">
                    {dep} <small>{list.length}</small>
                  </div>
                  <div className="cm-room-b">
                    {list.length ? list.map((p) => <Chip key={p.id} p={p} />) : <span className="cl-empty">없음</span>}
                  </div>
                </div>
              );
            })}
            {(() => {
              const idle = now.filter((p) => p.cur && (p.cur.type === "TURN" || p.cur.type === "SLEEP"));
              return idle.length ? (
                <div className="cl-lgrp">
                  <div className="cl-lgrp-h">
                    회차·주박 <small>{idle.length}</small>
                  </div>
                  <div className="cm-room-b">
                    {idle.map((p) => (
                      <Chip key={p.id} p={p} />
                    ))}
                  </div>
                </div>
              ) : null;
            })()}
            <button type="button" className="cl-more" onClick={() => setLineDetail((x) => !x)}>
              {lineDetail ? "노선도 접기" : "노선도로 어느 역인지 자세히 보기"}
            </button>
          </div>
          {lineDetail && <LineMap now={now} t={t} onOpen={setOpen} myId={me?.id} track={track} stations={stationsOf(line)} firstDepot={LIVE_DEPOTS[0]} secondDepot={LIVE_DEPOTS[1]} />}
        </>
      ) : (
        <Site site={tab} />
      )}

      <div className="cl-foot">
        가까운 동료 · 적당한 거리 표시는 이 폰에만 저장되고 다른 사람에게 보이지 않아요.
        <br />
        근무 중 {onDuty}명 · GPS 없이 교번·시각표(행로표){line === 1 ? "·셔틀" : "·도보"}로 추정한 위치예요. 진한 칩 = 확실(운전·승계) · 옅은 칩 = 추정(식사·대기) · 점선 = 이동 경계라 애매
      </div>

      <BottomSheet
        open={staffOpen}
        onClose={() => setStaffOpen(false)}
        tall
        label="운용실 지도실 명단"
        head={
          <div className="ui-between">
            <div style={{ fontSize: "calc(20px * var(--ui-fs, 1))", fontWeight: 800 }}>운용실 · 지도실 명단</div>
            <button type="button" className="ui-pill" onClick={() => setStaff(STAFF_DEFAULT)}>
              처음 명단으로
            </button>
          </div>
        }
      >
        <div className="cl-staffform" key={staffOpen ? JSON.stringify(staff) : "x"}>
          {LIVE_DEPOTS.map((sname) => (
            <div key={sname} className="cl-staffgrp">
              <div className="cl-lgrp-h">{sname}</div>
              {[
                ["guide", "지도실"],
                ["갑", "운용 갑반"],
                ["을", "운용 을반"],
                ["병", "운용 병반"],
              ].map(([k, lb]) => (
                <label key={k} className="cl-staffrow">
                  <span>{lb}</span>
                  <input
                    className="ui-input"
                    defaultValue={(staff[sname]?.[k] || []).join(", ")}
                    placeholder="이름을 쉼표나 띄어쓰기로"
                    onBlur={(e) => {
                      const v = splitNames(e.target.value);
                      setStaff((prev) => ({ ...prev, [sname]: { ...(prev[sname] || {}), [k]: v } }));
                    }}
                  />
                </label>
              ))}
            </div>
          ))}
          <div className="cl-staffgrp">
            <div className="cl-lgrp-h">운용 근무 시간</div>
            {[
              ["opsDayIn", "주간 출근"],
              ["opsDayOut", "주간 퇴근"],
              ["opsNightIn", "야간 출근"],
              ["opsNightOut", "야간 퇴근 (다음날)"],
            ].reduce((rows, x, i) => (i % 2 ? rows[rows.length - 1].push(x) : rows.push([x]), rows), []).map((row) => (
              <div key={row[0][0]} className="cl-staffrow two">
                {row.map(([k, lb]) => (
                  <label key={k}>
                    <span>{lb}</span>
                    <input
                      className="ui-input"
                      type="time"
                      defaultValue={hm(staff[k] ?? STAFF_DEFAULT[k])}
                      onChange={(e) => {
                        const [h, m] = e.target.value.split(":").map(Number);
                        if (!isNaN(h)) setStaff((prev) => ({ ...prev, [k]: h * 60 + (m || 0) }));
                      }}
                    />
                  </label>
                ))}
              </div>
            ))}
          </div>
          <div className="cl-note">갑·을·병반은 21일 주기로 주간 1주씩 돌고, 야간은 나머지 두 반이 하루씩 번갈아요. 이 폰에만 저장돼요.</div>
          <div style={{ height: 16 }} />
        </div>
      </BottomSheet>

      <BottomSheet
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        tall
        label="추정 기준"
        head={
          <div className="ui-between">
            <div>
              <div className="ui-sub">위치 추정</div>
              <div style={{ fontSize: "calc(20px * var(--ui-fs, 1))", fontWeight: 800 }}>기준 바꾸기</div>
            </div>
            <button type="button" className="ui-pill" onClick={() => changeRule({ ...RULE_DEFAULT })}>
              기본값으로
            </button>
          </div>
        }
      >
        <div className="cl-rules">
          {RULE_DEF.map(([k, label, mn, mx]) => (
            <label key={k} className="cl-rule">
              <span>
                {label}
                <b className={RULES[k] !== RULE_DEFAULT[k] ? "chg" : ""}>{RULES[k]}분</b>
              </span>
              <input type="range" min={mn} max={mx} value={RULES[k]} onChange={(e) => changeRule({ [k]: Number(e.target.value) })} />
            </label>
          ))}
          <div className="cl-rule car">
            <span>자기차로 기지↔역 다니는 다이아</span>
            <small>출근 때 차 몰고 역으로 가서, 일 끝나면 그 차로 기지로 들어가요. 쉼표로 여러 개 (예: 안27, 월30)</small>
            <label className="cl-carin">
              <em>거의 자기차</em>
              <input key={"cs" + ruleTick} defaultValue={RULES.carSure} placeholder="안27" onBlur={(e) => changeRule({ carSure: e.target.value.trim() })} />
            </label>
            <label className="cl-carin">
              <em>자기차일 수도</em>
              <input key={"cm" + ruleTick} defaultValue={RULES.carMaybe} placeholder="안26" onBlur={(e) => changeRule({ carMaybe: e.target.value.trim() })} />
            </label>
          </div>
          <div className="cl-note">바꾸면 바로 다시 계산되고 이 폰에 저장돼요. 경계 근처(승강장 ±1.5분, 출고선 ±5분, 식사 시작 ±5분·끝 ±10분, 셔틀 승강장 ±2분)는 점선 칩으로 "추정" 표시돼요.</div>
          <div style={{ height: 16 }} />
        </div>
      </BottomSheet>

      <BottomSheet
        open={!!sel}
        onClose={() => setOpen(null)}
        tall
        label="동선"
        head={
          sel && (
            <div>
              <div className="ui-between">
                <div>
                  <div className="ui-sub">
                    {sel.depot} · {sel.dia}
                    {sel.key ? ` (${sel.key})` : ""}
                  </div>
                  <div style={{ fontSize: "calc(20px * var(--ui-fs, 1))", fontWeight: 800 }}>{sel.name}</div>
                </div>
                <button type="button" className={"ui-pill" + (track.includes(sel.id) ? " warn" : "")} onClick={() => toggleTrack(sel.id)}>
                  <Star size={15} fill={track.includes(sel.id) ? "currentColor" : "none"} />
                  {track.includes(sel.id) ? "추적 중" : "추적"}
                </button>
              </div>
              <div className="cl-tagbtns">
                <button type="button" className={"cl-tagbtn close" + (tags[sel.id] === "close" ? " on" : "")} onClick={() => setTag(sel.id, "close")}>
                  <Heart size={14} fill={tags[sel.id] === "close" ? "currentColor" : "none"} /> 가까운 동료
                </button>
                <button type="button" className={"cl-tagbtn space" + (tags[sel.id] === "space" ? " on" : "")} onClick={() => setTag(sel.id, "space")}>
                  <Feather size={14} /> 적당한 거리
                </button>
              </div>
              {(() => {
                const ph = phoneOf ? phoneOf(sel.name, sel.depot) : "";
                const num = ph.replace(/[^0-9+]/g, "");
                if (num.length < 7) return null;
                return (
                  <div className="cl-phone">
                    <span className="num">{ph}</span>
                    <a className="cl-phbtn call" href={`tel:${num}`} aria-label={`${sel.name}에게 전화`}>
                      <Phone size={15} /> 전화
                    </a>
                    <a className="cl-phbtn" href={`sms:${num}`} aria-label={`${sel.name}에게 문자`}>
                      <MessageSquare size={15} /> 문자
                    </a>
                  </div>
                );
              })()}
              <div className="cl-sel-now">{whereText(sel)}</div>
              {selHand.giver && (
                <div className="cl-sel-hand">
                  {hm(selHand.giver.at)} {selHand.giver.where} 승계 ← {selHand.giver.p.dia} {selHand.giver.p.name}
                </div>
              )}
              {selHand.taker && (
                <div className="cl-sel-hand">
                  {hm(selHand.taker.at)} {selHand.taker.where} 승계 → {selHand.taker.p.dia} {selHand.taker.p.name}
                </div>
              )}
              {routeView && (
                <div className="ui-seg cl-selview" role="tablist" style={{ "--i": selView === "route" ? 1 : 0, "--n": 2 }}>
                  <button type="button" role="tab" aria-selected={selView !== "route"} onClick={() => setSelView("tl")}>
                    시간표
                  </button>
                  <button type="button" role="tab" aria-selected={selView === "route"} onClick={() => setSelView("route")}>
                    행로표
                  </button>
                </div>
              )}
            </div>
          )
        }
      >
        {sel && selView === "route" && routeView && (
          <div className="cl-selroute">
            {routeView(sel.name, sel.depot, today) || <div className="cl-empty">이 날은 행로표가 없어요</div>}
          </div>
        )}
        {sel && (selView !== "route" || !routeView) && (
          <div className="cl-tl">
            {sel.segs.length === 0 && <div className="cl-empty">오늘 근무가 없어요</div>}
            {sel.segs.map((s, i) => {
              const nowSeg = t >= s.s && t < s.e;
              const past = s.e <= t;
              return (
                <div key={i} className={"cl-tli" + (nowSeg ? " now" : "") + (past ? " past" : "") + (s.type === "DRIVE" ? " drive" : "")}>
                  <div className="tm">{hm(s.s)}</div>
                  <div className="dot" />
                  <div className="tx">
                    <b>{s.type === "DRIVE" ? s.text : placeLabel(s)}</b>
                    <small>
                      {s.type === "DRIVE" ? (nowSeg ? trainSpot(s.leg, t) : `${hm(s.s)} ~ ${hm(s.e)}`) : s.text}
                      {nowSeg ? ` · ${sel.fuzzy ? "추정 (경계)" : CONF[s.conf]}` : ""}
                    </small>
                  </div>
                </div>
              );
            })}
            <div style={{ height: 20 }} />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
