// 실시간 위치 추정 엔진 — GPS 없이 교번 + 열차 시각표 + 셔틀 + 행동 규칙으로
// 시각은 모두 "그날 0시부터 분" (자정 넘으면 1440 이상)
import TT from "./crewTT.json";
import TT2 from "./crewTT2.json"; // 2호선 (문양·경산) — 일일열차정보 엑셀에서
const L2_ST = new Set(TT2.st);
// 두 노선 다이아를 한 시간표로 (키: 안·월·경·문 + 번호)
for (const d of Object.keys(TT2.days || {})) TT.days[d] = { ...(TT.days[d] || {}), ...TT2.days[d] };
import { busList, BUS_RIDE } from "./busTT";

export const SITES = ["안심", "월배", "경산", "문양"];
export const LINE_SITES = { 1: ["안심", "월배"], 2: ["문양", "경산"] };
export const lineOfDepot = (d) => (d === "경산" || d === "문양" ? 2 : 1);
// 셔틀 없이 걸어서 다니는 곳 (사업소 ↔ 역 5~10분)
const WALK_SITES = new Set(["경산", "문양"]);
const WALK = 8;
const PREFIX = { 안심: "안", 월배: "월", 경산: "경", 문양: "문" };
// 야간 다이아 시작 번호 (교번 목록의 "~")
const NIGHT_FROM = { 안심: 25, 월배: 25, 경산: 21, 문양: 24 };
export const isNightDia = (depot, n) => typeof n === "number" && n >= (NIGHT_FROM[depot] ?? 25);

// 행동 규칙 (분) — 바꾸면 다시 계산됨
export const RULES = {
  preWork: 30, // 출근 몇 분 전부터 기지
  enter: 12, // 내린 뒤 대기실 입력까지
  mealMax: 50, // 식사 최대 길이
  mealMin: 20, // 이보다 짧으면 식사 안 감
  backBefore: 30, // 다음 승계 몇 분 전 대기실 복귀
  platBefore: 4, // 몇 분 전 승강장으로
  inputBefore: 60, // 출고 몇 분 전 입력
  yardBefore: 55, // 출고 몇 분 전 출고선으로
  wakeBefore: 75, // 주박 후 첫 열차 몇 분 전 기상 (입력은 60분 전까지)
  offSure: 10, // 내린 뒤 셔틀까지 이만큼 남으면 대기실 들렀다 감
  offDirect: 5, // 이보다 빠듯하면 바로 셔틀로 (그 사이는 반반)
  busMin: 0, // 내리는 시각 셔틀까지 후보 (기사님께 말해서 잡고 타기도 함)
  busTight: 3, // 내리고 이 안쪽 셔틀은 '빠듯' → 놓칠 때 다음 셔틀 + 잡아줄 사람 전화
  // 자기차로 기지↔역 다니는 다이아 (쉼표로) — 출근 때 차 몰고 역으로, 일 끝나고 그 차로 기지로
  carSure: "안27", // 거의 자기차
  carMaybe: "안26, 안37", // 셔틀일 수도, 자기차일 수도
};
const CAR_RIDE = 6;
const carList = (s) => String(s || "").split(/[\s,]+/).filter(Boolean);
function carModeOf(key) {
  if (!key) return null;
  if (carList(RULES.carSure).includes(key)) return "sure";
  if (carList(RULES.carMaybe).includes(key)) return "maybe";
  return null;
}
export function setRules(patch) {
  Object.assign(RULES, patch || {});
}
export const BASE_OF = { 안심: "안심기지", 월배: "월배기지", 경산: "경산승무사업소", 문양: "문양기지" };
export const ST_OF = { 안심: "안심", 월배: "대곡", 경산: "영남대", 문양: "문양" }; // 기지·사업소에서 오가는 역
const siteOfStation = (s) =>
  s === "안심" || s === "안심기지"
    ? "안심"
    : s === "대곡" || s === "진천" || s === "월배기지"
    ? "월배"
    : s === "영남대" || s === "경산승무사업소"
    ? "경산"
    : s === "문양" || s === "문양기지"
    ? "문양"
    : null;
// 2호선: 문양 빼고 첫차(05:30 무렵)가 역에서 나가는 곳은 그 역 주박 (영남대 포함)
const stationSleep = (s) => L2_ST.has(s) && s !== "문양";
const isBase = (s) => s === "안심기지" || s === "월배기지" || s === "경산승무사업소" || s === "문양기지";

// 장소 종류 (보드 순서)
export const PLACE_TYPES = [
  { k: "B_WAIT", label: (s) => BASE_OF[s] || `${s}기지` },
  { k: "B_YARD", label: (s) => `${BASE_OF[s] || s + "기지"} 출고선 (입환)` },
  { k: "B_BUS", label: (s) => `${s}기지 셔틀 승강장` },
  { k: "BUS", label: (s) => `셔틀 이동 중 (${s}기지 ↔ ${ST_OF[s]}역)` },
  { k: "WALK", label: (s) => `걸어서 이동 중 (${BASE_OF[s]} ↔ ${ST_OF[s]}역)` },
  { k: "CAR", label: (s) => `자기차 이동 중 (${s}기지 ↔ ${ST_OF[s]}역)` },
  { k: "S_BUS", label: (s) => `${ST_OF[s]}역 셔틀 승강장` },
  { k: "S_WAIT", label: (s) => `${ST_OF[s]}역 대기실` },
  { k: "S_PLAT", label: (s) => `${ST_OF[s]}역 승강장 (승계)` },
  { k: "MEAL", label: (s) => `식사 (${s === "월배" ? "대곡·월배" : s})` },
  { k: "B_SLEEP", label: (s) => `${s} 야간기지입고` },
  { k: "OPS", label: (s) => `${s} 운용실` },
  { k: "GUIDE", label: (s) => `${s} 지도실` },
];

export function dayTypeOf(date, holidaySet) {
  const d = date.getDay();
  const iso = ymd(date);
  if (d === 6) return "토요일";
  if (d === 0 || holidaySet?.has?.(iso)) return "공휴일";
  return "평일";
}
export function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const hm = (m) => {
  if (m == null || !isFinite(m)) return "-";
  const x = Math.round(m);
  const hh = Math.floor(x / 60) % 24,
    mm = ((x % 60) + 60) % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};
const toMin = (s) => {
  if (!s || s === "-") return null;
  const m = String(s).match(/(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// ─ 셔틀 고르기 ─
function busesFrom(site, from, day) {
  return busList(site, from, day);
}
// 기한(도착) 안에 들어오는 가장 늦은 차. 없으면 null
function lastBusBy(site, from, day, deadline, notBefore = -1e9) {
  const L = busesFrom(site, from, day);
  let best = null;
  for (const t of L) if (t + BUS_RIDE <= deadline && t >= notBefore) best = t;
  return best;
}
function firstBusAfter(site, from, day, t0) {
  const L = busesFrom(site, from, day);
  for (const t of L) if (t >= t0) return t;
  return null;
}
// 출근 시각에 가장 가까운 차 (도착 기한 안)
function nearestBusTo(site, day, target, deadline) {
  const L = busesFrom(site, "base", day).filter((t) => t + BUS_RIDE <= deadline);
  if (!L.length) return null;
  // 보통 출근 시각 바로 다음 셔틀 (10분 안쪽 앞 셔틀·그다음 셔틀은 "or" 로 따로 표시)
  const first = L.find((t) => t >= target);
  if (first != null) return first;
  return L[L.length - 1];
}

// 승계 상대 후보: 같은 열차번호 + (2호선) 같은 차량 DIA
export function trainCands(byTrain, L) {
  const a = byTrain?.get(L.no) || [];
  if (L.car == null) return a;
  const b = (byTrain.get("car:" + L.car) || []).filter((x) => !a.includes(x));
  return b.length ? a.concat(b) : a;
}
export function addTrain(byTrain, leg, item) {
  if (!byTrain.has(leg.no)) byTrain.set(leg.no, []);
  byTrain.get(leg.no).push(item);
  if (leg.car != null) {
    const k = "car:" + leg.car;
    if (!byTrain.has(k)) byTrain.set(k, []);
    byTrain.get(k).push(item);
  }
}

// ─ 승무다이아 열차 ─
function legsOf(key, day) {
  const L = TT.days?.[day]?.[key];
  if (!Array.isArray(L)) return [];
  // 행로표의 "21:03 안23 #1251(안심회차)" 는 시간표에 "1251 안심 20:08 → 안심 21:03" 처럼 들어있음.
  // 실제로는 그 시각(도착 시각)에 그 역에서 차를 넘겨받는 것 → 운전 구간이 아님
  return L.map(([k, no, from, dep, to, arr, car]) => {
    // 자정 넘은 입고(24:00 → 00:00 으로 적힌 것)는 그날 밤으로
    if (dep < 180) (dep += 1440), (arr += 1440);
    const base = from === to ? { k, no, from, dep: arr - 0.2, to, arr, take: true } : { k, no, from, dep, to, arr };
    if (car != null) base.car = car; // 2호선: 차량 DIA 번호 — 종착역에서 열차번호가 바뀌어도 같은 차
    return base;
  }).sort((a, b) => a.dep - b.dep);
}
// 야간 다이아: 가장 긴 틈 기준으로 아침(전날 출근분) / 저녁 으로 나눔
function splitNight(legs) {
  if (legs.length < 2) return { morning: [], evening: legs };
  let gi = 0,
    g = -1;
  for (let i = 0; i < legs.length - 1; i++) {
    const d = legs[i + 1].dep - legs[i].arr;
    if (d > g) (g = d), (gi = i);
  }
  return { morning: legs.slice(0, gi + 1), evening: legs.slice(gi + 1) };
}

// 노선별 역 순서·주행 프로필 (2호선은 역 간격을 고르게 잡은 대략치)
const L2SET = new Set([...TT2.st, "문양기지"]);
const profOf = (leg) => (leg && (L2SET.has(leg.from) || L2SET.has(leg.to)) ? TT2 : TT);
export const stationsOf = (line) => (line === 2 ? TT2.st : TT.st);
// 운전 중 현재 역 계산
export function trainSpot(leg, t) {
  const PR = profOf(leg);
  const st = PR.st;
  const a = st.indexOf(leg.from),
    b = st.indexOf(leg.to);
  if (a < 0 || b < 0 || a === b) {
    if (leg.k === "F") return `${leg.from} → ${leg.to} 출고 중`;
    if (leg.k === "G") return `${leg.from} → ${leg.to} 입고 중`;
    return leg.from === "안심" ? "안심 ↔ 하양 왕복" : `${leg.from} 부근`;
  }
  const downDir = b > a;
  const P = downDir ? PR.down : PR.up;
  const pa = P[a],
    pb = P[b];
  const span = pb - pa || 1;
  const x = pa + ((t - leg.dep) / (leg.arr - leg.dep || 1)) * span; // 진행 방향으로 늘어나는 프로필
  const step = downDir ? 1 : -1;
  for (let i = a; i !== b; i += step) {
    const depHere = P[i] + (i === a ? 0 : PR.dwell);
    const arrNext = P[i + step];
    if (x < depHere) return `${st[i]} 정차`;
    if (x < arrNext) return `${st[i]} → ${st[i + step]}`;
  }
  return `${st[b]} 도착`;
}

// ─ 타임라인 만들기 ─
// seg: { s, e, site, type, text, conf(1~3), leg? }
function seg(arr, s, e, site, type, text, conf, extra) {
  if (e - s <= 0.01) return;
  arr.push({ s, e, site, type, text, conf, ...(extra || {}) });
}
const PLACE_TEXT = (site, type) => PLACE_TYPES.find((p) => p.k === type)?.label(site) || type;

function addWaitStation(out, site, from, to, nextDep, isEnd) {
  // 역에서 내린 뒤 → 대기실 입력 → (식사) → 30분 전 복귀 → 4분 전 승강장
  const enter = from + RULES.enter;
  seg(out, from, Math.min(enter, to), site, "S_WAIT", "대기실 · 입력", 2);
  if (to - enter >= RULES.mealMin + 15) {
    const mealEnd = Math.min(enter + RULES.mealMax, to - (isEnd ? 0 : RULES.backBefore));
    if (mealEnd - enter >= RULES.mealMin) {
      seg(out, enter, mealEnd, site, "MEAL", "식사", 1);
      seg(out, mealEnd, to, site, "S_WAIT", "대기실", 1);
      return;
    }
  }
  seg(out, enter, to, site, "S_WAIT", "대기실", 1);
}

// 역(st) → 기지(base) 로 셔틀 (deadline 안에 도착)
function goToBase(out, site, day, t0, deadline) {
  if (WALK_SITES.has(site)) {
    seg(out, t0, t0 + WALK, site, "WALK", `걸어서 ${BASE_OF[site]}로`, 2);
    return t0 + WALK;
  }
  let bus = lastBusBy(site, "st", day, deadline, t0);
  if (bus == null) bus = firstBusAfter(site, "st", day, t0);
  if (bus == null || bus + BUS_RIDE > deadline + 30) {
    // 셔틀 없음 → 걸어서/차량 10분
    const s = Math.max(t0, deadline - 10);
    seg(out, s, s + 10, site, "CAR", "셔틀 끊김 · 기지로 (자기차·도보)", 1);
    return s + 10;
  }
  seg(out, Math.max(t0, bus - 4), bus, site, "S_BUS", `${hm(bus)} 셔틀 대기`, 2);
  seg(out, bus, bus + BUS_RIDE, site, "BUS", `${hm(bus)} 셔틀 → 기지`, 2);
  return bus + BUS_RIDE;
}
function goToStation(out, site, day, t0, deadline, preferAt) {
  if (WALK_SITES.has(site)) {
    // 출근(입력) 하고 곧 걸어서 역 대기실로 — 늦어도 승계 20분 전쯤엔 출발
    const leave = Math.max(t0, Math.min(preferAt != null ? preferAt + 3 : deadline - 20, deadline - WALK));
    seg(out, leave, leave + WALK, site, "WALK", `걸어서 ${ST_OF[site]}역으로`, 1);
    return leave + WALK;
  }
  let bus = preferAt != null ? nearestBusTo(site, day, preferAt, deadline) : lastBusBy(site, "base", day, deadline, t0);
  let early = false;
  if (bus != null && bus < t0 - 15) {
    // 출근 뒤엔 셔틀이 없음: 보통 그 전 막차를 타고 미리 나감 (출근 딱 맞춰 오면 자기차)
    if (preferAt != null && bus >= t0 - 40) early = true;
    else bus = lastBusBy(site, "base", day, deadline, t0);
  }
  if (bus == null) {
    const s = Math.max(t0, deadline - 12);
    seg(out, s, s + 10, site, "BUS", "역으로 이동 (셔틀 없음)", 1);
    return s + 10;
  }
  seg(out, bus - 4, bus, site, "B_BUS", `${hm(bus)} 셔틀 대기`, 2);
  seg(out, bus, bus + BUS_RIDE, site, "BUS", `${hm(bus)} 셔틀 → ${ST_OF[site]}역${early ? " (막차 · 출근 맞춰 오면 자기차)" : ""}`, early ? 1 : 2);
  return bus + BUS_RIDE;
}

// 다음 열차 타기 전까지 (현재 위치 loc 에서 시각 t)
function bridge(out, day, loc, t, next, homeSite, opts = {}) {
  const dep = next.dep;
  const nSite = siteOfStation(next.from);
  const curSite = siteOfStation(loc);
  // 같은 역에서 곧바로 이어 타기 (회차·승계)
  if (loc === next.from && dep - t < 25 && !isBase(loc)) {
    if (opts.turnHere) seg(out, t, dep, null, "TURN", `${loc} 회차`, 3, { where: loc });
    // 같은 열차가 번호만 바꿔 이어짐 (F1028→1028, 1846→G1846 입고 등): 차받기·승계 아님
    else if (opts.cont) seg(out, t, dep, null, "TURN", `${loc} 정차 · ${next.no} 이어서`, 3, { where: loc, cont: true });
    else if (nSite && loc !== ST_OF[nSite]) seg(out, t, dep, null, "TURN", `${loc} 승강장`, 2, { where: loc }); // 진천 등
    // 같은 기관사가 같은 역에서 곧바로 이어 타면 회차 (안심·대곡 포함 — 다른 열차 승계 아님)
    else seg(out, t, dep, null, "TURN", opts.start ? `${loc} 승강장` : `${loc} 회차`, opts.start ? 2 : 3, { where: loc });
    return;
  }
  if (isBase(next.from)) {
    // 다음이 출고 → 60분 전 기지 입력, 55분 전 출고선
    const site = nSite;
    const inputAt = dep - RULES.inputBefore,
      yardAt = dep - RULES.yardBefore;
    if (isBase(loc) && curSite === site) {
      if (!opts.start) {
        seg(out, t, Math.min(t + 15, yardAt), site, "B_WAIT", "기지 · 입력", 2);
        const t1 = Math.min(t + 15, yardAt);
        if (inputAt - t1 >= 25) {
          const me = Math.min(t1 + 45, inputAt - 5);
          seg(out, t1, me, site, "MEAL", "식사", 1);
          seg(out, me, yardAt, site, "B_WAIT", "기지 · 출고 입력", 2);
        } else seg(out, t1, yardAt, site, "B_WAIT", "기지 · 출고 입력", 2);
      } else seg(out, t, yardAt, site, "B_WAIT", opts.start, 1);
    } else if (curSite === site && !isBase(loc)) {
      // 역 → 식사(선택) → 셔틀 → 기지
      const arriveBy = inputAt;
      const enter = t + RULES.enter;
      seg(out, t, enter, site, "S_WAIT", "대기실 · 입력", 2);
      let bus = lastBusBy(site, "st", day, arriveBy, enter + 30);
      if (bus != null && bus - enter >= 30) {
        const me = Math.min(enter + RULES.mealMax, bus - 6);
        seg(out, enter, me, site, "MEAL", "식사", 1);
        seg(out, me, bus - 4, site, "S_WAIT", "대기실", 1);
        const a = goToBase(out, site, day, bus - 4, arriveBy);
        seg(out, a, yardAt, site, "B_WAIT", "기지 · 출고 입력", 2);
      } else {
        const a = goToBase(out, site, day, enter, arriveBy);
        if (inputAt - a >= 30) {
          const me = Math.min(a + 45, inputAt - 5);
          seg(out, a, a + 5, site, "B_WAIT", "기지 도착", 2);
          seg(out, a + 5, me, site, "MEAL", "식사", 1);
          seg(out, me, yardAt, site, "B_WAIT", "기지 · 출고 입력", 2);
        } else seg(out, a, yardAt, site, "B_WAIT", "기지 · 출고 입력", 2);
      }
    } else {
      // 다른 곳 (예: 아침 주박지) → 그냥 대기
      seg(out, t, yardAt, site, "B_WAIT", opts.start || "기지", 1);
    }
    seg(out, yardAt, dep, site, "B_YARD", `출고선 · ${next.no} 준비`, 2);
    return;
  }
  // 다음이 역에서 타기
  if (nSite) {
    const platAt = dep - RULES.platBefore;
    if (isBase(loc) && curSite === nSite && opts.car === "sure") {
      // 자기차: 기지에 있다가 승계 15분쯤 전에 맞춰 차 몰고 역으로
      const leave = Math.max(t, platAt - 15 - CAR_RIDE);
      seg(out, t, leave, nSite, "B_WAIT", opts.start || "기지", 1);
      seg(out, leave, leave + CAR_RIDE, nSite, "CAR", `자기차 → ${ST_OF[nSite]}역`, 1);
      seg(out, leave + CAR_RIDE, platAt, nSite, "S_WAIT", "대기실 · 입력", 2);
      seg(out, platAt, dep, nSite, "S_PLAT", `승강장 · ${next.no} 승계`, 3);
      return;
    }
    if (isBase(loc) && curSite === nSite) {
      const n0 = out.length;
      const a = goToStation(out, nSite, day, t, dep - 8, opts.preferBus);
      if (opts.car === "maybe") for (let i = n0; i < out.length; i++) if (out[i].type === "BUS" && !/자기차/.test(out[i].text)) out[i].text += " (자기차일 수도)";
      // 셔틀(또는 셔틀 없이 이동) 전까지 기지에 있음
      if (out[n0] && out[n0].s > t) {
        const e0 = out[n0].s;
        // 입고 뒤 기지에서 오래 쉬면: 입력 → 식사 → 기지
        if (!opts.start && e0 - t >= RULES.enter + RULES.mealMin + 15) {
          const me = Math.min(t + RULES.enter + RULES.mealMax, e0 - 15);
          out.splice(
            n0,
            0,
            { s: t, e: t + RULES.enter, site: nSite, type: "B_WAIT", text: "기지 · 입력", conf: 2 },
            { s: t + RULES.enter, e: me, site: nSite, type: "MEAL", text: "식사", conf: 1 },
            { s: me, e: e0, site: nSite, type: "B_WAIT", text: "기지", conf: 1 }
          );
        } else out.splice(n0, 0, { s: t, e: e0, site: nSite, type: "B_WAIT", text: opts.start || "기지", conf: 1 });
      }
      if (!opts.start && out.length >= 3) {
        // 기지에 막 들어온 경우: 식사 여부
      }
      // 출근 10분 안쪽 앞 셔틀을 탔을 수도 → 그 사이는 "아직 기지 or 역"
      if (opts.preferBus != null) {
        const b1m = a - BUS_RIDE;
        const pre = busesFrom(nSite, "base", day).filter((b) => b >= opts.preferBus - 10 && b < b1m).pop();
        if (pre != null && pre < b1m - 5) {
          const e0 = b1m - 4;
          for (let i = out.length - 1; i >= 0; i--) {
            const x = out[i];
            if (x.type !== "B_WAIT" || x.e <= pre || x.s >= e0) continue;
            if (x.s >= pre && x.e <= e0) out.splice(i, 1);
            else if (x.s < pre) x.e = pre;
          }
          seg(out, pre, e0, nSite, "B_WAIT", `${hm(pre)} 셔틀 탔으면 역 대기실 · 아니면 ${hm(b1m)} 셔틀`, 1, { orType: "S_WAIT" });
        }
      }
      // 출근 무렵 셔틀 다음 것도 시간 맞으면 → 그 사이는 "역 대기실 or 아직 기지" (둘 다 가능)
      const b1 = a - BUS_RIDE;
      const nb = opts.preferBus != null ? firstBusAfter(nSite, "base", day, b1 + 1) : null;
      if (nb != null && nb - b1 <= 40 && nb + BUS_RIDE <= platAt - 10) {
        seg(out, a, nb + BUS_RIDE, nSite, "S_WAIT", `${hm(b1)} 셔틀이면 역 대기실 · ${hm(nb)} 셔틀이면 아직 기지`, 1, { orType: "B_WAIT" });
        seg(out, nb + BUS_RIDE, platAt, nSite, "S_WAIT", "대기실 · 입력", 2);
      } else seg(out, a, platAt, nSite, "S_WAIT", "대기실 · 입력", 2);
      seg(out, platAt, dep, nSite, "S_PLAT", `승강장 · ${next.no} 승계`, 3);
      return;
    }
    if (loc === next.from || curSite === nSite) {
      if (opts.start) seg(out, t, platAt, nSite, "S_WAIT", opts.start, 1);
      else addWaitStation(out, nSite, t, platAt, dep, false);
      seg(out, platAt, dep, nSite, "S_PLAT", `승강장 · ${next.no} 승계`, 3);
      return;
    }
  }
  // 그 밖의 역 (하양·설화명곡·방촌·교대 등)
  const where = next.from;
  if (opts.sleep) seg(out, t, dep - 15, null, "SLEEP", `${where} 주박`, 1, { where });
  seg(out, opts.sleep ? dep - 15 : t, dep, null, "TURN", `${where} 승강장`, 2, { where });
}

function driveSegs(out, legs) {
  for (const L of legs) {
    const site = siteOfStation(L.from) || siteOfStation(L.to);
    const label = L.k === "F" ? "출고" : L.k === "G" ? "입고" : L.k === "R" ? "회송" : "운전";
    const text = L.take ? `${L.no} 차받기 · ${L.from} 회차` : `${L.no} ${label} · ${L.from}→${L.to}`;
    out.push({ s: L.dep, e: L.arr, site, type: "DRIVE", text, conf: 3, leg: L });
  }
}

// 번호의 숫자 부분이 같으면 같은 열차 (출고 F·입고 G·회송 R 은 앞뒤 운행과 이어짐)
const sameTrain = (a, b) =>
  !!a &&
  !!b &&
  !a.take &&
  ((String(a.no).replace(/\D/g, "") === String(b.no).replace(/\D/g, "") && a.no !== b.no) ||
    // 800대 회송 → 곧바로 영업 (2801 회송 문양→이곡 → 2001 이곡 출발 등)
    ((a.k === "R" || b.k === "R") && a.to === b.from && b.dep - a.arr <= 5));
function chain(out, day, legs, homeSite, startLoc, startT, startOpts) {
  // 자기차는 첫 승계(기지 → 역)에만
  let loc = startLoc,
    t = startT;
  legs.forEach((L, i) => {
    bridge(out, day, loc, t, L, homeSite, i === 0 ? startOpts : { turnHere: legs[i - 1]?.take, cont: sameTrain(legs[i - 1], L) });
    driveSegs(out, [L]);
    loc = L.to;
    t = L.arr;
  });
  return { loc, t };
}

function finishDay(out, day, loc, t, outT, homeSite, endText = "기지 · 퇴근", car = null, toBase = false) {
  const site = siteOfStation(loc) || homeSite;
  const end = Math.max(outT ?? t + 30, t + 15);
  if (WALK_SITES.has(site) && !isBase(loc) && siteOfStation(loc)) {
    // 2호선: 내리면 걸어서 사업소로 → 종무 보고 (사업소에서)
    seg(out, t, t + 3, site, "S_WAIT", "대기실", 1);
    seg(out, t + 3, t + 3 + WALK, site, "WALK", `걸어서 ${BASE_OF[site]}로`, 2);
    const a = t + 3 + WALK;
    seg(out, a, Math.max(end, a + 5), site, "B_WAIT", toBase ? endText : `${BASE_OF[site]} · 종무 보고 · 퇴근`, 2);
    return Math.max(end, a + 5);
  }
  if (!toBase && !isBase(loc) && siteOfStation(loc)) {
    // 주간 퇴근: 자기차로 나왔거나 셔틀이 끊겼으면 → 역 대기실에서 운용에 전화하고 바로 퇴근
    const b = firstBusAfter(site, "st", day, t + RULES.busMin);
    if (car === "sure" || b == null || b - t > 45) {
      seg(out, t, t + 10, site, "S_WAIT", "대기실 · 운용에 전화 → 바로 퇴근 (자기차)", 2);
      return t + 10;
    }
  }
  if (car === "sure" && !isBase(loc) && siteOfStation(loc)) {
    // 아침에 몰고 온 자기차로 기지에 들어감
    seg(out, t, t + 10, site, "S_WAIT", "대기실 · 종무 입력", 2);
    seg(out, t + 10, t + 10 + CAR_RIDE, site, "CAR", "자기차 → 기지", 1);
    const a = t + 10 + CAR_RIDE;
    seg(out, a, Math.max(end, a + 5), site, "B_WAIT", endText, 2);
    return Math.max(end, a + 5);
  }
  if (isBase(loc)) {
    seg(out, t, end, site, "B_WAIT", "기지 · 마감 입력", 2);
    return end;
  }
  if (siteOfStation(loc)) {
    // 내린 뒤 셔틀: 여유 있으면 대기실에서 종무 입력 후, 빠듯하면(3~10분) 바로 셔틀로
    const bus = firstBusAfter(site, "st", day, t + RULES.busMin);
    if (bus == null || bus - t > 45) {
      seg(out, t, t + 10, site, "S_WAIT", "대기실 · 종무 입력", 2);
      const s2 = t + 10;
      seg(out, s2, s2 + 10, site, car ? "CAR" : "BUS", car ? "자기차 → 기지" : "기지로 이동 (셔틀 없음)", 1);
      seg(out, s2 + 10, Math.max(end, s2 + 15), site, "B_WAIT", "기지 · 퇴근 준비", 2);
      return Math.max(end, s2 + 15);
    }
    const gap = bus - t;
    if (gap >= RULES.offSure) {
      seg(out, t, bus - 4, site, "S_WAIT", "대기실 · 종무 입력", 2);
      seg(out, bus - 4, bus, site, "S_BUS", `${hm(bus)} 셔틀 대기`, 2);
    } else if (gap > RULES.offDirect) {
      // 반반: 대기실 들러 찍고 가거나, 바로 셔틀로
      seg(out, t, bus, site, "S_WAIT", `대기실 들렀다 ${hm(bus)} 셔틀 or 바로 셔틀 (반반)`, 1, { orType: "S_BUS" });
    } else seg(out, t, bus, site, "S_BUS", `바로 ${hm(bus)} 셔틀로 (빠듯${gap <= RULES.busTight ? " · 말해서 잡기" : ""})`, 2);
    // 빠듯하면 놓쳤을 때 다음 셔틀도 후보로
    const alt = gap <= RULES.busTight ? firstBusAfter(site, "st", day, bus + 1) : null;
    seg(out, bus, bus + BUS_RIDE, site, "BUS", `${hm(bus)} 셔틀 → 기지${alt != null ? ` · 놓치면 ${hm(alt)}` : ""}${car === "maybe" ? " (자기차일 수도)" : ""}`, 2, alt != null ? { alt } : undefined);
    const a = bus + BUS_RIDE;
    seg(out, a, Math.max(end, a + 5), site, "B_WAIT", endText, 2);
    return Math.max(end, a + 5);
  }
  seg(out, t, end, null, "TURN", `${loc}`, 1, { where: loc });
  return end;
}

/**
 * person: { name, depot("안심"|"월배"), row(교번 row), inOut(computeInOut 결과) }
 * prevRow/prevInOut: 전날 (야간 "~" 날 아침 계산용 — 지금은 안 씀)
 */
export function buildTimeline({ depot, row, inOut, date, holidaySet, nextDayType }) {
  const out = [];
  if (!row || !SITES.includes(depot)) return { segs: out, kind: "none" };
  const prefix = PREFIX[depot];
  const day = dayTypeOf(date, holidaySet);
  const dia = row.dia;
  const inT = toMin(inOut?.in);
  let outT = toMin(inOut?.out);

  // 대기 (대1~)
  if (typeof dia === "string" && /^대\d+$/.test(dia.replace(/\s/g, ""))) {
    if (inT == null) return { segs: out, kind: "none" };
    if (outT != null && outT < inT) outT += 1440;
    // 대기 근무는 어디로 불려 갈지 몰라 위치를 알 수 없음 → 어느 방에도 넣지 않음
    seg(out, inT, outT ?? inT + 540, depot, "STANDBY", `${dia} 대기 근무 · 위치 모름 (안 팔리면 기지 지부실)`, 0, { sid: `${depot}${dia}` });
    return { segs: tidy(out), kind: "standby", key: dia };
  }
  // 비번 "25~" → 아침 부분
  if (typeof dia === "string" && /^\d+~$/.test(dia.replace(/\s/g, ""))) {
    const n = parseInt(dia, 10);
    const key = `${prefix}${String(n).padStart(2, "0")}`;
    const { morning } = splitNight(legsOf(key, day));
    if (!morning.length) return { segs: out, kind: "off" };
    const f = morning[0];
    const fSite = siteOfStation(f.from);
    // 주박 → 기상(첫 열차 60분 전)
    const wake = f.dep - RULES.wakeBefore;
    if (isBase(f.from)) {
      seg(out, 0, wake, fSite, "B_SLEEP", "비번기지출고 전 · 기지 휴게 (잠)", 1, { sid: `${key}m` });
      chain(out, day, morning, depot, f.from, wake, { start: "기상 · 기지" });
    } else if (fSite && !stationSleep(f.from)) {
      // 비번인데 역에서 승계로 시작: 기지에서 자고 출근처럼 셔틀로 역에 나감 (첫 셔틀 전이면 걸어서/차량)
      // 역 승계면 45분 전 기상 → 30분 전 입력 → 셔틀
      const w2 = f.dep - 45;
      seg(out, 0, w2, fSite, "B_SLEEP", "비번기지출고 전 · 기지 휴게 (잠)", 1, { sid: `${key}m` });
      chain(out, day, morning, depot, BASE_OF[fSite], w2, { start: "기상 · 기지" });
    } else {
      seg(out, 0, f.dep - 15, null, "SLEEP", `${f.from} 주박`, 1, { where: f.from });
      chain(out, day, morning, depot, f.from, f.dep - 15, { start: `${f.from} 승강장` });
    }
    const last = morning[morning.length - 1];
    finishDay(out, day, last.to, last.arr, last.arr + 40, depot, undefined, carModeOf(key));
    return { segs: tidy(out), kind: "nightEnd", key };
  }
  if (typeof dia !== "number") return { segs: out, kind: "off" };

  const key = `${prefix}${String(dia).padStart(2, "0")}`;
  const all = legsOf(key, day);
  if (!all.length) {
    // 토·공휴일 S다이아 등 행로가 없는 날: 대기처럼 위치 모름
    if (/^S\d/i.test(String(inOut?.in || ""))) {
      seg(out, 540, 1080, depot, "STANDBY", `${inOut.in} · 위치 모름`, 0, { sid: `${depot}${dia}S` });
      return { segs: out, kind: "standby", key };
    }
    return { segs: out, kind: "none", key };
  }
  const night = isNightDia(depot, dia);
  const legs = night ? splitNight(all).evening : all;
  if (!legs.length) return { segs: out, kind: "none", key };
  const f = legs[0];
  const start = inT ?? (isBase(f.from) ? f.dep - 70 : f.dep - 40);
  const home = depot;
  // 출근 30분 전부터 기지
  const preStart = Math.min(start - RULES.preWork, f.dep - 75);
  const homeBase = BASE_OF[siteOfStation(f.from) || home];
  seg(out, preStart, start, siteOfStation(homeBase), "B_WAIT", `출근 전 · ${WALK_SITES.has(siteOfStation(homeBase)) ? "사업소" : "기지"} (사람마다 10~30분 전에 옴)`, 1);
  let car = carModeOf(key);
  {
    // 퇴근 때 셔틀이 끊기는 주간 다이아는 대부분 출근 때부터 자기차로 역에 나감
    const lastL = legs[legs.length - 1];
    if (!night && !car && lastL && !isBase(lastL.to) && siteOfStation(lastL.to) && !WALK_SITES.has(siteOfStation(lastL.to))) {
      const b = firstBusAfter(siteOfStation(lastL.to), "st", day, lastL.arr + RULES.busMin);
      if (b == null || b - lastL.arr > 45) car = "sure";
    }
  }
  const r = chain(out, day, legs, home, homeBase, start, { start: WALK_SITES.has(siteOfStation(homeBase)) ? "출근 · 사업소" : "출근 · 기지", preferBus: start, car });
  if (night) {
    // 저녁 끝 → 주박지 (다음날 아침 첫 열차 출발지)
    const nd = nextDayType || day;
    const { morning } = splitNight(legsOf(key, nd));
    const where = morning[0]?.from || r.loc;
    const wSite = stationSleep(where) ? null : siteOfStation(where);
    if (wSite) {
      if (!isBase(r.loc) && siteOfStation(r.loc)) {
        // 내린 뒤 셔틀은 퇴근과 같은 규칙 (여유 있으면 대기실 입력 → 첫 셔틀)
        let t0 = r.t;
        // 대곡에서 끝나고 월배기지에서 잘 때: 가는 길에 식사
        if (siteOfStation(r.loc) === "월배" && r.loc !== "월배기지") {
          seg(out, t0, t0 + 10, "월배", "S_WAIT", "대기실 · 입력", 2);
          seg(out, t0 + 10, t0 + 45, "월배", "MEAL", "식사 (기지 가는 길)", 1);
          t0 += 45;
        }
        const a =
          t0 > r.t
            ? (() => {
                const b = goToBase(out, siteOfStation(r.loc), day, t0, t0 + 15);
                seg(out, b, b + 5, siteOfStation(r.loc), "B_WAIT", "기지", 2);
                return b + 5;
              })()
            : finishDay(out, day, r.loc, t0, t0 + 15, siteOfStation(r.loc), "기지", car, true);
        seg(out, a, 1440 + 60, wSite, "B_SLEEP", "야간기지입고 · 다음날 출고까지 휴게 (잠)", 1, { sid: `${key}e` });
      } else seg(out, r.t, 1440 + 60, wSite, "B_SLEEP", "야간기지입고 · 다음날 출고까지 휴게 (잠)", 1, { sid: `${key}e` });
    } else seg(out, r.t + 5, 1440 + 60, null, "SLEEP", `${where} 주박`, 1, { where });
    return { segs: tidy(out), kind: "night", key };
  }
  finishDay(out, day, r.loc, r.t, outT, home, undefined, car);
  return { segs: tidy(out), kind: "day", key };
}

// 겹침은 앞 구간을 자르고, 빈틈은 앞 구간(운전 아니면)을 늘려서 메움
function tidy(segs) {
  const a = segs.filter((x) => x.e - x.s > 0.01).sort((x, y) => x.s - y.s || x.e - y.e);
  const out = [];
  for (const x of a) {
    const p = out[out.length - 1];
    if (p) {
      if (p.e > x.s) {
        if (p.type === "DRIVE") x.s = p.e;
        else p.e = x.s;
        if (p.e - p.s <= 0.01) out.pop();
      } else if (p.e < x.s) {
        if (p.type !== "DRIVE") p.e = x.s;
        else x.s = p.e;
      }
    }
    if (x.e - x.s > 0.01) out.push(x);
  }
  return out;
}

export function segAt(segs, t) {
  for (const s of segs) if (t >= s.s && t < s.e) return s;
  return null;
}
export function nextSeg(segs, t) {
  for (const s of segs) if (s.s > t) return s;
  return null;
}
export function placeKey(sg) {
  if (!sg) return null;
  if (sg.type === "DRIVE") return "DRIVE";
  if (sg.type === "TURN" || sg.type === "SLEEP") return `X|${sg.where || ""}|${sg.type}`;
  if (sg.type === "STANDBY") return `STANDBY|${sg.sid}`; // 누구와도 같은 곳으로 안 묶임
  if (sg.type === "B_SLEEP") return `SLEEP|${sg.sid || Math.round(sg.s)}`; // 자는 시간은 "같이" 로 안 묶음 (입고·출고 시각으로 따로)
  return `${sg.site}|${sg.type}`;
}
export function placeLabel(sg) {
  if (!sg) return "";
  if (sg.type === "DRIVE") return "운전 중";
  if (sg.type === "TURN" && sg.cont) return `${sg.where} 정차`;
  if (sg.type === "TURN") {
    if (/승강장/.test(sg.text || "")) return `${sg.where} 승강장`;
    const sec = Math.round((sg.e - sg.s) * 60);
    return `${sg.where} 회차 ${Math.floor(sec / 60)}분${sec % 60 ? ` ${sec % 60}초` : ""}`;
  }
  if (sg.type === "SLEEP") return `${sg.where} 주박`;
  if (sg.type === "STANDBY") return "대기 근무 · 위치 모름";
  if (sg.type === "B_SLEEP") return sg.site === "경산" ? `${BASE_OF.경산} 휴게 (${sg.s < 1 ? "비번" : "야간"})` : `${sg.site} ${sg.s < 1 ? "비번기지출고" : "야간기지입고"}`;
  return PLACE_TEXT(sg.site, sg.type);
}

// 운용실 갑·을·병 — 21일 주기 (주간 1주씩 을→갑→병, 야간은 나머지 두 반 하루씩 번갈아)
const OPS_ANCHOR = new Date(2026, 11, 7); // 월요일, 주간 을반 주 시작
export function opsTeams(date) {
  const d0 = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((d0 - OPS_ANCHOR) / 86400000);
  const w = Math.floor(days / 7),
    k = ((days % 7) + 7) % 7;
  const order = ["을", "갑", "병"];
  const dayT = order[((w % 3) + 3) % 3];
  const prev = order[(((w - 1) % 3) + 3) % 3],
    next = order[(((w + 1) % 3) + 3) % 3];
  return { day: dayT, night: k % 2 === 0 ? prev : next };
}
// 안심 지도실: 평일 08:20~18:00
export function guideOpen(date, holidaySet, t) {
  return dayTypeOf(date, holidaySet) === "평일" && t >= 500 && t < 1095; // 08:20 ~ 18:15
}

// 운전 중 열차의 노선 위 위치 (역 번호, 소수) · 방향(1=하선 설화명곡→하양, -1=상선)
export function trainPos(leg, t) {
  const PR = profOf(leg);
  const st = PR.st;
  let a = st.indexOf(leg.from),
    b = st.indexOf(leg.to);
  if (leg.from === "문양기지") a = 0;
  if (leg.to === "문양기지") b = 0;
  if (leg.from === "안심기지") a = 31;
  if (leg.to === "안심기지") b = 31;
  if (leg.from === "월배기지") a = 3;
  if (leg.to === "월배기지") b = 3;
  if (a < 0 || b < 0) return null;
  if (a === b) {
    if (leg.from === "안심" && leg.to === "안심") {
      // 안심 → 하양 → 안심 왕복
      const half = (leg.arr - leg.dep) / 2;
      const f = Math.min(1, Math.max(0, (t - leg.dep) / half));
      return t - leg.dep < half ? { pos: 31 + 3 * f, dir: 1 } : { pos: 34 - 3 * Math.min(1, (t - leg.dep - half) / half), dir: -1 };
    }
    return { pos: a, dir: 1, base: true };
  }
  const down = b > a;
  const P = down ? PR.down : PR.up;
  const x = P[a] + ((t - leg.dep) / (leg.arr - leg.dep || 1)) * (P[b] - P[a]);
  const step = down ? 1 : -1;
  for (let i = a; i !== b; i += step) {
    const p0 = P[i] + (i === a ? 0 : PR.dwell),
      p1 = P[i + step];
    if (x <= p0) return { pos: i, dir: step };
    if (x < p1) return { pos: i + step * ((x - p0) / (p1 - p0 || 1)), dir: step };
  }
  return { pos: b, dir: step };
}
export const STATIONS = TT.st;

// 경계 근처는 "추정"으로: 예) 대기실→승강장은 5~3분 전 사이 어딘가
const FUZZ_TO = { S_PLAT: 1.5, B_YARD: 5, MEAL: 5, B_BUS: 1, S_BUS: 1, CAR: 5, WALK: 3 }; // 셔틀 승강장은 3~5분 전
const FUZZ_FROM = { MEAL: 15 }; // 식사는 길어질 수 있음
const fuzzOf = (a, b) => {
  if (!a || !b || a.type === "DRIVE" || b.type === "DRIVE") return 0;
  if (a.e !== b.s && Math.abs(a.e - b.s) > 0.01) return 0;
  return Math.max(FUZZ_TO[b.type] || 0, FUZZ_FROM[a.type] || 0);
};
const SHORT = { B_WAIT: "기지", B_YARD: "출고선", B_BUS: "셔틀 승강장", BUS: "셔틀", WALK: "걸어서 이동", CAR: "자기차", S_BUS: "셔틀 승강장", S_WAIT: "대기실", S_PLAT: "승강장", MEAL: "식사", B_SLEEP: "기지 주박", TURN: "승강장", SLEEP: "주박" };
export const shortName = (sg) => (sg ? SHORT[sg.type] || placeLabel(sg) : "");
// { cur, alt, fuzzy } — alt 는 경계 너머 다른 곳
export function stateAt(segs, t) {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (t >= s.s && t < s.e) {
      if (s.orType) return { cur: s, alt: { ...s, type: s.orType }, fuzzy: "or" };
      const prev = segs[i - 1],
        next = segs[i + 1];
      const wp = fuzzOf(prev, s);
      if (wp && t - s.s < wp) return { cur: s, alt: prev, fuzzy: "from" };
      const wn = fuzzOf(s, next);
      if (wn && s.e - t < wn) return { cur: s, alt: next, fuzzy: "to" };
      return { cur: s, alt: null, fuzzy: null };
    }
  }
  return { cur: null, alt: null, fuzzy: null };
}

// 이 열차가 그 역을 지나는(출발) 시각 — 구간 안에 없으면 null
export function passTime(leg, stName) {
  const PR = profOf(leg);
  const st = PR.st;
  const a = st.indexOf(leg.from),
    b = st.indexOf(leg.to),
    k = st.indexOf(stName);
  if (a < 0 || b < 0 || k < 0 || a === b) return null;
  const down = b > a;
  if (down ? k < a || k > b : k > a || k < b) return null;
  const P = down ? PR.down : PR.up;
  const span = P[b] - P[a] || 1;
  const x = P[k] + (k === a || k === b ? 0 : PR.dwell);
  return leg.dep + ((x - P[a]) / span) * (leg.arr - leg.dep);
}
export const dirOf = (leg) => {
  const st = profOf(leg).st;
  const a = st.indexOf(leg.from),
    b = st.indexOf(leg.to);
  if (a < 0 || b < 0 || a === b) return 0;
  return b > a ? 1 : -1;
};

// 사용자가 바꾼 추정 기준 불러오기 (지도 탭 · 홈 "다음 할 일" 공통)
try {
  const saved = JSON.parse(localStorage.getItem("crewRules_v1") || "null");
  if (saved && typeof saved === "object") setRules(saved);
} catch {}
