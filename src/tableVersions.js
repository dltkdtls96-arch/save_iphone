// 교번표 개편 — 날짜마다 어느 교번표를 쓸지
//
//  commonMap[key] = 지금 교번표 (그대로)
//    .next = { start: "YYYY-MM-DD", label, base, common }   ← 예약한 새 교번표 (start 날부터)
//    .prev = { until: "YYYY-MM-DD", label, common }         ← 지난 교번표 (until 날까지)
//    .since / .label                                        ← 지금 교번표가 언제부터인지
//
//  start 날이 되면 App 이 next 를 지금 교번표로 올리고, 지금 것은 prev 로 내림.
//  그 전에도 start 이후 날짜를 보면 새 교번표로 계산 (미리 확인 가능).
import { buildTemplates } from "./overrideEngine";

export const ymdOf = (d) => {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
export const parseYmd = (s) => {
  const m = String(s || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const dayDiff = (a, b) => Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000);
const mod = (n, m) => ((n % m) + m) % m;
const norm = (x) => String(x || "").replace(/\s+/g, "").toLowerCase();

export function versionOf(common, date) {
  if (!common || !date) return "cur";
  const d = ymdOf(date);
  if (common.next?.start && common.next.common && d >= common.next.start) return "next";
  if (common.prev?.until && common.prev.common && d <= common.prev.until) return "prev";
  return "cur";
}
export function commonAt(common, date) {
  const v = versionOf(common, date);
  if (v === "next") return common.next.common;
  if (v === "prev") return common.prev.common;
  return common;
}

// 기준 맞추기 적용: { mode: "person", date, name, code } | { mode: "date", date }
export function withBase(common, base) {
  if (!common || !base?.date) return common;
  if (base.mode === "date") return { ...common, baseDate: base.date, baseName: common.names?.[0] || "", baseCode: common.gyobun?.[0] || "" };
  return { ...common, baseDate: base.date, baseName: base.name || common.baseName, baseCode: base.code || common.baseCode };
}

// 이름이 같으면 전화번호 그대로 가져오기
export function carryPhones(nextCommon, oldCommon) {
  if (!nextCommon?.names || !oldCommon?.names) return nextCommon;
  const byName = new Map();
  (oldCommon.names || []).forEach((n, i) => {
    const p = oldCommon.phones?.[i];
    if (n && p) byName.set(norm(n), p);
  });
  const phones = nextCommon.names.map((n, i) => nextCommon.phones?.[i] || byName.get(norm(n)) || "");
  return { ...nextCommon, phones };
}

export function seatShiftOf(common) {
  if (!common?.names?.length || !common?.gyobun?.length) return 0;
  const bn = common.baseName ? common.names.findIndex((n) => norm(n) === norm(common.baseName)) : -1;
  const bc = common.baseCode ? common.gyobun.findIndex((c) => norm(c) === norm(common.baseCode)) : -1;
  return bn >= 0 && bc >= 0 ? bc - bn : 0;
}

const splitWT = (wt) => {
  const s = String(wt || "").replace(/\s/g, "");
  if (!s || s === "----") return { in: "", out: "" };
  const [start = "", end = ""] = s.split("-");
  if (/^s[1-6]$/i.test(start)) return { in: start, out: start };
  return { in: start, out: end };
};

// common(ZIP 교번표) → 사람 줄 · 이름 찾기 · 템플릿
export function buildPack(common) {
  if (!common?.names?.length || !common?.gyobun?.length) return null;
  const wtFor = (code) => {
    const k = String(code || "").trim().toLowerCase();
    return {
      weekday: splitWT(common.worktime?.nor?.[k] || "----"),
      saturday: splitWT(common.worktime?.sat?.[k] || "----"),
      holiday: splitWT(common.worktime?.hol?.[k] || "----"),
    };
  };
  const len = common.names.length;
  const rows = common.names.map((name, i) => {
    const code = common.gyobun[i] || "";
    const wt = wtFor(code);
    const wtNext = wtFor(common.gyobun[(i + 1) % len] || "");
    return {
      seq: String(i + 1),
      name,
      dia: /^\d+d$/i.test(code) ? Number(code.replace(/d$/i, "")) : code,
      phone: common.phones?.[i] || "",
      weekday: wt.weekday,
      saturday: wt.saturday,
      holiday: wt.holiday,
      weekdayNext: wtNext.weekday,
      saturdayNext: wtNext.saturday,
      holidayNext: wtNext.holiday,
    };
  });
  const nameMap = new Map();
  rows.forEach((r, i) => r.name && nameMap.set(r.name, i));
  return {
    rows,
    nameMap,
    names: rows.map((r) => r.name).filter(Boolean),
    templates: buildTemplates(rows),
    baseDate: common.baseDate || null,
    shift: seatShiftOf(common),
  };
}

export function rowFromPack(pack, name, date, anchorFallback) {
  if (!pack || !pack.nameMap.has(name) || !pack.rows.length) return undefined;
  const anchor = parseYmd(pack.baseDate) || anchorFallback || new Date();
  const idx = mod(pack.nameMap.get(name) + (pack.shift || 0) + dayDiff(date, anchor), pack.rows.length);
  return pack.rows[idx];
}

// 파일 기준으로 그 날 그 사람이 받는 교번 코드 (예: "9d") — 기준 추천용
export function codeAt(common, name, date) {
  if (!common?.names?.length || !common?.gyobun?.length || !name) return "";
  const i = common.names.findIndex((n) => norm(n) === norm(name));
  const anchor = parseYmd(common.baseDate);
  if (i < 0 || !anchor) return "";
  const d = date instanceof Date ? date : parseYmd(date);
  if (!d) return "";
  return common.gyobun[mod(i + seatShiftOf(common) + dayDiff(d, anchor), common.names.length)] || "";
}
// 기준 추천: 내 이름이 새 교번표에 있으면 "바뀌는 날에 나 = ○D", 없으면 파일 기준 그대로
export function suggestBase(common, myName, start) {
  const code = codeAt(common, myName, start);
  if (code) return { mode: "person", date: start, name: common.names.find((n) => norm(n) === norm(myName)), code, mine: true };
  return { mode: "person", date: common.baseDate, name: common.baseName, code: common.baseCode, mine: false };
}
