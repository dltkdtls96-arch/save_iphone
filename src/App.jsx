// /project/workspace/src/App.jsx
import React, { useEffect, useMemo, useState, useLayoutEffect } from "react";
import { flushSync } from "react-dom";
import { AlarmCheckIcon, Route as RouteIcon } from "lucide-react";
import WakeIcsPanel from "./components/WakeIcsPanel";
import WakeMidPanel from "./components/WakeMidPanel";
import "./App.css";
import {
  loadZipToCommonMap,
  loadCommonDataFromDB,
  saveCommonDataToDB,
  saveZipBlobToDB,
  tsvRowsToCommon,
  loadPathsIntoCommon,
  restoreZipHandleFromDB,
  DEPOT_TO_ZIP_KEY,
  rebaseDepotToToday,
  resetAllStorage,
  repairCommonMapFromZipBlob,
  normalizeCommonWorktime,
  fetchKoreanHolidaysDetailed,
  copyZipSlot,
  clearImageCache,
} from "./dataEngine";
import { versionOf, commonAt, buildPack, rowFromPack, withBase, carryPhones, ymdOf, suggestBase } from "./tableVersions";
import { upcomingBundled, bundledUrl, getUsedKind, setUsedKind } from "./tableManifest";
import SetupWizard from "./components/SetupWizard";
import { buildTemplates, applyOverride } from "./overrideEngine";
import {
  KR_HOLIDAYS,
  HOLIDAY_DEFAULTS_VERSION,
  saveHolidayNames,
  HOLIDAY_ADDED_BY_VERSION,
  mergeHolidayText,
} from "./holidays";
import PersonEditSheet from "./components/PersonEditSheet";
import DutySheet from "./components/DutySheet";
import { PersonActionSheet, SwapSheet } from "./components/PersonActionSheet";
import { TablesPage, NewTableSheet } from "./components/TablesPage";
import RosterBoard from "./components/RosterBoard";
import BottomSheet from "./components/ui/BottomSheet";
import NameGroups from "./components/ui/NameGroups";
import VPager from "./components/ui/VPager";
import DayCarousel from "./components/ui/DayCarousel";
import { springTo, currentTranslate, stopAnim, isAnimating, simState, project, springOf, velocityOf } from "./components/ui/spring";
import FitBox from "./components/ui/FitBox";
import { useRouteLive } from "./components/RouteLive";
import CrewLive from "./components/CrewLive";
import ShuttleSheet from "./components/ShuttleSheet";
import { Bus as BusIcon, CornerUpLeft } from "lucide-react";
import NextUp, { useNextUp, useCrewToday } from "./components/NextUp";
import DateBar, { krDate, DateText, setKrHolidays } from "./components/ui/DateBar";
import { toast, toastError } from "./components/ui/toast";
import { ro } from "./components/ui/josa";
import { useUiPrefs } from "./uiPrefs";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  Search,
  Pencil,
  Check,
  Phone,
} from "lucide-react";

// 저장 실패는 조용히 넘기지 않고 알려줌
function onSaveFail(e) {
  console.warn("[SAVE FAIL]", e);
  toastError("저장에 실패했어요 · 앱을 다시 열면 방금 바꾼 내용이 사라질 수 있어요");
}
import { RouteImageView, tsvDiaToRouteCode } from "./components/routeImage";

const SettingsView = React.lazy(() => import("./SettingsView"));

function usePortraitOnly() {
  const getPortrait = () =>
    typeof window !== "undefined"
      ? window.matchMedia?.("(orientation: portrait)")?.matches ??
        window.innerHeight >= window.innerWidth
      : true;
  const [isPortrait, setIsPortrait] = useState(getPortrait);
  useEffect(() => {
    const mm = window.matchMedia?.("(orientation: portrait)");
    const onChange = () => setIsPortrait(getPortrait());
    window.addEventListener("resize", onChange, { passive: true });
    window.addEventListener("orientationchange", onChange, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener("resize", onChange, { passive: true });
    if (mm?.addEventListener) mm.addEventListener("change", onChange);
    return () => {
      window.removeEventListener("resize", onChange);
      window.removeEventListener("orientationchange", onChange);
      vv?.removeEventListener("resize", onChange);
      if (mm?.removeEventListener) mm.removeEventListener("change", onChange);
    };
  }, []);
  useEffect(() => {
    if (!isPortrait) {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    }
  }, [isPortrait]);
  return isPortrait;
}

function LandscapeOverlay() {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[999999] flex items-center justify-center bg-black text-white"
      style={{ touchAction: "none" }}
    >
      <div className="px-6 py-5 text-center">
        <div className="text-2xl font-semibold mb-2">세로 모드만 지원해요</div>
        <div className="text-sm text-gray-300">기기를 세로로 돌려주세요.</div>
      </div>
    </div>
  );
}

import { createPortal } from "react-dom";
import {
  Calendar as CalendarIcon,
  Settings,
  List,
  User,
  Users,
  Upload,
  MapPin,
} from "lucide-react";
import PasswordGate from "./lock/PasswordGate";

const STORAGE_KEY = "workCalendarSettingsV3";

const DEPOTS = ["안심", "월배", "경산", "문양", "교대", "교대(외)"];

const defaultAnchorByDepot = {
  문양: "2025-10-01",
  월배: "2025-11-01",
  안심: "2025-10-01",
  경산: "2025-10-01",
  교대: "2025-09-29",
  "교대(외)": "2025-05-01",
};

const defaultBusMap = {
  안심: `${import.meta.env.BASE_URL}bus/timetable.png`,
  월배: `${import.meta.env.BASE_URL}bus/wolbus.png`,
  경산: `${import.meta.env.BASE_URL}bus/line2.png`,
  문양: `${import.meta.env.BASE_URL}bus/line2.png`,
  교대: `${import.meta.env.BASE_URL}bus/line2.png`,
  "교대(외)": `${import.meta.env.BASE_URL}bus/line2.png`,
};

const toDiaNum = (dia) => {
  const n = Number(dia);
  return Number.isFinite(n) ? n : NaN;
};
const getYesterday = (date) => {
  const t = new Date(date);
  t.setDate(t.getDate() - 1);
  return t;
};

function prevNightTag(yDiaNum, yPrevLabel, threshold) {
  if (Number.isFinite(yDiaNum) && yDiaNum >= threshold) return `${yDiaNum}~`;
  if (typeof yPrevLabel === "string") {
    const clean = yPrevLabel.replace(/\s/g, "").trim();
    const num = Number(clean.replace(/[^0-9]/g, ""));
    const prefix = clean.replace(/[0-9]/g, "");
    if (prefix === "대" && Number.isFinite(num)) return `대${num}~`;
  }
  return "비번";
}

function buildGyodaeTable() {
  const header =
    "순번\t이름\tdia\t평일출근\t평일퇴근\t토요일출근\t토요일퇴근\t휴일출근\t휴일퇴근";
  const DAY_IN = "09:00",
    DAY_OUT = "18:00",
    NIGHT_IN = "18:00",
    NIGHT_OUT = "09:00";
  const rows = [];
  for (let i = 1; i <= 21; i++) {
    const isDay = i <= 7;
    const isNight = !isDay && (i - 8) % 2 === 0;
    const dia = isDay ? "주" : isNight ? "야" : "휴";
    let name = "";
    if (i === 1) name = "갑반";
    if (i === 8) name = "을반";
    if (i === 15) name = "병반";
    let wdIn = "",
      wdOut = "",
      saIn = "",
      saOut = "",
      hoIn = "",
      hoOut = "";
    if (dia === "주") {
      wdIn = saIn = hoIn = DAY_IN;
      wdOut = saOut = hoOut = DAY_OUT;
    } else if (dia === "야") {
      wdIn = saIn = hoIn = NIGHT_IN;
      wdOut = saOut = hoOut = NIGHT_OUT;
    }
    rows.push([i, name, dia, wdIn, wdOut, saIn, saOut, hoIn, hoOut].join("\t"));
  }
  return [header, ...rows].join("\n");
}

function buildGyodaeExtTable() {
  const header =
    "순번\t이름\tdia\t평일출근\t평일퇴근\t토요일출근\t토요일퇴근\t휴일출근\t휴일퇴근";
  const D_IN = "07:30",
    D_OUT = "19:00",
    N_IN = "18:30",
    N_OUT = "08:00";
  const rows = [
    [1, "A조", "주", D_IN, D_OUT, D_IN, D_OUT, D_IN, D_OUT],
    [2, "", "주", D_IN, D_OUT, D_IN, D_OUT, D_IN, D_OUT],
    [3, "B조", "야", N_IN, N_OUT, N_IN, N_OUT, N_IN, N_OUT],
    [4, "", "야", N_IN, N_OUT, N_IN, N_OUT, N_IN, N_OUT],
    [5, "C조", "비", "", "", "", "", "", ""],
    [6, "", "휴", "", "", "", "", "", ""],
  ];
  return [header, ...rows.map((r) => r.join("\t"))].join("\n");
}

// 기본 TSV 데이터 (기존과 동일하게 유지)
const defaultTableTSV = ``;

const SHUTTLE_HM = {};

function toHMorNull(v) {
  const s = String(v ?? "").trim();
  const m = s.match(/^(\d{1,2}):([0-5]\d)$/);
  if (!m) return null;
  const hh = +m[1],
    mm = +m[2];
  if (hh < 0 || hh > 23) return null;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
function normalizeHM(v) {
  const s = String(v ?? "").trim();
  const hm = toHMorNull(s);
  if (hm) return hm;
  const mapped = SHUTTLE_HM[s.toLowerCase()];
  return mapped ? toHMorNull(mapped) : null;
}
function fmt(d) {
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}
function fmtWithWeekday(date) {
  const tz = date.getTimezoneOffset() * 60000;
  const local = new Date(date.getTime() - tz);
  const iso = local.toISOString().slice(0, 10);
  const weekday = weekdaysKR[(local.getDay() + 6) % 7];
  return `${iso} (${weekday})`;
}
function stripTime(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
// "YYYY-MM-DD" → 로컬 자정 Date (형식이 틀리면 null)
//  · <input type="date"> 를 비우면 "" 가 들어오는데, new Date("") 는
//    Invalid Date 라서 fmt() 에서 RangeError → 앱 전체가 하얗게 죽었음.
function parseYMD(v) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(v ?? "").trim());
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isNaN(d.getTime()) ? null : d;
}
const TSV_HEADER =
  "순번\t이름\tdia\t평일출근\t평일퇴근\t토요일출근\t토요일퇴근\t휴일출근\t휴일퇴근";
// 오늘로 재배치된 ZIP commonMap → TSV 사본 (IndexedDB 유실 시 폴백용)
function commonToTsv(c) {
  if (!c?.names?.length || !c?.gyobun?.length) return "";
  const rows = c.names.map((name, i) => {
    const code = c.gyobun[i] || "";
    const k = code.toLowerCase();
    const sp = (wt) => String(wt || "----").replace(/\s+/g, "").split("-");
    const [a1, a2] = sp(c.worktime?.nor?.[k]);
    const [b1, b2] = sp(c.worktime?.sat?.[k]);
    const [h1, h2] = sp(c.worktime?.hol?.[k]);
    return [i + 1, name, code.replace(/d$/i, ""), a1 || "", a2 || "", b1 || "", b2 || "", h1 || "", h2 || ""].join("\t");
  });
  return [TSV_HEADER, ...rows].join("\n");
}

// 기준일에 baseName 이 baseCode 교번을 받도록 하는 자리 보정값
function calcSeatShift(common) {
  if (!common?.names?.length || !common?.gyobun?.length) return 0;
  const norm = (x) => String(x || "").replace(/\s+/g, "").toLowerCase();
  const bn = common.baseName
    ? common.names.findIndex((n) => norm(n) === norm(common.baseName))
    : -1;
  const bc = common.baseCode
    ? common.gyobun.findIndex((c) => norm(c) === norm(common.baseCode))
    : -1;
  return bn >= 0 && bc >= 0 ? bc - bn : 0;
}
function diffDays(a, b) {
  return Math.floor((stripTime(a) - stripTime(b)) / 86400000);
}
function mod(n, m) {
  return ((n % m) + m) % m;
}
function addMonthsSafe(date, months) {
  const d = new Date(date);
  const cm = d.getMonth() + months;
  d.setMonth(cm);
  if (d.getMonth() !== ((cm % 12) + 12) % 12) d.setDate(0);
  return d;
}
function addDaysSafe(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return stripTime(d);
}
function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function monthGridSunday(date) {
  const y = date.getFullYear(),
    m = date.getMonth();
  const first = new Date(y, m, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push(stripTime(d));
  }
  return cells;
}

const weekdaysKR = ["월", "화", "수", "목", "금", "토", "일"];
function startOfWeekMonday(d) {
  const day = (d.getDay() + 6) % 7;
  const x = new Date(d);
  x.setDate(d.getDate() - day);
  return x;
}
function monthGridMonday(selectedDate) {
  const start = startOfMonth(selectedDate);
  const firstMon = startOfWeekMonday(start);
  const days = [];
  let cur = new Date(firstMon);
  for (let i = 0; i < 42; i++) {
    days.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

const DEFAULT_HOLIDAYS_25_26 = KR_HOLIDAYS.join("\n");

const dispCodeOf = (c) => (/^\d+d$/i.test(String(c || "")) ? String(c).replace(/d$/i, "D") : String(c || ""));
function getDayType(date, holidaySet) {
  const dow = date.getDay();
  if (holidaySet.has(fmt(date))) return "휴";
  if (dow === 0) return "휴";
  if (dow === 6) return "토";
  return "평";
}

function parsePeopleTable(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const delim = lines[0].includes("\t") ? "\t" : ",";
  const header = lines[0].split(delim).map((s) => s.trim());
  const idx = (k) =>
    header.findIndex((h) => h.replace(/\s/g, "") === k.replace(/\s/g, ""));
  const iSeq = idx("순번"),
    iName = idx("이름"),
    iDia = idx("dia");
  const iWdIn = idx("평일출근"),
    iWdOut = idx("평일퇴근");
  const iSaIn = idx("토요일출근"),
    iSaOut = idx("토요일퇴근");
  const iHoIn = idx("휴일출근"),
    iHoOut = idx("휴일퇴근");
  const iPhone =
    idx("전화번호") >= 0
      ? idx("전화번호")
      : idx("전화") >= 0
      ? idx("전화")
      : idx("휴대폰") >= 0
      ? idx("휴대폰")
      : idx("phone");
  const rows = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = lines[r].split(delim);
    const diaRaw = (cols[iDia] || "").trim();
    const dia = /^\d+$/.test(diaRaw) ? Number(diaRaw) : diaRaw;
    rows.push({
      seq: (cols[iSeq] || "").trim(),
      name: (cols[iName] || "").trim(),
      dia,
      phone: iPhone >= 0 ? (cols[iPhone] || "").trim() : "",
      weekday: {
        in: (cols[iWdIn] || "").trim(),
        out: (cols[iWdOut] || "").trim(),
      },
      saturday: {
        in: (cols[iSaIn] || "").trim(),
        out: (cols[iSaOut] || "").trim(),
      },
      holiday: {
        in: (cols[iHoIn] || "").trim(),
        out: (cols[iHoOut] || "").trim(),
      },
    });
  }
  return rows;
}

function buildNameIndexMap(rows) {
  const m = new Map();
  rows.forEach((r, i) => {
    if (r.name) m.set(r.name, i);
  });
  return m;
}

// ─────────────────────────────────────────────
//  야간 판정 — worktime 기반 (threshold 폐기)
//
//  원칙:
//   • row.weekday/saturday/holiday 의 out 이 비어있으면 → 야간 출근
//   • row.*.in 이 비어있으면 → 야간에서 이어진 비번 자리 ("N~")
//   • 야간일 때 실제 퇴근 시간은 row.weekdayNext/saturdayNext/holidayNext
//     (= 다음 자리 교번의 worktime.out)
//
//  교대/교대(외) (TSV 기반) 는 dia 가 "주"/"야"/"비"/"휴" 라벨이라
//  아래 라벨 분기에서 먼저 처리됨 — worktime 자동 판정 대상 아님.
// ─────────────────────────────────────────────
function dutyOptionsOf(peopleRows) {
  const set = new Set(["비번", "휴", "교육", "휴가"]);
  peopleRows.forEach((r) => {
    const d = r?.dia;
    if (typeof d === "number") set.add(`${d}D`);
    else if (typeof d === "string") {
      const clean = d.replace(/\s+/g, "");
      if (/^대\d+$/i.test(clean)) set.add(clean);
      if (/^대기\d+$/i.test(clean)) set.add(clean);
      else if (clean === "비") set.add("비번");
      else if (["주", "야", "휴", "비번"].includes(clean)) set.add(clean);
    }
  });
  const orderKey = (v) => {
    if (/^\d+D$/.test(v)) return parseInt(v);
    if (/^대\d+$/.test(v)) return 100 + parseInt(v.replace(/\D/g, ""));
    if (/^대기\d+$/i.test(v)) return 200 + parseInt(v.replace(/\D/g, ""));
    const fixed = { 비번: 1000, 휴: 1001, 주: 1002, 야: 1003 };
    return fixed[v] ?? 9999;
  };
  return Array.from(set).sort((a, b) => orderKey(a) - orderKey(b));
}

function getDaySrc(row, date, holidaySet) {
  const tType = getDayType(date, holidaySet);
  const src =
    tType === "평" ? row.weekday : tType === "토" ? row.saturday : row.holiday;
  const next =
    tType === "평"
      ? row.weekdayNext
      : tType === "토"
      ? row.saturdayNext
      : row.holidayNext;
  return { tType, src: src || { in: "", out: "" }, next: next || null };
}

function computeInOut(row, date, holidaySet /* , nightDiaThreshold (무시) */) {
  if (!row)
    return {
      in: "-",
      out: "-",
      note: "데이터 없음",
      combo: "-",
      isNight: false,
    };

  // ── 라벨 기반 (교대/교대(외) TSV) ──
  if (typeof row.dia === "string") {
    const label = row.dia;
    const clean = label.replace(/\s/g, "");
    if (clean.includes("비번") || clean === "비")
      return { in: "-", out: "-", note: "비번", combo: "-", isNight: false };
    if (clean.startsWith("휴"))
      return { in: "-", out: "-", note: "휴무", combo: "-", isNight: false };
    if (label === "교육" || label === "휴가")
      return { in: "-", out: "-", note: label, combo: "-", isNight: false };
    if (label === "주" || label === "야") {
      const { tType, src } = getDaySrc(row, date, holidaySet);
      const isNight = label === "야";
      return {
        in: src.in || "-",
        out: src.out || "-",
        note: `${tType}${isNight ? " (야간)" : ""}`,
        combo: tType,
        isNight,
      };
    }
    // "N~" 형태 라벨 — 비번 자리
    if (/~$/.test(clean))
      return { in: "-", out: "-", note: "비번", combo: "-", isNight: false };
    // "대N" — 아래 worktime 로직으로 떨어뜨려서 자동 판정
  }

  // ── worktime 기반 자동 야간 판정 (ZIP 기지 전부 + 대N 포함) ──
  const { tType, src, next } = getDaySrc(row, date, holidaySet);

  // out 비었고 in 차있음 → 야간 출근
  const outEmpty = !src.out;
  const inEmpty = !src.in;

  if (outEmpty && !inEmpty) {
    // 야간. 퇴근 시간은 다음 자리 worktime.out 에서 가져오되, 다음날 dayType 기준.
    const tomorrow = new Date(date);
    tomorrow.setDate(date.getDate() + 1);
    const tomorrowType = getDayType(tomorrow, holidaySet);
    const nextSrc =
      tomorrowType === "평"
        ? row.weekdayNext
        : tomorrowType === "토"
        ? row.saturdayNext
        : row.holidayNext;
    const nightOut = nextSrc?.out || next?.out || "";
    const noteLabel =
      typeof row.dia === "string" && row.dia.startsWith("대")
        ? "대근·야간"
        : "야간";
    return {
      in: src.in,
      out: nightOut || "-",
      note: `${noteLabel} (${tType}-${tomorrowType})`,
      combo: `${tType}-${tomorrowType}`,
      isNight: true,
    };
  }

  // in 비었음 → 비번 자리 (야간 다음날). 출퇴근 표시 없음.
  if (inEmpty && !outEmpty) {
    return { in: "-", out: "-", note: "비번", combo: "-", isNight: false };
  }

  // 둘 다 비었거나 둘 다 차있으면 일반 주간.
  const noteLabel =
    typeof row.dia === "string" && row.dia.startsWith("대") ? "대근" : "";
  return {
    in: src.in || "-",
    out: src.out || "-",
    note: noteLabel ? `${noteLabel}·${tType}` : tType,
    combo: tType,
    isNight: false,
  };
}

function readTextFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(String(e.target.result || ""));
    reader.onerror = reject;
    reader.readAsText(file, "utf-8");
  });
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function useDaySwipeHandlers() {
  // 손가락을 따라 움직이는 동안은 화면 요소만 직접 옮기고(React 다시 그리기 없음),
  // 손을 뗐을 때만 날짜를 바꿈 → 저사양 폰에서도 끊김 없이 부드럽게
  const ref = React.useRef(null);
  const stateRef = React.useRef({ x: 0, y: 0, lock: null });
  const lastRef = React.useRef({ x: 0, t: 0 });
  const TH = 40,
    VEL = 0.35,
    ACT = 14,
    DIR = 1.25,
    SNAP = 240;
  const setX = (x, anim) => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = anim ? `transform ${SNAP}ms ease-out` : "none";
    el.style.transform = x ? `translateX(${x}px)` : "";
  };
  // React 의 touchmove 는 passive 라 가로로 밀 때 세로 스크롤이 같이 일어나 제스처가 끊길 수 있음
  // → 진짜(non-passive) 리스너를 한 번 붙여 가로로 잡혔을 때만 스크롤을 막음
  const nativeRef = React.useRef(null);
  const ensureNative = () => {
    const el = ref.current;
    if (!el || nativeRef.current === el) return;
    nativeRef.current = el;
    el.addEventListener(
      "touchmove",
      (ev) => {
        if (stateRef.current.lock === "h" && ev.cancelable) ev.preventDefault();
      },
      { passive: false }
    );
  };
  const onStart = (e) => {
    ensureNative();
    if (e.target.closest("[data-no-gesture]")) return;
    if (e.touches.length > 1) {
      stateRef.current.lock = "x"; // 두 손가락(확대)은 날짜 넘기기 아님
      setX(0, false);
      return;
    }
    const t = e.touches[0];
    stateRef.current = { x: t.clientX, y: t.clientY, lock: null };
    lastRef.current = { x: t.clientX, t: performance.now() };
  };
  const onMove = (e) => {
    if (e.target.closest("[data-no-gesture]")) return;
    if (e.touches.length > 1 || stateRef.current.lock === "x") {
      if (stateRef.current.lock === "h") setX(0, true);
      stateRef.current.lock = "x";
      return;
    }
    const t = e.touches[0];
    const dx = t.clientX - stateRef.current.x,
      dy = t.clientY - stateRef.current.y;
    if (stateRef.current.lock === null) {
      if (Math.abs(dx) > Math.abs(dy) * DIR && Math.abs(dx) > ACT)
        stateRef.current.lock = "h";
      else if (Math.abs(dy) > Math.abs(dx) * DIR && Math.abs(dy) > ACT)
        stateRef.current.lock = "v";
    }
    if (stateRef.current.lock === "h") {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation?.();
      setX(dx, false);
      lastRef.current = { x: t.clientX, t: performance.now() };
    }
  };
  const onEnd = (onPrev, onNext) => (e) => {
    if (stateRef.current.lock !== "h") {
      stateRef.current = { x: 0, y: 0, lock: null };
      return;
    }
    const t = e.changedTouches[0];
    const now = performance.now(),
      dt = Math.max(1, now - lastRef.current.t);
    const vx = (t.clientX - lastRef.current.x) / dt;
    const dx = t.clientX - stateRef.current.x;
    const width = ref.current?.offsetWidth || window.innerWidth;
    const go = Math.abs(dx) > TH || Math.abs(vx) > VEL;
    stateRef.current = { x: 0, y: 0, lock: null };
    if (go && dx !== 0) {
      // 지금 날은 밀린 쪽으로 빠지고, 새 날은 반대쪽에서 들어옴
      setX(dx < 0 ? -width : width, true);
      setTimeout(() => {
        (dx < 0 ? onNext : onPrev)?.();
        setX(dx < 0 ? width * 0.6 : -width * 0.6, false);
        requestAnimationFrame(() => requestAnimationFrame(() => setX(0, true)));
      }, SNAP);
    } else setX(0, true);
  };
  const style = { willChange: "transform" };
  return { ref, onStart, onMove, onEnd, style };
}

/* ===========================================
 * App
 * ===========================================*/
export default function App() {
  // 휴가장부 안에 들어가는 교번(/gyobeon/)은 라이트 고정 (VITE_FORCE_LIGHT=1)
  const FORCE_LIGHT = import.meta.env.VITE_FORCE_LIGHT === "1";
  const [theme, setThemeRaw] = useState(() => {
    if (FORCE_LIGHT) return "light";
    const saved = localStorage.getItem("theme");
    return saved === "dark" || saved === "light" ? saved : "dark";
  });
  const setTheme = FORCE_LIGHT ? () => {} : setThemeRaw;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  const [selectedTab, setSelectedTab] = useState("home");
  // 하단 탭 순서 (탭을 꾹 누르면 바꾸기)
  const TAB_KEYS = ["home", "roster", "route", "compare", "live", "settings"];
  const [tabOrder, setTabOrder] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem("tabOrder_v1") || "null");
      if (Array.isArray(s)) {
        const ok = s.filter((k) => TAB_KEYS.includes(k));
        for (const k of TAB_KEYS) if (!ok.includes(k)) ok.splice(Math.max(0, ok.indexOf("settings")), 0, k);
        return ok;
      }
    } catch {}
    return TAB_KEYS;
  });
  useEffect(() => {
    try {
      localStorage.setItem("tabOrder_v1", JSON.stringify(tabOrder));
    } catch {}
  }, [tabOrder]);
  const [tabEdit, setTabEdit] = useState(false);
  const tabLP = React.useRef({ timer: 0, fired: false });
  const tabLPStart = () => {
    clearTimeout(tabLP.current.timer);
    tabLP.current.fired = false;
    tabLP.current.timer = setTimeout(() => {
      tabLP.current.fired = true;
      try {
        navigator.vibrate?.(15);
      } catch {}
      setTabEdit(true);
    }, 550);
  };
  const tabLPCancel = () => clearTimeout(tabLP.current.timer);
  const TAB_DEFS = {
    home: {
      label: "홈",
      icon: <CalendarIcon className="w-5 h-5 mb-0" />,
      go: () => {
        const alreadyHome = selectedTab === "home";
        setHomePage(0);
        setDragYHome(0);
        setSnapYHome(false);
        if (alreadyHome) {
          const t = new Date();
          t.setHours(0, 0, 0, 0);
          setSelectedDate(t);
          return;
        }
        setSelectedTab("home");
      },
    },
    roster: { label: "전체", icon: <List className="w-5 h-5 mb-0" />, go: () => setSelectedTab("roster") },
    route: {
      label: "행로",
      icon: <RouteIcon className="w-5 h-5 mb-0" strokeWidth={1.75} />,
      go: () => {
        setRoutePage(0);
        setDragYRoute(0);
        setSnapYRoute(false);
        setSelectedTab("route");
      },
    },
    compare: { label: "그룹", icon: <Users className="w-5 h-5 mb-0" />, go: () => setSelectedTab("compare") },
    live: { label: "지도", icon: <MapPin className="w-5 h-5 mb-0" />, go: () => setSelectedTab("live") },
    settings: { label: "설정", icon: <Settings className="w-5 h-5 mb-0" />, go: () => setSelectedTab("settings") },
  };
  const moveTab = (k, d) =>
    setTabOrder((prev) => {
      const i = prev.indexOf(k),
        j = i + d;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const n = [...prev];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  // 전체 탭 정렬 — 기본 DIA(주·야·비번·휴 묶음), 고른 값은 기억
  const [orderMode, setOrderModeRaw] = useState(() => {
    try {
      const v = localStorage.getItem("rosterOrder_v2");
      return v === "person" || v === "name" || v === "dia" ? v : "dia";
    } catch {
      return "dia";
    }
  });
  const setOrderMode = (v) =>
    setOrderModeRaw((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      try {
        localStorage.setItem("rosterOrder_v2", next);
      } catch {}
      return next;
    });
  // "오늘" — 앱을 켜둔 채 자정을 넘기거나, 다음날 백그라운드에서 돌아와도
  // 갱신되도록 상태로 관리 (이전엔 렌더될 때만 바뀌어서 하루가 밀려 보였음)
  const [todayKey, setTodayKey] = useState(() => fmt(stripTime(new Date())));
  const today = useMemo(() => parseYMD(todayKey), [todayKey]);
  const [selectedDate, setSelectedDate] = useState(today);
  const todayKeyRef = React.useRef(todayKey);
  useEffect(() => {
    const check = () => {
      const k = fmt(stripTime(new Date()));
      const prev = todayKeyRef.current;
      if (k === prev) return;
      todayKeyRef.current = k;
      setTodayKey(k);
      // 어제를 "오늘"로 보고 있던 경우에만 새 오늘로 이동
      setSelectedDate((sd) => (fmt(sd) === prev ? parseYMD(k) : sd));
    };
    const id = setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  const goPrevDay = () => {
    flushSync(() => setSelectedDate((d) => addDaysSafe(d, -1)));
    setAltView(false);
  };
  const goNextDay = () => {
    flushSync(() => setSelectedDate((d) => addDaysSafe(d, 1)));
    setAltView(false);
  };

  const [tempName, setTempName] = useState("");
  const gridWrapRef = React.useRef(null);
  const [dragX, setDragX] = useState(0);
  const [isSnapping, setIsSnapping] = useState(false);
  const [selectedDepot, setSelectedDepot] = useState("안심");
  // 사용자의 "기본 기지" — 홈/전체/설정 탭에서 항상 이 기지를 봄.
  // 행로/그룹에서 임시로 다른 기지 데이터를 봐도 selectedDepot 만 잠깐 바뀌고,
  // 다시 홈/전체로 돌아가면 이 값으로 복원됨.
  const [homeDepot, setHomeDepot] = useState("안심");

  const [overridesByDepot, setOverridesByDepot] = useState({});
  const [paSheet, setPaSheet] = useState({ open: false });
  const [tableSheet, setTableSheet] = useState({ open: false, edit: null });
  const [swapSheet, setSwapSheet] = useState({ open: false });
  const [dutyModal, setDutyModal] = useState({
    open: false,
    date: null,
    name: null,
  });

  // ── 새 추가: commonMap, SetupWizard ──
  const [commonMap, setCommonMap] = useState(null);
  const [showSetupWizard, setShowSetupWizard] = useState(false);

  // ── 근무자 편집 모달 (이름 + 교번 동시) ──
  const [personEditModal, setPersonEditModal] = useState({
    open: false,
    oldName: "",
    oldCode: "",
    // 되돌리기용 메타
    baseName: "", // override 적용 전 원본 이름
    baseCode: "", // override 적용 전 원본 교번
    hasTodayCode: false, // 오늘 교번 override 걸려있는지
    hasTodayName: false, // 오늘 이름 override 걸려있는지
  });
  const [rosterEditMode, setRosterEditMode] = useState(false);

  // 이름 override (오늘 하루만): { depot: { iso: { oldName: newName } } }
  const [nameOverridesByDepot, setNameOverridesByDepot] = useState({});

  function setOverride(depot, dateObj, name, value) {
    const iso = fmt(stripTime(new Date(dateObj)));
    setOverridesByDepot((prev) => {
      const depotMap = { ...(prev?.[depot] || {}) };
      const dayMap = { ...(depotMap[iso] || {}) };
      if (value == null) delete dayMap[name];
      else dayMap[name] = value;
      return { ...prev, [depot]: { ...depotMap, [iso]: dayMap } };
    });
  }

  function applyOverrideToRow(row, depot, dateObj, name) {
    const iso = fmt(stripTime(new Date(dateObj)));
    const vRaw = overridesByDepot?.[depot]?.[iso]?.[name];
    const vp = depot === selectedDepot ? packForDate(dateObj) : null;
    return applyOverride(row, vRaw, vp ? vp.templates : overrideTemplates);
  }

  function rowAtDateForNameWithOverride(name, dateObj) {
    const base = rowAtDateForName(name, dateObj);
    return applyOverrideToRow(base, selectedDepot, dateObj, name);
  }

  function hasOverride(depot, dateObj, name) {
    const iso = fmt(stripTime(new Date(dateObj)));
    return !!overridesByDepot?.[depot]?.[iso]?.[name];
  }

  // ── 이름 편집 헬퍼 ──
  //
  // displayName: row에 적용된 이름 override 해석
  //   오늘 하루만 "홍길동 → 박영희" override가 있으면 displayName("홍길동", today) === "박영희"
  function displayName(name, dateObj) {
    const iso = fmt(stripTime(new Date(dateObj)));
    const v = nameOverridesByDepot?.[selectedDepot]?.[iso]?.[name];
    return v || name;
  }

  function hasNameOverride(depot, dateObj, name) {
    const iso = fmt(stripTime(new Date(dateObj)));
    return !!nameOverridesByDepot?.[depot]?.[iso]?.[name];
  }

  // 영구 개명/교환:
  //   newName 이 기존에 없는 이름이면  → 단순 개명 (names[idx] = newName)
  //   newName 이 기존 인물이면         → swap (두 사람 자리 교환)
  async function applyPermanentRename(oldNameIn, newNameIn) {
    // 입력 정규화: 앞뒤 공백 제거 + 중간 다중 공백 축약
    const clean = (s) =>
      String(s || "")
        .replace(/\s+/g, " ")
        .trim();
    const oldName = clean(oldNameIn);
    const newName = clean(newNameIn);
    if (!oldName || !newName) return;

    const key = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
    const common = commonMap?.[key];
    if (!common?.names) return;

    // 비교용 정규화 (공백 전부 제거 + 소문자)
    const norm = (s) =>
      String(s || "")
        .replace(/\s+/g, "")
        .toLowerCase();
    const oldKey = norm(oldName);
    const newKey = norm(newName);

    // 실질적으로 같은 이름이면 단순 trim 업데이트 후 리턴
    if (oldKey === newKey) {
      // 공백/대소문자만 다른 경우 → names 엔트리 표기 정리
      const idx = common.names.findIndex((n) => norm(n) === oldKey);
      if (idx >= 0 && common.names[idx] !== newName) {
        const newNames = [...common.names];
        newNames[idx] = newName;
        const nextMap = { ...commonMap, [key]: { ...common, names: newNames } };
        setCommonMap(nextMap);
        try {
          await saveCommonDataToDB(nextMap);
        } catch (e) {
          onSaveFail(e);
        }
      }
      return;
    }

    // oldName 위치 찾기
    const idxACandidates = common.names
      .map((n, i) => ({ n, i }))
      .filter((x) => norm(x.n) === oldKey);
    if (idxACandidates.length === 0) return;
    if (idxACandidates.length > 1) {
      // 동명이인인 oldName이 여러 명 — 가장 가까운 위치를 특정할 수 없으니 중단
      console.warn(
        `[applyPermanentRename] "${oldName}" 동명이인 ${idxACandidates.length}명 — 처리 중단`
      );
      alert(
        `"${oldName}" 이름을 가진 사람이 ${idxACandidates.length}명입니다.\n` +
          `중복을 먼저 정리한 후 다시 시도해주세요.`
      );
      return;
    }
    const idxA = idxACandidates[0].i;

    // newName 매칭 찾기 (본인 제외)
    const idxBCandidates = common.names
      .map((n, i) => ({ n, i }))
      .filter((x) => norm(x.n) === newKey && x.i !== idxA);

    if (idxBCandidates.length > 1) {
      alert(
        `"${newName}" 이름을 가진 사람이 여러 명입니다.\n자리 교환 대상을 특정할 수 없습니다.`
      );
      return;
    }
    const idxB = idxBCandidates.length === 1 ? idxBCandidates[0].i : -1;
    const isSwap = idxB >= 0;

    const newNames = [...common.names];
    const oldPhones = common.phones || [];
    const newPhones = [...oldPhones];

    if (isSwap) {
      newNames[idxA] = common.names[idxB];
      newNames[idxB] = common.names[idxA];
      if (oldPhones.length === common.names.length) {
        newPhones[idxA] = oldPhones[idxB] || "";
        newPhones[idxB] = oldPhones[idxA] || "";
      }
    } else {
      newNames[idxA] = newName;
    }

    const nextMap = {
      ...commonMap,
      [key]: { ...common, names: newNames, phones: newPhones },
    };
    setCommonMap(nextMap);
    try {
      await saveCommonDataToDB(nextMap);
    } catch (e) {
      onSaveFail(e);
    }

    // TSV 동기화
    setTablesByDepot((prev) => {
      const tsv = prev?.[selectedDepot];
      if (!tsv) return prev;
      const lines = tsv.split(/\r?\n/);
      if (isSwap) {
        const aLine = idxA + 1;
        const bLine = idxB + 1;
        if (lines.length > Math.max(aLine, bLine)) {
          const aCols = lines[aLine].split("\t");
          const bCols = lines[bLine].split("\t");
          if (aCols.length >= 2 && bCols.length >= 2) {
            const tmp = aCols[1];
            aCols[1] = bCols[1];
            bCols[1] = tmp;
            lines[aLine] = aCols.join("\t");
            lines[bLine] = bCols.join("\t");
            return { ...prev, [selectedDepot]: lines.join("\n") };
          }
        }
      } else {
        if (lines.length > idxA + 1) {
          const cols = lines[idxA + 1].split("\t");
          if (cols.length >= 2) {
            cols[1] = newName;
            lines[idxA + 1] = cols.join("\t");
            return { ...prev, [selectedDepot]: lines.join("\n") };
          }
        }
      }
      return prev;
    });

    // ── override 이관 ──
    //  일일 변경(휴가·교육·교번 변경)과 하루 이름 변경은 "사람" 에 붙은 정보.
    //  · 단순 개명(오타 수정 등): 옛 이름 → 새 이름으로 옮김
    //  · 두 사람 자리 교환: 각자 자기 것을 그대로 가짐 (예전엔 서로 맞바꿔서
    //    A 의 휴가가 B 에게 넘어가는 문제가 있었음)
    const actualOldName = common.names[idxA];
    if (!isSwap) {
      const migrate = (prev) => {
        const depotMap = prev?.[selectedDepot];
        if (!depotMap) return prev;
        let changed = false;
        const nextDepotMap = {};
        for (const [iso, dayMap] of Object.entries(depotMap)) {
          if (
            dayMap &&
            Object.prototype.hasOwnProperty.call(dayMap, actualOldName)
          ) {
            const nextDay = { ...dayMap, [newName]: dayMap[actualOldName] };
            delete nextDay[actualOldName];
            nextDepotMap[iso] = nextDay;
            changed = true;
          } else nextDepotMap[iso] = dayMap;
        }
        return changed ? { ...prev, [selectedDepot]: nextDepotMap } : prev;
      };
      setOverridesByDepot(migrate);
      setNameOverridesByDepot(migrate);
      migratePersonRefs(selectedDepot, actualOldName, newName);
    }

    // 내 이름/행로 대상 연동
    if (!isSwap) {
      if (myName === actualOldName) setMyNameForDepot(selectedDepot, newName);
      if (routeTargetName === actualOldName) setRouteTargetName(newName);
    }
  }

  // 영구 교번 변경 — "이 사람을 (보고 있는 날짜 기준) newCode 자리로"
  //
  //  날짜 D 에 자리 p 의 사람은 gyobun[(p + seatShift + dd) % len] 을 받는다
  //  (dd = D - 기준일). 따라서 D 에 newCode(인덱스 c) 를 받으려면
  //  자리 p = c - seatShift - dd 로 옮겨야 한다.
  //  예전엔 dd 를 무시해서, 오늘이 아닌 날짜를 보고 바꾸면 그 날짜엔
  //  엉뚱한 교번이 들어갔음.
  async function applyPermanentCode(targetName, newCode, dateObj, skipConfirm = false) {
    const key = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
    const common = commonMap?.[key];
    if (!common?.names?.length || !common?.gyobun?.length) {
      alert("이 소속은 교번 데이터가 없어 영구 변경을 할 수 없습니다.");
      return;
    }
    const norm = (x) => String(x || "").replace(/\s+/g, "").toLowerCase();
    const len = common.names.length;
    const srcIdx = common.names.findIndex((n) => norm(n) === norm(targetName));
    const codeIdx = common.gyobun.findIndex((c) => norm(c) === norm(newCode));
    if (srcIdx < 0) {
      alert(`"${targetName}" 을(를) 교번표에서 찾을 수 없습니다.`);
      return;
    }
    if (codeIdx < 0) {
      alert(
        `"${newCode}" 는 교번표에 없는 값이라 영구 변경할 수 없습니다.\n"이 날짜만" 으로 적용하세요.`
      );
      return;
    }
    const dd = diffDays(dateObj, anchorDate);
    const shift = calcSeatShift(common);
    const dstIdx = mod(codeIdx - shift - dd, len);
    if (dstIdx === srcIdx) return; // 이미 그 교번
    const swapName = common.names[dstIdx] || "";
    const srcCodeOnDate = common.gyobun[mod(srcIdx + shift + dd, len)];
    const needConfirm = !skipConfirm && !!swapName.trim();
    const ok = needConfirm
      ? window.confirm(
          `"${targetName}"을(를) ${fmt(dateObj)} 기준 교번 ${newCode} 자리로 옮기면\n` +
            `그 자리의 "${swapName}"은(는) 교번 ${srcCodeOnDate} 자리로 이동합니다.\n\n` +
            `두 사람의 자리를 서로 바꾸시겠습니까? (이후 모든 날짜에 적용)`
        )
      : true;
    if (!ok) return;

    const newNames = [...common.names];
    newNames[srcIdx] = swapName;
    newNames[dstIdx] = common.names[srcIdx];
    const oldPhones = common.phones || [];
    const newPhones = [...oldPhones];
    while (newPhones.length < len) newPhones.push("");
    newPhones[srcIdx] = oldPhones[dstIdx] || "";
    newPhones[dstIdx] = oldPhones[srcIdx] || "";

    const nextMap = {
      ...commonMap,
      [key]: { ...common, names: newNames, phones: newPhones },
    };
    setCommonMap(nextMap);
    try {
      await saveCommonDataToDB(nextMap);
    } catch (e) {
      onSaveFail(e);
    }

    // TSV(교대 등 TSV 소속은 이것이 원본) — 이름 칸만 교환
    setTablesByDepot((prev) => {
      const tsv = prev?.[selectedDepot];
      if (!tsv) return prev;
      const lines = tsv.split(/\r?\n/);
      const aLine = srcIdx + 1;
      const bLine = dstIdx + 1;
      if (lines.length <= Math.max(aLine, bLine)) return prev;
      const aCols = lines[aLine].split("\t");
      const bCols = lines[bLine].split("\t");
      if (aCols.length < 2 || bCols.length < 2) return prev;
      const tmp = aCols[1];
      aCols[1] = bCols[1];
      bCols[1] = tmp;
      lines[aLine] = aCols.join("\t");
      lines[bLine] = bCols.join("\t");
      return { ...prev, [selectedDepot]: lines.join("\n") };
    });

    // 본인의 그 날짜 일일 변경만 해제 (상대방의 휴가 등은 그대로 둠)
    setOverride(selectedDepot, dateObj, targetName, null);
  }

  // 개명 시 강조색·그룹 인원 목록도 새 이름으로
  function migratePersonRefs(depot, oldName, newName) {
    setHighlightMap((prev) => {
      if (!prev || !prev[oldName]) return prev;
      const next = { ...prev, [newName]: prev[oldName] };
      delete next[oldName];
      return next;
    });
    const fix = (list) =>
      Array.isArray(list)
        ? list.map((p) =>
            p && p.name === oldName && p.depot === depot
              ? { ...p, name: newName }
              : p
          )
        : list;
    setCompareSelected((prev) => fix(prev));
    try {
      const raw = localStorage.getItem("compareGroups_v1");
      if (raw) {
        const groups = JSON.parse(raw);
        if (Array.isArray(groups)) {
          localStorage.setItem(
            "compareGroups_v1",
            JSON.stringify(
              groups.map((g) => ({ ...g, people: fix(g.people || []) }))
            )
          );
        }
      }
    } catch {}
  }

  // 오늘 하루만: nameOverridesByDepot 에 저장
  function applyTodayRename(oldNameIn, newNameIn, dateObj) {
    const clean = (s) =>
      String(s || "")
        .replace(/\s+/g, " ")
        .trim();
    const oldName = clean(oldNameIn);
    const newName = clean(newNameIn);
    const norm = (s) =>
      String(s || "")
        .replace(/\s+/g, "")
        .toLowerCase();
    const iso = fmt(stripTime(new Date(dateObj)));
    setNameOverridesByDepot((prev) => {
      const depotMap = { ...(prev?.[selectedDepot] || {}) };
      const dayMap = { ...(depotMap[iso] || {}) };
      // 실질적으로 같은 이름이면 override 해제
      if (!newName || norm(newName) === norm(oldName)) {
        delete dayMap[oldName];
      } else {
        dayMap[oldName] = newName;
      }
      if (Object.keys(dayMap).length === 0) delete depotMap[iso];
      else depotMap[iso] = dayMap;
      return { ...prev, [selectedDepot]: depotMap };
    });
  }

  const defaultAnchorMap = useMemo(
    () =>
      Object.fromEntries(
        DEPOTS.map((d) => [d, d === "안심" ? "2025-10-01" : fmt(today)])
      ),
    []
  );
  const [anchorDateByDepot, setAnchorDateByDepot] = useState(defaultAnchorMap);
  // 기준일: commonMap 의 baseDate(이름 배치의 실제 기준)를 우선 사용.
  //  예전엔 localStorage 의 anchorDateByDepot 와 IndexedDB 의 baseDate 가
  //  따로 저장돼서, 한쪽만 저장된 채 앱이 꺼지면 하루 종일 교번이 1칸 밀렸음.
  const anchorDateStr =
    commonMap?.[DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot]?.baseDate ||
    anchorDateByDepot[selectedDepot] ||
    fmt(today);
  const anchorDate = useMemo(
    () => parseYMD(anchorDateStr) || stripTime(new Date()),
    [anchorDateStr]
  );
  const setAnchorDateStrForDepot = (depot, value) =>
    setAnchorDateByDepot((prev) => ({ ...prev, [depot]: value }));

  const [tablesByDepot, setTablesByDepot] = useState({
    안심: "",
    월배: "",
    경산: "",
    문양: "",
    교대: buildGyodaeTable(),
    "교대(외)": buildGyodaeExtTable(),
  });

  // 변경 후 — commonMap 우선, 없으면 tablesByDepot 폴백
  const currentTableText = useMemo(
    () => tablesByDepot[selectedDepot] ?? "",
    [tablesByDepot, selectedDepot]
  );

  // commonMap에서 직접 rows 생성 (ZIP/TSV 모두 커버)
  //
  //  🌙 야간 판정 & 퇴근 시간 이어붙이기 (threshold 로직 폐기):
  //   각 교번의 worktime 이 "HH:MM -" 형태(퇴근 비어있음)이면 "야간 출근"이고,
  //   그 사람의 실제 퇴근 시간은 **다음 교번(= 다음 자리의 사람)의 worktime.out** 이다.
  //   보통 다음 자리 교번은 "N~" 형태로 in 이 비어있고 out 만 있음.
  //
  //   → row 에 weekdayNext/saturdayNext/holidayNext (다음 자리 worktime) 을 넣어두고
  //     computeInOut 에서 "오늘 out 비어있으면 야간 → next out 사용" 으로 판정.
  const peopleRows = useMemo(() => {
    const key = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
    const common = commonMap?.[key];
    if (common?.names?.length && common?.gyobun?.length) {
      const splitWT = (wt) => {
        const s = String(wt || "").replace(/\s/g, "");
        if (!s || s === "----") return { in: "", out: "" };
        const parts = s.split("-");
        const start = parts[0] || "";
        const end = parts[1] || "";
        // S코드 보정: 출근이 s[1-6]이면 퇴근도 동일하게
        if (/^s[1-6]$/i.test(start)) {
          return { in: start, out: start };
        }
        return { in: start, out: end };
      };
      const wtFor = (code) => {
        const k = String(code || "")
          .trim()
          .toLowerCase();
        return {
          weekday: splitWT(common.worktime?.nor?.[k] || "----"),
          saturday: splitWT(common.worktime?.sat?.[k] || "----"),
          holiday: splitWT(common.worktime?.hol?.[k] || "----"),
        };
      };
      const len = common.names.length;
      return common.names.map((name, i) => {
        const code = common.gyobun[i] || "";
        const wt = wtFor(code);
        // 다음 자리 (= 다음 사람) 의 worktime — 오늘 야간이라면 내 퇴근 시간은 여기에 있음
        const nextCode = common.gyobun[(i + 1) % len] || "";
        const wtNext = wtFor(nextCode);
        const dia = /^\d+d$/i.test(code)
          ? Number(code.replace(/d$/i, ""))
          : code;
        return {
          seq: String(i + 1),
          name,
          dia,
          phone: common.phones?.[i] || "",
          weekday: wt.weekday,
          saturday: wt.saturday,
          holiday: wt.holiday,
          // 야간 판정 전용 — 다음 자리 worktime
          weekdayNext: wtNext.weekday,
          saturdayNext: wtNext.saturday,
          holidayNext: wtNext.holiday,
        };
      });
    }
    // 폴백: 기존 TSV 파싱 (교대 계열은 label 기반이라 next 불필요)
    return parsePeopleTable(currentTableText);
  }, [commonMap, selectedDepot, currentTableText]);

  const nameIndexMap = useMemo(
    () => buildNameIndexMap(peopleRows),
    [peopleRows]
  );
  const nameList = useMemo(
    () => peopleRows.map((r) => r.name).filter(Boolean),
    [peopleRows]
  );

  // 교번표 개편: 예약한 새 교번표 / 지난 교번표 (날짜에 따라 골라 씀)
  const selCommonRaw = commonMap?.[DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot];
  const nextPackSel = useMemo(() => (selCommonRaw?.next?.common ? buildPack(selCommonRaw.next.common) : null), [selCommonRaw]);
  const prevPackSel = useMemo(() => (selCommonRaw?.prev?.common ? buildPack(selCommonRaw.prev.common) : null), [selCommonRaw]);
  const packForDate = (date) => {
    const v = versionOf(selCommonRaw, date);
    return v === "next" ? nextPackSel : v === "prev" ? prevPackSel : null;
  };
  const namesAt = (date) => packForDate(date)?.names || nameList;

  // 기준일에 "names[i] ↔ gyobun[i]" 가 아닌 경우(아직 오늘로 재배치 전인
  // ZIP 원본)에도 맞게 계산되도록 baseName/baseCode 로 자리 차이를 보정.
  // 재배치(rebase) 후에는 항상 0.
  const seatShift = useMemo(() => {
    const common = commonMap?.[DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot];
    return calcSeatShift(common);
  }, [commonMap, selectedDepot]);

  // 일일 변경(override) 적용용 템플릿 — 현재 소속 데이터 기준
  const overrideTemplates = React.useMemo(
    () => buildTemplates(peopleRows),
    [peopleRows]
  );

  const DUTY_OPTIONS = React.useMemo(() => dutyOptionsOf(peopleRows), [peopleRows]);

  const [myNameMap, setMyNameMap] = useState({
    안심: "",
    월배: "",
    경산: "",
    문양: "",
    교대: "",
    "교대(외)": "",
  });
  const myName = myNameMap[selectedDepot] || "";
  const setMyNameForDepot = (depot, name) =>
    setMyNameMap((prev) => ({ ...prev, [depot]: name }));

  const [holidaysText, setHolidaysText] = useState("");
  const [newHolidayDate, setNewHolidayDate] = useState("");
  const lastClickedRef = React.useRef(null);
  const longPressTimerRef = React.useRef(null);
  const longPressActiveRef = React.useRef(false);
  const longPressDidFireRef = React.useRef(false);
  const LONG_MS = 600;

  const holidaySet = useMemo(() => {
    const s = new Set();
    holidaysText
      .split(/[, \n\r]+/)
      .map((v) => v.trim())
      .filter(Boolean)
      .forEach((d) => s.add(d));
    return s;
  }, [holidaysText]);
  setKrHolidays(holidaySet); // 창·알림 속 날짜에도 "(금·공)"

  const tabbarRef = React.useRef(null);
  const appRef = React.useRef(null);
  const [slideViewportH, setSlideViewportH] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      const tabbarH = tabbarRef.current?.offsetHeight || 0;
      setSlideViewportH(Math.max(360, window.innerHeight - tabbarH - 12));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const [routeTargetName, setRouteTargetName] = useState("");
  const [nightDiaByDepot, setNightDiaByDepot] = useState({
    안심: 25,
    월배: 5,
    경산: 5,
    문양: 5,
    교대: 5,
    "교대(외)": 5,
  });
  const nightDiaThreshold = nightDiaByDepot[selectedDepot] ?? 25;
  const setNightDiaForDepot = (depot, val) =>
    setNightDiaByDepot((prev) => ({ ...prev, [depot]: val }));

  // 기지별 행로표 이미지 배율 (0.5 ~ 2.0)
  const [routeScaleByDepot, setRouteScaleByDepot] = useState({
    안심: 1,
    월배: 1,
    경산: 1,
    문양: 1,
    교대: 1,
    "교대(외)": 1,
  });
  const routeScale = routeScaleByDepot[selectedDepot] ?? 1;
  const setRouteScaleForDepot = (depot, val) =>
    setRouteScaleByDepot((prev) => ({ ...prev, [depot]: val }));
  const [highlightMap, setHighlightMap] = useState({});
  const [compareSelected, setCompareSelected] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const SAVE_DEBOUNCE = 300;
  const [calHasSelection, setCalHasSelection] = useState(true);

  const scrollLockRef = React.useRef({ locked: false, scrollY: 0 });
  function lockBodyScroll() {
    if (scrollLockRef.current.locked) return;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";
    document.body.style.overscrollBehavior = "none";
    scrollLockRef.current.locked = true;
  }
  function unlockBodyScroll() {
    if (!scrollLockRef.current.locked) return;
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.documentElement.style.overscrollBehavior = "";
    document.body.style.overscrollBehavior = "";
    scrollLockRef.current.locked = false;
  }

  const [homePage, setHomePage] = useState(0);
  const [routePage, setRoutePage] = useState(0);
  const [routeTransitioning, setRouteTransitioning] = useState(false);

  function triggerRouteTransition() {
    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
      position: "fixed",
      left: 0,
      top: 0,
      width: "100%",
      height: "100%",
      background: "black",
      opacity: "0",
      transform: "scale(1)",
      transition: "all 0.35s cubic-bezier(0.25,1,0.5,1)",
      zIndex: "9998",
      pointerEvents: "none",
    });
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.style.opacity = "0.12";
      overlay.style.transform = "scale(0.96)";
    });
    setTimeout(() => {
      setSelectedTab("route");
      setRoutePage(0);
      setDragYRoute(0);
      const routePanel = document.getElementById("route-panel0");
      if (routePanel)
        routePanel.animate(
          [
            { opacity: 0, transform: "translateY(14px) scale(0.97)" },
            { opacity: 1, transform: "translateY(0) scale(1)" },
          ],
          { duration: 200, easing: "cubic-bezier(0.25,1,0.5,1)" }
        );
    }, 150);
    setTimeout(() => {
      overlay.style.opacity = "0";
      overlay.style.transform = "scale(1)";
      setTimeout(() => overlay.remove(), 220);
    }, 400);
  }

  const isHomeCalLocked = selectedTab === "home" && homePage === 0;
  const isRouteLocked = selectedTab === "route";
  const isAnyLocked = isHomeCalLocked || isRouteLocked;

  // ── 초기 로드 ──
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const seenHolidayVer =
        Number(localStorage.getItem("holidayDefaultsVersion")) || 1;
      try {
        localStorage.setItem(
          "holidayDefaultsVersion",
          String(HOLIDAY_DEFAULTS_VERSION)
        );
      } catch {}
      if (!raw) {
        setHolidaysText(DEFAULT_HOLIDAYS_25_26);
      } else {
        const s = JSON.parse(raw);
        if (s.nightDiaByDepot) setNightDiaByDepot(s.nightDiaByDepot);
        else if (typeof s.nightDiaThreshold === "number")
          setNightDiaByDepot({
            안심: s.nightDiaThreshold,
            월배: s.nightDiaThreshold,
            경산: s.nightDiaThreshold,
            문양: s.nightDiaThreshold,
          });
        if (s.routeScaleByDepot) setRouteScaleByDepot(s.routeScaleByDepot);
        if (s.tablesByDepot) setTablesByDepot(s.tablesByDepot);
        if (s.myNameMap) setMyNameMap(s.myNameMap);
        if (s.selectedDepot) setSelectedDepot(s.selectedDepot);
        if (s.homeDepot) setHomeDepot(s.homeDepot);
        else if (s.selectedDepot) setHomeDepot(s.selectedDepot);
        if (s.overridesByDepot) setOverridesByDepot(s.overridesByDepot);
        if (s.nameOverridesByDepot)
          setNameOverridesByDepot(s.nameOverridesByDepot);
        if (!s.tablesByDepot && s.tableText)
          setTablesByDepot((prev) => ({ ...prev, 안심: s.tableText }));
        if (!s.myNameMap && s.myName) setMyNameForDepot("안심", s.myName);
        if (s.anchorDateByDepot) setAnchorDateByDepot(s.anchorDateByDepot);
        else if (s.anchorDateStr)
          setAnchorDateByDepot(
            Object.fromEntries(DEPOTS.map((d) => [d, s.anchorDateStr]))
          );
        if (!s.holidaysText || !String(s.holidaysText).trim()) {
          setHolidaysText(DEFAULT_HOLIDAYS_25_26);
        } else {
          // 저장된 목록이 있으면 그대로 쓰되, 앱 업데이트로 새로 추가된
          // 공휴일(2027년, 노동절·제헌절·선거일 등)만 1회 병합
          let text = s.holidaysText;
          for (let v = seenHolidayVer + 1; v <= HOLIDAY_DEFAULTS_VERSION; v++) {
            text = mergeHolidayText(text, HOLIDAY_ADDED_BY_VERSION[v]);
          }
          setHolidaysText(text);
        }
        if (s.highlightMap) setHighlightMap(s.highlightMap);
        if (Array.isArray(s.compareSelected))
          setCompareSelected(s.compareSelected);
        // selectedDate 는 복원하지 않음 — 앱은 항상 "오늘"로 열려야 함
      }
    } catch (e) {
      console.warn("[LOAD] 설정 로드 실패", e);
    }

    // commonMap IndexedDB 복원 + ZIP 핸들 복원 (병렬)
    // ⚠️ 중요: loaded=true 는 commonMap 복원 완료 후에만 호출해야 함.
    // 그렇지 않으면 "tablesByDepot/anchorDateByDepot 동기화" useEffect 가
    // commonMap=null 인 상태에서 실행되어 ZIP 기지의 paths 를 {} 로 덮어쓰는
    // 레이스가 발생 (→ IDB commonMap 까지 망가져서 이미지 인덱스가 증발).
    Promise.all([
      loadCommonDataFromDB(),
      restoreZipHandleFromDB("latest").catch(() => false),
    ])
      .then(async ([saved]) => {
        let current = saved;
        // 🚑 망가진 commonMap 자동 복구:
        //   과거 레이스 버그로 ZIP 기지 paths 가 비어있는 사용자를 위해,
        //   IDB 에 ZIP blob 이 살아있으면 자동으로 이미지 인덱스를 재구성.
        try {
          const { repaired, commonMap: repairedMap } =
            await repairCommonMapFromZipBlob(saved);
          if (repaired) {
            console.log("[App] commonMap 자동 복구 성공");
            current = repairedMap;
          }
        } catch (e) {
          console.warn("[App] commonMap 복구 시도 실패", e);
        }
        if (current) {
          // 근무시간 데이터 오타 보정 (18::27, 18;00, ~줄의 "-" 누락 등)
          let fixedAny = false;
          const fixed = {};
          for (const [k, v] of Object.entries(current)) {
            const nv = v && typeof v === "object" ? normalizeCommonWorktime(v) : v;
            if (nv !== v) fixedAny = true;
            fixed[k] = nv;
          }
          if (fixedAny) {
            current = fixed;
            saveCommonDataToDB(current).catch(onSaveFail);
          }
          setCommonMap(current);
        }
      })
      .catch(() => {})
      .finally(() => {
        // commonMap 반영은 다음 렌더에 일어나지만, setLoaded 가 그 뒤에
        // 오면 "loaded=true 시점에 commonMap 이 아직 null" 인 창은 없음
        // (setState 배치 처리로 같은 렌더에 둘 다 적용됨).
        setLoaded(true);
      });

    (async () => {
      try {
        if ("storage" in navigator && "persist" in navigator.storage)
          await navigator.storage.persist();
      } catch {}
    })();
  }, []);

  // ── 교번표 개편: 시작일이 되면 예약한 새 교번표를 지금 교번표로 ──
  useEffect(() => {
    if (!commonMap) return;
    const t = ymdOf(today);
    let changed = false;
    const nextMap = { ...commonMap };
    for (const [k, c] of Object.entries(commonMap)) {
      if (!c?.next?.start || !c.next.common || t < c.next.start) continue;
      const { next: nx, prev: _old, ...curRest } = c;
      const st = new Date(nx.start + "T00:00:00");
      st.setDate(st.getDate() - 1);
      nextMap[k] = {
        ...nx.common,
        key: k,
        since: nx.start,
        label: nx.label || "새 교번표",
        prev: { until: ymdOf(st), label: c.label || "이전 교번표", common: { ...curRest, key: `${k}@prev` } },
      };
      changed = true;
    }
    if (!changed) return;
    setCommonMap(nextMap);
    saveCommonDataToDB(nextMap).catch(() => {});
    (async () => {
      await copyZipSlot("latest", "prev");
      await copyZipSlot("next", "latest");
      clearImageCache();
      await restoreZipHandleFromDB("latest");
    })();
    toast("새 교번표로 바뀌었어요");
  }, [commonMap, todayKey]);

  // ── 공휴일 자동 확인 (1주일에 한 번, 공식 데이터만, 추가만) ──
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    (async () => {
      try {
        // 자동 등록 꺼져 있으면 안 함 · 켜져 있으면 하루 한 번
        if (localStorage.getItem("holidayAuto") === "0") return;
        const last = Number(localStorage.getItem("holidaySyncAt")) || 0;
        if (Date.now() - last < 20 * 3600000) return;
        if (typeof navigator !== "undefined" && navigator.onLine === false)
          return;
        const y = new Date().getFullYear();
        const add = [];
        let thisYearSource = "";
        for (const yy of [y, y + 1]) {
          const { dates, source, names } = await fetchKoreanHolidaysDetailed(yy);
          if (yy === y) thisYearSource = source;
          if (names) saveHolidayNames(names);
          if (source === "kasi" || source === "official") add.push(...dates);
        }
        try {
          localStorage.setItem(
            "holidaySyncInfo",
            JSON.stringify({ source: thisYearSource, at: Date.now() })
          );
        } catch {}
        if (cancelled) return;
        // 한 번 받아 본 날짜는 다시 넣지 않음 → 사용자가 일부러 지운 날짜
        // (예: 회사가 휴일 다이아를 안 도는 노동절)는 되살아나지 않음
        let seen = [];
        try {
          seen = JSON.parse(localStorage.getItem("holidaySyncSeen") || "[]");
        } catch {}
        const seenSet = new Set(seen);
        const fresh = add.filter((d) => !seenSet.has(d));
        if (fresh.length) {
          setHolidaysText((prev) => mergeHolidayText(prev, fresh));
          try {
            const prevA = JSON.parse(localStorage.getItem("holidayAutoAdded") || "[]");
            localStorage.setItem("holidayAutoAdded", JSON.stringify([...new Set([...prevA, ...fresh])].sort()));
          } catch {}
        }
        add.forEach((d) => seenSet.add(d));
        localStorage.setItem(
          "holidaySyncSeen",
          JSON.stringify([...seenSet].sort())
        );
        localStorage.setItem("holidaySyncAt", String(Date.now()));
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [loaded]);

  // ── TSV → commonMap 자동 변환 (기존 사용자, commonMap 없을 때) ──
  //
  //  ⚠️ ZIP 기지(안심/월배/경산/문양) 는 이 effect 에서 만들지 않음.
  //  ZIP 기지에 tablesByDepot 가 남아있을 수 있지만, 그건 ZIP 등록 시
  //  자동 생성된 사본이라 별도 변환 대상이 아님. TSV 전용 기지만 변환.
  useEffect(() => {
    if (!loaded || commonMap) return;
    try {
      const TSV_ONLY_DEPOTS = new Set(["교대", "교대(외)"]);
      const map = {};
      for (const depot of DEPOTS) {
        if (!TSV_ONLY_DEPOTS.has(depot)) continue;
        const tsv = tablesByDepot[depot],
          anchor = anchorDateByDepot[depot];
        if (!tsv || !anchor) continue;
        const rows = parsePeopleTable(tsv);
        if (!rows.length) continue;
        const key = DEPOT_TO_ZIP_KEY[depot] || depot;
        map[key] = tsvRowsToCommon(depot, rows, anchor);
      }
      if (Object.keys(map).length) {
        setCommonMap(map);
        saveCommonDataToDB(map).catch(onSaveFail);
      }
    } catch (e) {
      console.warn("[TSV→Common]", e);
    }
  }, [loaded]);
  // ── commonMap 없으면 SetupWizard 자동 표시 ──
  useEffect(() => {
    if (!loaded) return;

    const done = localStorage.getItem("setupDone");

    if (!commonMap && !done) {
      setShowSetupWizard(true);
    }
  }, [loaded]);

  // ── tablesByDepot / anchorDateByDepot 바뀔 때 commonMap 동기화 ──
  //
  //  이 useEffect 의 목적: **교대/교대(외) 같은 TSV 기지**에서 TSV 텍스트가
  //  변경됐을 때 commonMap 에도 반영하기 위함.
  //
  //  ⚠️ ZIP 기지(안심/월배/경산/문양) 는 여기서 절대 건드리면 안 됨.
  //  과거 버그: commonMap 복원이 아직 안 끝난 상태(prev=null)에서 이 effect 가
  //  실행되면 `prev?.[key]?.source === "zip"` 가드를 뚫고 안심 TSV 로
  //  재구성하면서 paths(이미지 인덱스) 를 {} 로 덮어써서 IDB 까지 망가뜨렸음.
  useEffect(() => {
    if (!loaded) return;
    // commonMap 이 아직 복원되지 않았으면 아무것도 하지 않음 — 레이스 방지
    if (commonMap === null) return;

    const TSV_ONLY_DEPOTS = new Set(["교대", "교대(외)"]); // ZIP 기지는 절대 제외
    setCommonMap((prev) => {
      const next = { ...(prev || {}) };
      let changed = false;
      for (const depot of DEPOTS) {
        if (!TSV_ONLY_DEPOTS.has(depot)) continue; // ZIP 기지는 건너뜀 (이중 방어)
        const key = DEPOT_TO_ZIP_KEY[depot] || depot;
        if (prev?.[key]?.source === "zip") continue; // 삼중 방어
        const tsv = tablesByDepot[depot],
          anchor = anchorDateByDepot[depot];
        if (!tsv || !anchor) continue;
        const rows = parsePeopleTable(tsv);
        if (!rows.length) continue;
        const existingPaths = prev?.[key]?.paths || {};
        const existingAlarms = prev?.[key]?.alarms || {
          nor: {},
          sat: {},
          hol: {},
        };
        const updated = tsvRowsToCommon(depot, rows, anchor);
        updated.paths = existingPaths;
        updated.alarms = existingAlarms;
        next[key] = updated;
        changed = true;
      }
      if (changed) saveCommonDataToDB(next).catch(onSaveFail);
      return changed ? next : prev;
    });
  }, [tablesByDepot, anchorDateByDepot, loaded, commonMap === null]);

  // ── 매일 기준일 자동 갱신 (오늘로 고정) ──
  //
  //  · ZIP 데이터(commonMap, source=zip): rebaseDepotToToday 로 이름 재배치.
  //    anchorDateByDepot 상태와 무관하게 baseDate 만 보고 판단한다.
  //  · ZIP 소속의 TSV 사본: commonMap 에서 매번 다시 만들어 항상 일치시킴
  //    (예전엔 회전되지 않은 채 anchor 만 오늘로 바뀌어, IndexedDB 가
  //     날아가 TSV 로 폴백되면 틀린 교번을 조용히 보여줬음)
  //  · TSV 전용 소속(교대 등): 이름 칸 회전.
  useEffect(() => {
    if (!loaded) return;
    const todayStr = fmt(today);

    // 1) ZIP commonMap 재배치
    setCommonMap((prevMap) => {
      if (!prevMap) return prevMap;
      const nextMap = { ...prevMap };
      let changed = false;
      for (const depot of DEPOTS) {
        const key = DEPOT_TO_ZIP_KEY[depot] || depot;
        const data = prevMap[key];
        if (!data?.names?.length || !data?.gyobun?.length) continue;
        if (data.source !== "zip") continue;
        if (data.baseDate === todayStr) continue;
        const rebuilt = rebaseDepotToToday(data, todayStr);
        if (rebuilt !== data) {
          nextMap[key] = rebuilt;
          changed = true;
        }
      }
      if (changed) saveCommonDataToDB(nextMap).catch(onSaveFail);
      return changed ? nextMap : prevMap;
    });

    // 2) TSV
    setTablesByDepot((prevTables) => {
      const nextTables = { ...prevTables };
      let changed = false;
      for (const depot of DEPOTS) {
        const key = DEPOT_TO_ZIP_KEY[depot] || depot;
        const zipData = commonMap?.[key];
        if (zipData?.source === "zip") {
          // 오늘로 재배치된 commonMap 에서만 사본 생성 (재배치 전이면 다음 렌더에)
          if (zipData.baseDate !== todayStr) continue;
          const tsv = commonToTsv(zipData);
          if (tsv && tsv !== prevTables[depot]) {
            nextTables[depot] = tsv;
            changed = true;
          }
          continue;
        }

        const currentAnchor = anchorDateByDepot[depot];
        if (!currentAnchor || currentAnchor === todayStr) continue;
        const tsv = prevTables[depot];
        if (!tsv) continue;
        const lines = tsv.split(/\r?\n/);
        if (lines.length < 2) continue;
        const header = lines[0];
        const dataLines = lines.slice(1).filter((l) => l.trim());
        if (!dataLines.length) continue;
        const anchorD = parseYMD(currentAnchor);
        if (!anchorD) continue;
        const dd = diffDays(today, anchorD);
        if (dd === 0) continue;
        const len = dataLines.length;
        const names = dataLines.map((row) => row.split("\t")[1] || "");
        const newNames = new Array(len);
        for (let j = 0; j < len; j++) newNames[j] = names[mod(j - dd, len)];
        const newDataLines = dataLines.map((row, i) => {
          const cols = row.split("\t");
          cols[1] = newNames[i];
          return cols.join("\t");
        });
        nextTables[depot] = [header, ...newDataLines].join("\n");
        changed = true;
      }
      return changed ? nextTables : prevTables;
    });

    // 3) anchor 를 오늘로
    setAnchorDateByDepot((prev) => {
      if (DEPOTS.every((d) => prev[d] === todayStr)) return prev;
      const next = { ...prev };
      for (const depot of DEPOTS) next[depot] = todayStr;
      return next;
    });
  }, [loaded, commonMap, todayKey]);

  // ── SetupWizard 완료 ──
  //
  //  핵심: anchor=today 가 되도록 names 배열을 미리 재배치해서 넘김.
  //  → "매일 자동 갱신" useEffect가 중복 회전하지 않음 (이미 오늘이라서 skip)
  async function handleSetupComplete(result) {
    const {
      mode,
      depot,
      myName: wizName,
      myCode,
      anchorDate: wizAnchor, // Wizard가 today로 보냄 (이미 오늘 배치 완료)
      commonMap: newMap,
    } = result;

    const todayISO = fmt(today);

    let finalMap = { ...(commonMap || {}) };
    if (mode === "zip") {
      // Wizard가 이미 names 를 오늘 정답 배치로 만들어서 넘김
      // (baseDate 도 today 로 세팅됨)
      // 마법사를 다시 돌려도 이미 입력해 둔 전화번호는 이름 기준으로 유지
      for (const [k, fresh] of Object.entries(newMap || {})) {
        const old = commonMap?.[k];
        if (!fresh?.names?.length || !old?.names?.length || !old?.phones?.length)
          continue;
        const byName = {};
        old.names.forEach((n, i) => {
          if (n && old.phones[i]) byName[String(n).replace(/\s+/g, "")] = old.phones[i];
        });
        const phones = fresh.names.map(
          (n, i) =>
            (fresh.phones && fresh.phones[i]) ||
            byName[String(n || "").replace(/\s+/g, "")] ||
            ""
        );
        newMap[k] = { ...fresh, phones };
      }
      Object.assign(finalMap, newMap);
    } else {
      if (newMap?._pathsOnly)
        for (const key of Object.keys(finalMap))
          finalMap[key] = loadPathsIntoCommon(finalMap[key], newMap._pathsOnly);
    }

    // ZIP 모드: tablesByDepot에도 오늘 배치된 이름으로 TSV 생성
    if (mode === "zip") {
      const key = DEPOT_TO_ZIP_KEY[depot] || depot;
      const zipData = finalMap[key];
      if (zipData?.names?.length && zipData?.gyobun?.length) {
        const header =
          "순번\t이름\tdia\t평일출근\t평일퇴근\t토요일출근\t토요일퇴근\t휴일출근\t휴일퇴근";
        const rows = zipData.names.map((name, i) => {
          const code = zipData.gyobun[i] || "";
          const dia = code.replace(/d$/i, "");
          const nor = zipData.worktime?.nor?.[code.toLowerCase()] || "----";
          const sat = zipData.worktime?.sat?.[code.toLowerCase()] || "----";
          const hol = zipData.worktime?.hol?.[code.toLowerCase()] || "----";
          const [norIn, norOut] = nor.split("-");
          const [satIn, satOut] = sat.split("-");
          const [holIn, holOut] = hol.split("-");
          return [
            i + 1,
            name,
            dia,
            norIn || "",
            norOut || "",
            satIn || "",
            satOut || "",
            holIn || "",
            holOut || "",
          ].join("\t");
        });
        const tsvText = [header, ...rows].join("\n");
        setTablesByDepot((prev) => ({ ...prev, [depot]: tsvText }));
      }
    }

    setCommonMap(finalMap);
    saveCommonDataToDB(finalMap).catch(onSaveFail);
    setSelectedDepot(depot);
    setHomeDepot(depot);
    if (wizName) setMyNameForDepot(depot, wizName);
    // anchor = today (Wizard가 이미 오늘 배치로 넘겼으므로)
    setAnchorDateByDepot((prev) => ({ ...prev, [depot]: todayISO }));
    setShowSetupWizard(false);
    localStorage.setItem("setupDone", "true");
  }

  // ── 탭 변경 ──
  useEffect(() => {
    if (appRef.current) appRef.current.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (selectedTab === "roster" || selectedTab === "settings") setTempName("");
  }, [selectedTab]);

  useEffect(() => {
    if (selectedTab === "home") {
      setHomePage(0);
      setDragYHome(0);
      setSnapYHome(false);
      if (fmt(selectedDate) !== fmt(today) || !calHasSelection) {
        setSelectedDate(today);
        setCalHasSelection(true);
        lastClickedRef.current = fmt(today);
      }
    }
  }, [selectedTab]);

  useEffect(() => {
    if (selectedTab === "compare" && fmt(selectedDate) !== fmt(today))
      setSelectedDate(today);
  }, [selectedTab]);
  // 홈/전체/설정 탭으로 들어올 때, 행로/그룹에서 임시로 바뀐 기지가 있으면
  // 사용자의 기본 기지(homeDepot)로 복원.
  useEffect(() => {
    if (
      (selectedTab === "home" ||
        selectedTab === "roster" ||
        selectedTab === "settings") &&
      selectedDepot !== homeDepot
    ) {
      setSelectedDepot(homeDepot);
    }
  }, [selectedTab]);
  useEffect(() => {
    if (selectedTab === "route") {
      setRoutePage(0);
      setDragYRoute(0);
      setSnapYRoute(false);
    }
  }, [selectedTab]);
  useEffect(() => {
    if (isAnyLocked) {
      lockBodyScroll();
      return () => unlockBodyScroll();
    } else unlockBodyScroll();
  }, [isAnyLocked]);

  // ── 자동 저장 ──
  useEffect(() => {
    if (!loaded) return;
    const data = {
      myNameMap,
      selectedDepot,
      anchorDateByDepot,
      holidaysText,
      nightDiaByDepot,
      routeScaleByDepot,
      highlightMap,
      tablesByDepot,
      homeDepot,
      selectedDate: fmt(selectedDate),
      compareSelected,
      overridesByDepot,
      nameOverridesByDepot,
    };
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {
        console.warn("[SAVE]", e);
        onSaveFail(e);
      }
    }, SAVE_DEBOUNCE);
    return () => clearTimeout(timer);
  }, [
    loaded,
    myNameMap,
    anchorDateByDepot,
    holidaysText,
    homeDepot,
    nightDiaByDepot,
    routeScaleByDepot,
    highlightMap,
    tablesByDepot,
    selectedDate,
    compareSelected,
    overridesByDepot,
    nameOverridesByDepot,
  ]);

  useEffect(() => {
    window.triggerRouteTransition = triggerRouteTransition;
    window.setRouteTargetName = setRouteTargetName;
    return () => delete window.triggerRouteTransition;
  }, []);

  function rowAtDateForName(name, date) {
    const vp = packForDate(date);
    if (vp) return rowFromPack(vp, name, date);
    if (!nameIndexMap.has(name) || !peopleRows.length) return undefined;
    const baseIdx = nameIndexMap.get(name);
    const dd = diffDays(date, anchorDate);
    const idx = mod(baseIdx + seatShift + dd, peopleRows.length);
    return peopleRows[idx];
  }

  // 교번표 개편 예약 저장 (설정 › 교번표 · 자동 받기 공통)
  async function scheduleTables({ map, file, start, base, label, fileBase }) {

    const myKey = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
    const nextMap = { ...commonMap };
    if (map) {
      // 새 파일: 파일에 있는 모든 소속에 같은 날짜로 예약 (내 소속만 기준 맞추기 적용)
      for (const k of Object.keys(map)) {
        if (!commonMap?.[k]?.names?.length) continue;
        let nc = { ...map[k], key: `${k}@next` };
        const fb = { baseDate: nc.baseDate, baseName: nc.baseName, baseCode: nc.baseCode };
        if (k === myKey) nc = withBase(nc, base);
        nc = carryPhones(nc, commonMap[k]);
        nextMap[k] = { ...commonMap[k], next: { start, label, base: k === myKey ? base : null, fileBase: k === myKey ? fileBase : fb, common: nc, createdAt: Date.now() } };
      }
      try {
        await saveZipBlobToDB(file, file.name, "next");
      } catch {}
    } else {
      // 날짜·기준만 수정: 모든 소속 시작일 맞춤, 내 소속 기준 다시
      for (const k of Object.keys(nextMap)) {
        const nx = nextMap[k]?.next;
        if (!nx) continue;
        let nc = nx.common;
        if (k === myKey) nc = withBase({ ...nc, ...(nx.fileBase || {}) }, base);
        nextMap[k] = { ...nextMap[k], next: { ...nx, start, label: k === myKey ? label : nx.label, base: k === myKey ? base : nx.base, common: nc } };
      }
    }
    setCommonMap(nextMap);
    await saveCommonDataToDB(nextMap).catch(() => {});
    setTableSheet({ open: false, edit: null });
    toast(`${krDate(new Date(start + "T00:00:00"))}부터 새 교번표로 자동으로 바뀌어요`);
  }

  // 앱에 들어있는 새 교번 자동 받기 → 파일 기준 그대로 시작일부터 예약
  const [, setTblUsedKind] = useState(() => getUsedKind());
  const tblUsedKind = getUsedKind(); // 처음 설정을 다시 하면 바뀌니까 매번 읽음
  const upcomingTbl = upcomingBundled(todayKey);
  const offerTbl = upcomingTbl && tblUsedKind !== upcomingTbl.key ? upcomingTbl : null;
  const [autoTblBusy, setAutoTblBusy] = useState(false);
  // 처음 설정에서 "새 교번도 추가"를 켰으면 → 끝나자마자 교번표 추가 화면을 이어서 띄움 (파일은 앱에 들어있는 걸로)
  useEffect(() => {
    let want = "";
    try {
      want = localStorage.getItem("gbAutoNext") || "";
    } catch {}
    if (!want || !selCommonRaw?.names?.length) return;
    try {
      localStorage.removeItem("gbAutoNext");
    } catch {}
    // 앱에 새 교번이 들어있으면 그 파일로 바로, 없으면 ZIP 올리기부터
    if (!selCommonRaw.next) setTableSheet({ open: true, edit: null, auto: !!offerTbl });
  }, [selCommonRaw, offerTbl]);
  async function autoScheduleBundled() {
    if (!upcomingTbl || autoTblBusy) return;
    setAutoTblBusy(true);
    try {
      const res = await fetch(bundledUrl(upcomingTbl));
      if (!res.ok) throw new Error("새 교번 파일을 받지 못했어요");
      const blob = await res.blob();
      const file = new File([blob], upcomingTbl.file.split("/").pop(), { type: "application/zip" });
      const map = await loadZipToCommonMap(file, null, "next");
      const myKey = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
      const c = map?.[myKey];
      if (!c?.names?.length) throw new Error(`새 교번에 ${selectedDepot} 교번표가 없어요`);
      const cur = selCommonRaw;
      const sameTbl =
        cur?.gyobun?.length === c.gyobun.length &&
        cur.gyobun.every((g, i) => String(g).toLowerCase() === String(c.gyobun[i]).toLowerCase()) &&
        [...cur.names].sort().join() === [...c.names].sort().join();
      if (sameTbl) {
        // 이미 새 교번으로 쓰는 중 (처음 설정에서 새 교번을 고른 경우)
        setUsedKind(upcomingTbl.key);
        setTblUsedKind(upcomingTbl.key);
        toast("이미 새 교번표를 쓰고 있어요");
        return;
      }
      await scheduleTables({
        map,
        file,
        start: upcomingTbl.start,
        base: (() => {
          // 자동 넣기도 내 이름 기준으로 기록 (보이는 기준이 "1월 1일 나 = ○D")
          const sb = suggestBase(c, myName, upcomingTbl.start);
          return { mode: "person", date: sb.date, name: sb.name, code: sb.code };
        })(),
        label: upcomingTbl.label,
        fileBase: { baseDate: c.baseDate, baseName: c.baseName, baseCode: c.baseCode },
      });
    } catch (e) {
      toast(e?.message || "새 교번을 받지 못했어요");
    } finally {
      setAutoTblBusy(false);
    }
  }

  // 지금 교번표만으로 (개편 예약 무시) — 새 교번표 미리보기의 "전" 칸
  function curOnlyLabelAt(name, date) {
    if (!nameIndexMap.has(name) || !peopleRows.length) return "";
    const r0 = peopleRows[mod(nameIndexMap.get(name) + seatShift + diffDays(date, anchorDate), peopleRows.length)];
    const r = applyOverride(r0, overridesByDepot?.[selectedDepot]?.[fmt(stripTime(new Date(date)))]?.[name], overrideTemplates);
    return r?.dia == null ? "" : typeof r.dia === "number" ? `${r.dia}D` : String(r.dia).replace(/\s+/g, "");
  }

  function rosterAt(date) {
    return namesAt(date).map((n) => {
      const r = rowAtDateForNameWithOverride(n, date);
      return { name: n, row: r, dia: r?.dia };
    });
  }

  // 순번으로 보기: 교번 순서(1번 → 75번)대로 정렬해서 그날 그 자리 사람을 보여줌
  function rosterBySeqAt(date) {
    const seqOf = (x) => Number(x?.row?.seq) || 1e9;
    return [...rosterAt(date)].sort((a, b) => seqOf(a) - seqOf(b));
  }

  // 날짜별 DIA 순 목록 (옆 날짜 미리보기에도 씀)
  function buildDiaGridRows(selectedDate) {
    const names = namesAt(selectedDate);
    if (!names?.length) return [];
    const yester = getYesterday(selectedDate);
    const entries = names.map((name) => {
      const rowToday = rowAtDateForNameWithOverride(name, selectedDate);
      const todayDia = rowToday?.dia;
      let type = "work",
        diaNum = toDiaNum(todayDia),
        daeNum = null,
        origHasTilde = false; // 원본 교번에 이미 ~가 있는지 (대N~, 25~ 등)
      if (typeof todayDia === "string") {
        const clean = todayDia.replace(/\s/g, "");
        if (clean.startsWith("휴")) type = "holiday";
        // 🔑 대N~ / N~ 은 원본 gyobun 상의 "비번 자리" — biban 으로 분류하되
        //    원본 표기를 그대로 유지하기 위해 플래그 기록.
        else if (clean.endsWith("~")) {
          type = "biban";
          origHasTilde = true;
        } else if (clean.includes("비번") || clean === "비") type = "biban";
        else if (/^대\d+$/i.test(clean)) {
          type = "dae";
          daeNum = Number(clean.replace(/[^0-9]/g, ""));
        }
      }
      let yDiaNum = null;
      if (type === "biban" || type === "dae") {
        const yRow = rowAtDateForNameWithOverride(name, yester);
        const n = toDiaNum(yRow?.dia);
        yDiaNum = Number.isFinite(n) ? n : null;
      }
      return {
        name,
        row: rowToday,
        type,
        diaNum,
        daeNum,
        origHasTilde,
        yDiaNum,
      };
    });
    const work = entries
      .filter((e) => e.type === "work" && Number.isFinite(e.diaNum))
      .sort((a, b) => a.diaNum - b.diaNum);
    const dae = entries
      .filter((e) => e.type === "dae" && Number.isFinite(e.daeNum))
      .sort(
        (a, b) =>
          a.daeNum - b.daeNum ||
          String(a.name).localeCompare(String(b.name), "ko")
      );
    const biban = entries
      .filter((e) => e.type === "biban")
      .sort((a, b) => {
        const ak = a.yDiaNum ?? 9999,
          bk = b.yDiaNum ?? 9999;
        if (ak !== bk) return ak - bk;
        return String(a.name).localeCompare(String(b.name), "ko");
      });
    const holiday = entries
      .filter((e) => e.type === "holiday")
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "ko"));
    // 위 4개 분류 어디에도 안 들어간 사람 (교육·휴가·대기N·주·야 등)
    //  — 예전엔 목록에서 아예 사라졌음
    const used = new Set([...work, ...dae, ...biban, ...holiday]);
    const other = entries
      .filter((e) => !used.has(e))
      .sort(
        (a, b) =>
          String(a.row?.dia ?? "").localeCompare(String(b.row?.dia ?? ""), "ko", {
            numeric: true,
          }) || String(a.name).localeCompare(String(b.name), "ko")
      );
    return [...work, ...dae, ...other, ...biban, ...holiday].map(
      ({ name, row, type, origHasTilde }) => {
        let displayDia = row?.dia;

        // dae (대N 근무) — 원본 교번을 그대로 표시.
        // (과거 버그: 어제가 야간이면 "대N~" 로 덮어써서 비번처럼 보이게 만들었음.
        //  "~" 는 원본 gyobun 에 이미 대N~ 형태로 존재하는 "비번 자리" 전용이므로
        //  dae 자리에는 절대 덧붙이지 않는다.)

        if (type === "biban") {
          // 원본이 이미 대N~, N~ 같이 ~ 붙은 교번이면 그대로 표시
          if (origHasTilde && typeof displayDia === "string") {
            displayDia = displayDia.replace(/\s+/g, "");
          } else {
            // override 등으로 "비번" 문자열이 들어온 경우 — 어제 야간 여부로 표기 결정
            const yRow = rowAtDateForNameWithOverride(name, yester);
            const yDiaRaw = yRow?.dia;
            const yDia =
              typeof yDiaRaw === "string"
                ? yDiaRaw.trim().replace(/\s+/g, "")
                : yDiaRaw;
            // 🌙 worktime 기반 판정 (threshold 폐기)
            const prevNight = yRow
              ? computeInOut(yRow, yester, holidaySet).isNight
              : false;
            displayDia = prevNight ? `${String(yDia)}~` : "비번";
          }
        }
        return { name, row: { ...row, dia: displayDia } };
      }
    );
  }
  const diaGridRows = useMemo(() => buildDiaGridRows(selectedDate), [
    nameList,
    selectedDate,
    selectedDepot,
    overridesByDepot,
    commonMap,
    anchorDateStr,
    holidaySet,
    peopleRows,
    overrideTemplates,
    seatShift,
  ]);

  const nameGridRows = useMemo(() => {
    const rows = rosterAt(selectedDate);
    return [...rows].sort((a, b) =>
      String(a.name).localeCompare(String(b.name), "ko")
    );
  }, [
    selectedDate,
    nameList,
    selectedDepot,
    overridesByDepot,
    anchorDateStr,
    commonMap,
    peopleRows,
    overrideTemplates,
    seatShift,
  ]);

  const days = monthGridMonday(selectedDate);
  const todayISO = fmt(today);

  // ── 달력 좌우 스와이프 (달 이동) — DOM 직접 이동, 손 뗄 때만 상태 변경 ──
  const swipeRef = React.useRef({ x: 0, y: 0, lock: null });
  const lastMoveRef = React.useRef({ x: 0, t: 0 });
  const SWIPE_X_THRESHOLD = 40,
    VELOCITY_THRESHOLD = 0.35,
    ACTIVATION_THRESHOLD = 10,
    SNAP_MS = 260;
  const setGridWrap = React.useCallback((el) => {
    gridWrapRef.current = el;
    if (el && !el.style.transform) el.style.transform = "translateX(-33.3333%)";
  }, []);
  const moveStrip = (px, anim, pct = -33.3333) => {
    const el = gridWrapRef.current;
    if (!el) return;
    el.style.transition = anim ? `transform ${SNAP_MS}ms ease-out` : "none";
    el.style.transform = `translateX(calc(${pct}% + ${px}px))`;
  };
  const monthBusy = React.useRef(false);
  // 달 넘기기: 놓을 때 속도를 이어받는 스프링 (아이폰 사진첩처럼)
  const calW = () => calAreaRef.current?.offsetWidth || window.innerWidth;
  const calFmt = (x) => `translate3d(${(x - calW()).toFixed(2)}px,0,0)`;
  const calRest = () => {
    const el = gridWrapRef.current;
    if (el) el.style.transform = "translateX(-33.3333%)";
  };
  function slideMonth(dir, from = 0, v = 0) {
    if (monthBusy.current) return;
    monthBusy.current = true;
    const el = gridWrapRef.current;
    springTo(el, from, dir > 0 ? -calW() : calW(), v, calFmt, springOf(0.36, 1));
    // 움직이는 동안 바로 달을 바꿔 끼우고, 새 가운데 달 기준으로 이어서 움직임 → 끝나기 전에 또 넘길 수 있음
    requestAnimationFrame(() => {
      const s = simState(el);
      flushSync(() => {
        setSelectedDate((prev) => addMonthsSafe(prev, dir));
        setCalHasSelection(false);
      });
      monthBusy.current = false;
      const s2 = simState(el) || s;
      if (s2) springTo(el, s2.x + (dir > 0 ? calW() : -calW()), 0, s2.v, calFmt, { ...springOf(0.36, 1), onDone: calRest });
      else calRest();
    });
  }
  const onCalTouchStart = (e) => {
    if (e.target.closest("[data-no-gesture]") || monthBusy.current) return (swipeRef.current = { lock: "x" });
    const t = e.touches[0];
    const el = gridWrapRef.current;
    // 되돌아가는 중에 다시 잡으면 그 자리에서
    let base = 0;
    if (isAnimating(el)) {
      base = currentTranslate(el, "x") + calW();
      stopAnim(el);
      el.style.transform = calFmt(base);
    }
    swipeRef.current = { x: t.clientX, y: t.clientY, lock: base ? "h" : null, base, hist: [[t.clientX, performance.now()]] };
  };
  const onCalTouchMove = (e) => {
    if (e.target.closest("[data-no-gesture]")) return;
    const s = swipeRef.current;
    if (s.lock === "x" || s.lock === "v") return;
    const t = e.touches[0];
    const dx = t.clientX - s.x,
      dy = t.clientY - s.y;
    if (s.lock === null) {
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
        s.lock = "h";
        s.x = t.clientX; // 잡힌 순간부터 1:1
      } else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > ACTIVATION_THRESHOLD) s.lock = "v";
    }
    if (s.lock === "h") {
      longPressActiveRef.current = false;
      clearTimeout(longPressTimerRef.current);
      s.dx = s.base + (t.clientX - s.x);
      s.hist.push([t.clientX, performance.now()]);
      if (s.hist.length > 6) s.hist.shift();
      const el = gridWrapRef.current;
      if (el) {
        el.style.transition = "none";
        el.style.transform = calFmt(s.dx);
      }
    }
  };
  const onCalTouchEnd = () => {
    const s = swipeRef.current;
    swipeRef.current = { x: 0, y: 0, lock: null };
    if (s.lock !== "h") return;
    const v = velocityOf(s.hist);
    const dx = s.dx ?? s.base ?? 0;
    const proj = dx + project(v);
    const dir = proj < -calW() * 0.5 ? 1 : proj > calW() * 0.5 ? -1 : 0;
    if (dir) slideMonth(dir, dx, v);
    else springTo(gridWrapRef.current, dx, 0, v, calFmt, { ...springOf(0.34, Math.abs(v) > 0.3 ? 0.82 : 1), onDone: calRest });
  };

  const V_SNAP_MS = 300,
    V_DIST_RATIO = 0.1,
    V_VELOCITY_THRESHOLD = 0.1,
    V_ACTIVATE = 12,
    V_DIR = 1.2;
  function rubberband(distance, limit) {
    const constant = 0.55;
    if (Math.abs(distance) < limit) return distance;
    const excess = Math.abs(distance) - limit,
      sign = Math.sign(distance);
    return (
      sign *
      (limit +
        (1 - Math.exp(-excess / (limit / constant))) * (limit / constant))
    );
  }

  const [dragYHome, setDragYHome] = useState(0);
  const [dragYRoute, setDragYRoute] = useState(0);
  const [snapYHome, setSnapYHome] = useState(false);
  const [snapYRoute, setSnapYRoute] = useState(false);
  const [altView, setAltView] = React.useState(false);
  const longPressTimer = React.useRef(null);
  const longPressActive = React.useRef(false);

  const handleTouchStart = React.useCallback(() => {
    if (selectedDepot === "문양" || selectedDepot === "경산") return;
    longPressActive.current = true;
    longPressTimer.current = setTimeout(() => {
      if (longPressActive.current) setAltView((v) => !v);
    }, 600);
  }, [selectedDepot]);
  const handleTouchEnd = React.useCallback(() => {
    longPressActive.current = false;
    clearTimeout(longPressTimer.current);
  }, []);

  React.useEffect(() => {
    setAltView(false);
  }, []);
  React.useEffect(() => {
    if (selectedTab === "route") setAltView(false);
  }, [selectedTab]);
  React.useEffect(() => {
    setAltView(false);
  }, [selectedDate]);
  React.useEffect(() => {
    setAltView(false);
  }, [routeTargetName, selectedDate]);

  const homeWrapRef = React.useRef(null);
  const homePanelRefs = [React.useRef(null), React.useRef(null)];
  const routeWrapRef = React.useRef(null);
  const routePanelRefs = [
    React.useRef(null),
    React.useRef(null),
    React.useRef(null),
    React.useRef(null),
  ];
  const [homeHeight, setHomeHeight] = useState(0);
  const [routeHeight, setRouteHeight] = useState(0);

  useLayoutEffect(() => {
    const el = homePanelRefs[homePage].current;
    if (!el) return;
    const measure = () =>
      setHomeHeight(el.offsetHeight || el.clientHeight || 0);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      try {
        ro.disconnect();
      } catch {}
      window.removeEventListener("resize", measure);
    };
  }, [
    homePage,
    selectedDate,
    currentTableText,
    holidaysText,
    nightDiaThreshold,
    myName,
    tempName,
  ]);

  useLayoutEffect(() => {
    const el = routePanelRefs[routePage].current;
    if (!el) return;
    const measure = () =>
      setRouteHeight(el.offsetHeight || el.clientHeight || 0);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      try {
        ro.disconnect();
      } catch {}
      window.removeEventListener("resize", measure);
    };
  }, [
    routePage,
    selectedDate,
    holidaysText,
    nightDiaThreshold,
    myName,
    routeTargetName,
  ]);

  function makeVerticalHandlers(kind) {
    const swipeRef = React.useRef({ x: 0, y: 0, lock: null });
    const lastMoveRef = React.useRef({ y: 0, t: 0 });
    const [pendingDir, setPendingDir] = React.useState(null);
    const onStart = (e) => {
      if (e.target.closest("[data-no-gesture]")) return;
      const t = e.touches[0];
      swipeRef.current = { x: t.clientX, y: t.clientY, lock: null };
      lastMoveRef.current = { y: t.clientY, t: performance.now() };
      if (kind === "home") setSnapYHome(false);
      else setSnapYRoute(false);
    };
    const onMove = (e) => {
      if (e.target.closest("[data-no-gesture]")) return;
      const t = e.touches[0];
      const dx = t.clientX - swipeRef.current.x,
        dy = t.clientY - swipeRef.current.y;
      if (swipeRef.current.lock === null) {
        if (Math.abs(dy) > Math.abs(dx) * V_DIR && Math.abs(dy) > V_ACTIVATE) {
          swipeRef.current.lock = "v";
          lockBodyScroll();
        } else if (
          Math.abs(dx) > Math.abs(dy) * V_DIR &&
          Math.abs(dx) > V_ACTIVATE
        )
          swipeRef.current.lock = "h";
      }
      if (swipeRef.current.lock !== "v") return;
      if (e.cancelable) e.preventDefault();
      const wrap = kind === "home" ? homeWrapRef.current : routeWrapRef.current;
      const page = kind === "home" ? homePage : routePage,
        MAX = kind === "home" ? 1 : 3;
      const wrapH = wrap?.offsetHeight || window.innerHeight * 0.6;
      const rb = rubberband(dy, wrapH);
      let bounded = rb;
      if (page <= 0) bounded = Math.min(0, rb);
      else if (page >= MAX) bounded = Math.max(0, rb);
      bounded = clamp(bounded, -wrapH, wrapH);
      if (kind === "home") setDragYHome(bounded);
      else setDragYRoute(bounded);
      lastMoveRef.current = { y: t.clientY, t: performance.now() };
    };
    const onEnd = (e) => {
      if (swipeRef.current.lock !== "v") {
        if (kind === "home") setDragYHome(0);
        else setDragYRoute(0);
        unlockBodyScroll();
        return;
      }
      const t = e.changedTouches[0];
      const dy = t.clientY - swipeRef.current.y;
      const now = performance.now(),
        dt = Math.max(1, now - lastMoveRef.current.t);
      const vy = (t.clientY - lastMoveRef.current.y) / dt;
      const wrap = kind === "home" ? homeWrapRef.current : routeWrapRef.current;
      const page = kind === "home" ? homePage : routePage,
        MAX = kind === "home" ? 1 : 3;
      const setDrag = kind === "home" ? setDragYHome : setDragYRoute,
        setSnap = kind === "home" ? setSnapYHome : setSnapYRoute;
      const height = wrap?.offsetHeight || window.innerHeight * 0.6;
      const passedDist = Math.abs(dy) > height * V_DIST_RATIO,
        fast = Math.abs(vy) > V_VELOCITY_THRESHOLD;
      const goNext = dy < 0 && (passedDist || fast),
        goPrev = dy > 0 && (passedDist || fast);
      setSnap(true);
      if (goNext && page < MAX) {
        setPendingDir("next");
        setDrag(-height);
      } else if (goPrev && page > 0) {
        setPendingDir("prev");
        setDrag(height);
      } else {
        setDrag(0);
        setTimeout(() => setSnap(false), V_SNAP_MS);
      }
      swipeRef.current = { x: 0, y: 0, lock: null };
    };
    const onTransitionEnd = () => {
      if (!pendingDir) return;
      if (kind === "home") {
        if (pendingDir === "next") setHomePage((p) => Math.min(p + 1, 1));
        else setHomePage((p) => Math.max(p - 1, 0));
        setDragYHome(0);
        setSnapYHome(false);
      } else {
        if (pendingDir === "next") setRoutePage((p) => Math.min(p + 1, 3));
        else setRoutePage((p) => Math.max(p - 1, 0));
        setDragYRoute(0);
        setSnapYRoute(false);
      }
      setPendingDir(null);
    };
    const onCancel = () => {
      if (kind === "home") {
        setDragYHome(0);
        setSnapYHome(false);
      } else {
        setDragYRoute(0);
        setSnapYRoute(false);
      }
      setPendingDir(null);
      unlockBodyScroll();
    };
    return { onStart, onMove, onEnd, onTransitionEnd, onCancel };
  }

  const vHome = makeVerticalHandlers("home");
  const vRoute = makeVerticalHandlers("route");
  const swipeHomeP1 = useDaySwipeHandlers();
  const swipeRosterP0 = useDaySwipeHandlers();
  const swipeHomeAll = useDaySwipeHandlers();
  const swipeRouteAll = useDaySwipeHandlers();
  const swipeRouteP0 = useDaySwipeHandlers();
  const swipeRouteP1 = useDaySwipeHandlers();
  const swipeRouteP2 = useDaySwipeHandlers();
  const swipeRouteP3 = useDaySwipeHandlers();

  async function onUpload(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const txt = await readTextFile(f);
    setTablesByDepot((prev) => ({ ...prev, [selectedDepot]: txt }));
    e.target.value = "";
  }

  async function resetAll() {
    if (
      !confirm(
        "모든 저장 데이터를 초기화할까요?\n(ZIP 파일, 설정, 일일 변경 등 모두 삭제)"
      )
    )
      return;

    // 1) localStorage 전체 비우기 (setupDone 포함)
    try {
      localStorage.clear();
    } catch {}

    // 2) IndexedDB 전체 삭제 (commonMap, zip blobs, zip handles 모두)
    try {
      await resetAllStorage();
    } catch (e) {
      console.warn("[resetAll] IDB 삭제 실패", e);
    }

    // 3) Cache Storage + Service Worker 정리
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {}
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {}

    // 4) 새로고침 — reload 이후 모든 state 가 기본값으로 다시 초기화되고
    //    SetupWizard 가 자동 표시됨 (commonMap 없음 + setupDone 없음).
    //    reload 전에 setState 는 의미 없으므로 호출하지 않음.
    try {
      window.location.reload();
    } catch {}
  }

  const isPortrait = usePortraitOnly();

  // ── ROUTE 공통 계산 ──
  const routeTarget = routeTargetName || myName;
  const routeRow = React.useMemo(
    () => rowAtDateForNameWithOverride(routeTarget, selectedDate),
    [
      routeTarget,
      selectedDate,
      selectedDepot,
      overridesByDepot, // 교번 override 적용/해제 반영
      commonMap, // 영구 변경(swap) 반영
      anchorDateStr, // anchor 이동 시 반영
      peopleRows,
      overrideTemplates,
      seatShift,
    ]
  );
  const routeT = React.useMemo(
    () => computeInOut(routeRow, selectedDate, holidaySet, nightDiaThreshold),
    [routeRow, selectedDate, holidaySet, nightDiaThreshold]
  );
  const routeCombo = routeT?.combo || "";
  const routeDia = routeRow?.dia ?? null;
  const routeIn = routeT.in,
    routeOut = routeT.out;
  const routeDiaLabel = routeRow?.dia == null ? "-" : String(routeRow.dia);
  const routeNote = `${routeT.combo}${routeT.isNight ? " (야간)" : ""}`;
  const iso = fmt(selectedDate);
  const wk = weekdaysKR[(selectedDate.getDay() + 6) % 7];
  const startHM = normalizeHM(routeIn),
    endHM = normalizeHM(routeOut);

  // ── 새 방식: commonMap 기반 파생값 ──
  const depotKey = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
  const currentCommonData = commonMap?.[depotKey] || null;
  const currentGyobunList = currentCommonData?.gyobun || DUTY_OPTIONS;
  // 근무자 편집 > 교번: 교번표 + "이 날짜만" 용 비번/휴/교육/휴가
  const personEditCodeList = React.useMemo(() => {
    const base = currentCommonData?.gyobun?.length
      ? currentCommonData.gyobun
      : DUTY_OPTIONS;
    return Array.from(new Set([...base, "비번", "휴", "교육", "휴가"]));
  }, [currentCommonData, DUTY_OPTIONS]);
  const currentPaths = currentCommonData?.paths || {};
  const routeCodeStr = tsvDiaToRouteCode(routeRow?.dia);

  // 각 교번을 "지금" 소유한 사람 맵 — PersonEditModal swap 미리보기용
  // (anchor=today, dd=0 이므로 names[i] 의 교번 = gyobun[i])
  // 각 교번을 "보고 있는 날짜에" 받는 사람 — PersonEditModal 교환 미리보기용
  const codeOwnerMap = React.useMemo(() => {
    const map = {};
    const names = currentCommonData?.names || [];
    const gyobun = currentCommonData?.gyobun || [];
    const len = Math.min(names.length, gyobun.length);
    if (!len) return map;
    const dd = diffDays(selectedDate, anchorDate);
    for (let c = 0; c < len; c++) {
      const code = gyobun[c];
      if (code) map[code] = names[mod(c - seatShift - dd, len)] || "";
    }
    return map;
  }, [currentCommonData, selectedDate, anchorDate, seatShift]);

  // 수정모드 셀 탭 → PersonEditModal 열기 (override 정보 함께 전달)
  function openPersonEditModal(name, row, opts = {}) {
    const iso = fmt(stripTime(new Date(selectedDate)));
    const hasTodayCode = !!overridesByDepot?.[selectedDepot]?.[iso]?.[name];
    const hasTodayName = !!nameOverridesByDepot?.[selectedDepot]?.[iso]?.[name];
    // row 는 override 적용된 상태 → base 를 따로 계산
    const baseRow = rowAtDateForName(name, selectedDate);
    const baseCode = tsvDiaToRouteCode(baseRow?.dia);
    // 현재 표시중인 교번(override 적용)
    const currentCode = tsvDiaToRouteCode(row?.dia);
    setPersonEditModal({
      open: true,
      initTab: opts.tab || null,
      initScope: opts.scope || null,
      oldName: name,
      oldCode: currentCode,
      baseName: name,
      baseCode,
      hasTodayCode,
      hasTodayName,
      curTimes: (() => {
        const t = computeInOut(row, selectedDate, holidaySet);
        return t.in && t.in !== "-" ? `출근 ${t.in} · 퇴근 ${t.out}${t.isNight ? "(다음날)" : ""}` : "";
      })(),
    });
  }

  const routeTargetPhone = React.useMemo(() => {
    const p =
      (peopleRows || []).find((r) => r.name === routeTarget)?.phone || "";
    return String(p).trim();
  }, [peopleRows, routeTarget]);

  // ───────────── v2 UI 상태·도우미 ─────────────
  const uiPrefs = useUiPrefs();
  const uiFs = Number(uiPrefs.fs) || 1;
  const [whoSheet, setWhoSheet] = useState(false);
  const [rosterSearch, setRosterSearch] = useState(null);
  const [vp, setVp] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 390,
    h: typeof window !== "undefined" ? window.innerHeight : 844,
  }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  const vpW = vp.w,
    vpH = vp.h;
  const calAreaRef = React.useRef(null);
  const [calAreaH, setCalAreaH] = useState(0);
  const [topMax, setTopMax] = useState(0);
  const topRO = React.useRef(null);
  // 홈 위 카드 칸: 지금까지 본 가장 큰 높이로 고정 (날짜 바꿔도 달력 칸 그대로)
  const topSlotRef = React.useCallback((el) => {
    topRO.current?.disconnect();
    topRO.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      setTopMax((m) => (h > m ? h : m));
    });
    ro.observe(el);
    topRO.current = ro;
  }, []);
  useEffect(() => {
    const reset = () => setTopMax(0);
    window.addEventListener("resize", reset);
    window.addEventListener("nx-fold", reset); // 다음 할 일 접기·펼치기
    return () => {
      window.removeEventListener("resize", reset);
      window.removeEventListener("nx-fold", reset);
    };
  }, []);
  const [shuttleOpen, setShuttleOpen] = useState(false);
  useLayoutEffect(() => {
    const el = calAreaRef.current;
    if (!el) return;
    const m = () => setCalAreaH(el.clientHeight || 0);
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, [selectedTab, showSetupWizard]);
  // 실제 보이는 화면 높이 → CSS 변수 (아이폰 홈화면 앱에서 100dvh 가 상태바만큼 어긋나는 문제 방지)
  useLayoutEffect(() => {
    const set = () => {
      const ae = document.activeElement;
      const typing = ae && /^(input|textarea)$/i.test(ae.tagName || "") && ae.type !== "date" && ae.type !== "month";
      if (typing) return; // 키보드 올라와도 화면 높이는 그대로
      document.documentElement.style.setProperty("--app-h", `${window.innerHeight}px`);
    };
    set();
    window.addEventListener("resize", set);
    window.addEventListener("orientationchange", set);
    const t = setTimeout(set, 400);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", set);
      window.removeEventListener("orientationchange", set);
    };
  }, []);
  // 각 화면 높이 = 탭바 실제 위치 바로 위까지
  //  (아이폰 홈화면 앱은 innerHeight·100dvh 가 실제 보이는 영역과 달라서 계산 대신 직접 잼)
  const fitScreens = React.useCallback(() => {
    const nav = tabbarRef.current;
    if (!nav || !nav.isConnected) return;
    const tbTop = nav.getBoundingClientRect().top;
    if (!(tbTop > 100)) return;
    let changed = false;
    // 위아래 넘기기 판은 통째로 맞춤 (안쪽 화면은 판 높이를 따라감)
    document.querySelectorAll(".ui-vpager").forEach((el) => {
      const top = el.getBoundingClientRect().top;
      const h = Math.max(220, Math.floor(tbTop - top));
      if (el.style.height !== `${h}px`) {
        el.style.height = `${h}px`;
        changed = true;
      }
    });
    document.querySelectorAll(".ui-screen, .ui-scroll").forEach((el) => {
      if (el.closest(".ui-vpage")) return;
      const top = el.getBoundingClientRect().top;
      const h = Math.max(220, Math.floor(tbTop - top - 2));
      if (el.style.height !== `${h}px`) {
        el.style.height = `${h}px`;
        changed = true;
      }
    });
    // 전체 교번 칸 크기 다시 맞춤
    if (changed) window.dispatchEvent(new Event("ui-refit"));
  }, []);
  useLayoutEffect(() => {
    fitScreens();
    const r = requestAnimationFrame(fitScreens);
    const t1 = setTimeout(fitScreens, 120);
    const t2 = setTimeout(fitScreens, 450);
    return () => {
      cancelAnimationFrame(r);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [selectedTab, showSetupWizard, rosterEditMode, fitScreens]);
  useEffect(() => {
    const on = () => {
      fitScreens();
      setTimeout(fitScreens, 300);
    };
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    window.visualViewport?.addEventListener("resize", on);
    document.addEventListener("visibilitychange", on);
    let ro = null;
    const t = setTimeout(() => {
      if (tabbarRef.current) {
        ro = new ResizeObserver(on);
        ro.observe(tabbarRef.current);
      }
      on();
    }, 50);
    return () => {
      clearTimeout(t);
      ro?.disconnect();
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
      window.visualViewport?.removeEventListener("resize", on);
      document.removeEventListener("visibilitychange", on);
    };
  }, [fitScreens]);
  // 하단 탭바 실제 높이 → CSS 변수 (화면 높이 계산용)
  useLayoutEffect(() => {
    const el = tabbarRef.current;
    if (!el) return;
    const m = () =>
      document.documentElement.style.setProperty("--tabbar-h", `${el.offsetHeight || 64}px`);
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 쉬는 날 표시: 비번이면 전날 야간 퇴근 시각까지
  function offLabel(row, date, person) {
    const k = dayKindOf(row, date);
    if (k === "hol") return "휴무";
    if (k === "etc") return String(row?.dia || "");
    try {
      const y = addDaysSafe(date, -1);
      const yr = rowAtDateForNameWithOverride(person, y);
      const yt = computeInOut(yr, y, holidaySet);
      if (yt.isNight && yt.out && yt.out !== "-") return `비번 · 퇴근 ${yt.out}`;
    } catch {}
    return "비번";
  }
  // 근무 종류: day / night / dae / off(비번) / hol(휴무) / etc(교육·휴가 등)
  function dayKindOf(row, date) {
    const d = row?.dia;
    if (d == null || d === "") return "off";
    if (typeof d === "string") {
      const c = d.replace(/\s/g, "");
      if (c === "교육" || c === "휴가") return "etc";
      if (c.startsWith("휴")) return "hol";
      if (c.endsWith("~") || c === "비번" || c === "비") return "off";
    }
    const t = computeInOut(row, date, holidaySet);
    if (t.isNight) return "night";
    if (typeof d === "string" && /^대/.test(d)) return "dae";
    if (typeof d === "string" && !/^\d/.test(d) && d !== "주") return "etc";
    return "day";
  }
  // 교번 코드(13d, 32~, 휴3, 대6, 13D …) 종류 — 근무시간표로 야간 판정
  const codeKind = React.useCallback(
    (code) => {
      const s0 = String(code || "").trim();
      const low = s0.toLowerCase();
      if (!s0) return "off";
      if (s0 === "휴가" || s0 === "교육") return "etc";
      if (/^휴/.test(s0)) return "hol";
      if (/~$/.test(s0) || s0 === "비번" || s0 === "비") return "off";
      const key = /^\d+$/.test(low) ? low + "d" : low;
      const wt = String(currentCommonData?.worktime?.nor?.[key] || currentCommonData?.next?.common?.worktime?.nor?.[key] || "").replace(/\s/g, "");
      if (wt && wt !== "----") {
        const [a, b] = wt.split("-");
        if (a && !b) return "night";
      }
      if (s0 === "야") return "night";
      if (/^대/.test(s0)) return "dae";
      return "day";
    },
    [currentCommonData]
  );

  // 되돌리기용 — 바꾸기 직전 상태를 통째로 기억
  function snapshotForUndo() {
    const snap = {
      commonMap,
      tablesByDepot,
      overridesByDepot,
      nameOverridesByDepot,
      myNameMap,
      routeTargetName,
      highlightMap,
    };
    return () => {
      setCommonMap(snap.commonMap);
      setTablesByDepot(snap.tablesByDepot);
      setOverridesByDepot(snap.overridesByDepot);
      setNameOverridesByDepot(snap.nameOverridesByDepot);
      setMyNameMap(snap.myNameMap);
      setRouteTargetName(snap.routeTargetName);
      setHighlightMap(snap.highlightMap);
      if (snap.commonMap) saveCommonDataToDB(snap.commonMap).catch(onSaveFail);
      setTimeout(() => toast("되돌렸어요"), 50);
    };
  }

  // 전체 탭 칸 목록
  const toRosterEntries = (src, q = "", date = selectedDate) =>
    src
      .map(({ name, row }) => ({
        name,
        row,
        label:
          row?.dia == null
            ? "-"
            : typeof row.dia === "number"
            ? `${row.dia}D`
            : String(row.dia).replace(/\s+/g, ""),
        kind: dayKindOf(row, date),
        shownName: displayName(name, date),
        overridden: hasOverride(selectedDepot, date, name),
        nameOv: hasNameOverride(selectedDepot, date, name),
      }))
      .filter((e) => !q || e.name.includes(q) || String(e.shownName).includes(q));
  const rosterEntries = (() => {
    if (selectedTab !== "roster") return [];
    const src =
      orderMode === "dia"
        ? diaGridRows
        : orderMode === "name"
        ? nameGridRows
        : rosterBySeqAt(selectedDate);
    return toRosterEntries(src, String(rosterSearch || "").replace(/\s+/g, ""));
  })();
  // 행로 "전체" · 홈에서 위로 밀면 나오는 그날 전체 교번 (DIA 순)
  const lastRoutePageRef = React.useRef(0);
  useEffect(() => {
    if (routePage !== 3) lastRoutePageRef.current = routePage;
  }, [routePage]);
  const onRoutePager = React.useCallback((p) => setRoutePage(p === 1 ? 3 : lastRoutePageRef.current), []);
  // 위로 밀기 시작할 때부터 내용이 같이 올라오도록 홈·행로에선 늘 만들어 둠 (정렬은 전체 탭과 같이)
  const dayRosterEntries =
    selectedTab === "route" || selectedTab === "home"
      ? toRosterEntries(orderMode === "dia" ? diaGridRows : orderMode === "name" ? nameGridRows : rosterBySeqAt(selectedDate))
      : [];
  // 전날·다음날 (손가락 따라 같이 보이게)
  const rowsByOrder = (date) =>
    orderMode === "dia"
      ? buildDiaGridRows(date)
      : orderMode === "name"
      ? [...rosterAt(date)].sort((a, b) => String(a.name).localeCompare(String(b.name), "ko"))
      : rosterBySeqAt(date);
  const needNb = selectedTab === "route" || selectedTab === "home" || selectedTab === "roster";
  const dPrev = React.useMemo(() => addDaysSafe(selectedDate, -1), [selectedDate]);
  const dNext = React.useMemo(() => addDaysSafe(selectedDate, 1), [selectedDate]);
  const nbQ = selectedTab === "roster" ? String(rosterSearch || "").replace(/\s+/g, "") : "";
  const prevEntries = needNb ? toRosterEntries(rowsByOrder(dPrev), nbQ, dPrev) : [];
  const nextEntries = needNb ? toRosterEntries(rowsByOrder(dNext), nbQ, dNext) : [];
  const allOrderSeg = (
    <div className="ui-seg ui-vseg" role="tablist" aria-label="정렬" data-no-gesture style={{ "--i": ["person", "dia", "name"].indexOf(orderMode), "--n": 3 }}>
      {[
        ["person", "순번"],
        ["dia", "DIA"],
        ["name", "이름"],
      ].map(([k, t]) => (
        <button key={k} role="tab" aria-selected={orderMode === k} onClick={() => setOrderMode(k)}>
          {t}
        </button>
      ))}
    </div>
  );

  const myRowToday = myName ? rowAtDateForNameWithOverride(myName, today) : null;
  const { parsedByDepot: packsForHome, rowAtDateFor: rowForHome } = useDepotPacks({ tablesByDepot, commonMap, anchorDateByDepot, overridesByDepot });
  const homePhoneOf = React.useCallback(
    (name, depot) => {
      const common = commonMap?.[DEPOT_TO_ZIP_KEY[depot] || depot];
      const i = (common?.names || []).indexOf(name);
      return String((i >= 0 && common?.phones?.[i]) || "").trim();
    },
    [commonMap]
  );
  const crewToday = useCrewToday({ parsedByDepot: packsForHome, rowAtDateFor: rowForHome, computeInOut, holidaySet, date: today });
  const nextUpData = useNextUp({
    depot: selectedDepot,
    row: myRowToday,
    inOut: myRowToday ? computeInOut(myRowToday, today, holidaySet) : null,
    holidaySet,
    crew: crewToday,
    me: `${selectedDepot}::${myName}`,
  });
  // 행로 탭: 보고 있는 사람이 지금 어디 있는지 (오늘일 때만)
  const routeLive = useRouteLive({
    depot: selectedDepot,
    name: routeTarget,
    row: fmt(selectedDate) === fmt(today) ? routeRow : null,
    date: today,
    computeInOut,
    holidaySet,
    crew: crewToday,
  });
  return (
    <div className="app-shell">
      {!isPortrait && <LandscapeOverlay />}
      <div
        aria-hidden={!isPortrait}
        inert={!isPortrait ? "" : undefined}
        ref={appRef}
        className="max-w-7xl mx-auto relative pb-0 app-root-h"
        style={{
          overflowY: "hidden",
          overflowX: "hidden",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          touchAction: selectedTab === "compare" ? "pan-y" : "manipulation",
          // compare 탭에서 아래 탭바에 가려지지 않도록 하단 패딩
          paddingBottom: undefined,
        }}
      >
        {/* 홈 탭 — 오늘 카드 + 화면 높이에 맞춘 달력 */}
        {selectedTab === "home" && (
          <VPager page={homePage} onPage={setHomePage} first={
          <div className="ui-screen" ref={homeWrapRef}>
            <div className="ui-between" style={{ height: 40 }}>
              <h1 className="ui-h1">
                {today.getMonth() + 1}월 {today.getDate()}일{" "}
                {/* 요일 색: 토 파랑 · 일·공휴일 빨강 · 평일은 회색 */}
                <span
                  className={today.getDay() === 0 || holidaySet.has(fmt(today)) ? "wd-sun" : today.getDay() === 6 ? "wd-sat" : "ui-muted"}
                  style={{ fontWeight: 600 }}
                >
                  {["일", "월", "화", "수", "목", "금", "토"][today.getDay()]}요일
                  {holidaySet.has(fmt(today)) && today.getDay() !== 0 ? <small style={{ fontSize: "0.72em", marginLeft: 2 }}>(공)</small> : null}
                </span>
              </h1>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button className="ui-iconbtn sh-open" aria-label="셔틀" onClick={() => setShuttleOpen(true)}>
                  <BusIcon size={19} />
                </button>
                <button className="ui-pill" onClick={() => setWhoSheet("home")}>
                  {selectedDepot} · {tempName || myName || "이름 선택"}
                  <ChevronDown size={15} />
                </button>
              </div>
            </div>
            {/* 위 카드 칸 높이 고정: 날짜를 바꿔 카드가 달라져도 달력 칸 크기 그대로 */}
            <div ref={topSlotRef} className="ui-topslot" style={{ minHeight: topMax || undefined }}>
            {(() => {
              const person = tempName || myName;
              const d0 = calHasSelection ? selectedDate : today;
              const info = (d) => {
                const r = rowAtDateForNameWithOverride(person, d);
                const t = computeInOut(r, d, holidaySet);
                const label = r?.dia == null ? "-" : typeof r.dia === "number" ? `${r.dia}D` : String(r.dia);
                return { r, t, label, kind: dayKindOf(r, d) };
              };
              const a = info(d0);
              if (nextUpData && fmt(d0) === fmt(today) && (!person || person === myName))
                return (
                  <NextUp
                    data={nextUpData}
                    dia={a.label}
                    outTime={a.t.out}
                    night={a.t.isNight}
                    kind={a.kind}
                    onOpen={() => setSelectedTab("live")}
                    phoneOf={homePhoneOf}
                  />
                );
              const n1 = addDaysSafe(d0, 1),
                n2 = addDaysSafe(d0, 2);
              const b = info(n1),
                c = info(n2);
              const isT = fmt(d0) === fmt(today);
              const off = a.kind === "off" || a.kind === "hol" || a.kind === "etc";
              const wkd = ["일", "월", "화", "수", "목", "금", "토"];
              const mini = (x, d, lbl) => (
                <>
                  {lbl} <b className={"k-" + x.kind}>{x.label}</b>
                  {x.t.in && x.t.in !== "-" ? ` ${x.t.in}` : ""}
                </>
              );
              return (
                <button
                  className={"ui-today glow-" + a.kind}
                  onClick={() => {
                    setRouteTargetName(tempName || "");
                    triggerRouteTransition();
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="ui-sub" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      {isT ? "오늘" : krDate(d0)}
                      {person && person !== myName ? ` · ${person}` : ""}
                      <span className="ui-badge" style={{ background: "transparent", padding: 0 }}>
                        {a.t.isNight ? "야간" : off ? "" : a.t.combo === "토" ? "토요일" : a.t.combo === "휴" ? "휴일" : "평일"}
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "flex-end", gap: 14, whiteSpace: "nowrap", margin: "2px 0 4px" }}>
                      <span className={"big k-" + a.kind}>{a.label}</span>
                      {!off && a.t.in !== "-" ? (
                        <div className="ui-tt">
                          <div>
                            <small>출근</small>
                            <b>{a.t.in}</b>
                          </div>
                          <div>
                            <small>퇴근</small>
                            <b>
                              {a.t.out}
                              {a.t.isNight && <i>다음날</i>}
                            </b>
                          </div>
                        </div>
                      ) : (
                        <span className="time ui-muted" style={{ fontSize: "calc(17px * var(--ui-fs, 1))" }}>{offLabel(a.r, d0, person)}</span>
                      )}
                    </div>
                    <div className="ui-sub" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 500 }}>
                      {mini(b, n1, isT ? "내일" : wkd[n1.getDay()])} · {mini(c, n2, isT ? "모레" : wkd[n2.getDay()])}
                    </div>
                  </div>
                  <div className="go">
                    <span>
                      <MapIcon size={20} />
                    </span>
                    행로표
                  </div>
                </button>
              );
            })()}
            </div>
            <div className="ui-between" style={{ marginTop: 6, height: 38 }}>
              <div className="ui-row" style={{ gap: 0 }}>
                <button className="ui-iconbtn" style={{ border: 0, boxShadow: "none", background: "transparent" }} aria-label="이전 달" onClick={() => slideMonth(-1)}>
                  <ChevronLeft size={19} />
                </button>
                <label style={{ position: "relative", fontSize: "calc(17px * var(--ui-fs, 1))", fontWeight: 800 }}>
                  {selectedDate.getFullYear()}년 {selectedDate.getMonth() + 1}월
                  <input
                    type="month"
                    aria-label="달 고르기"
                    style={{ position: "absolute", inset: 0, opacity: 0, width: "100%" }}
                    value={`${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}`}
                    onChange={(e) => {
                      const [y, m] = String(e.target.value || "").split("-").map(Number);
                      if (!y || !m) return;
                      setSelectedDate(stripTime(new Date(y, m - 1, 1)));
                      setCalHasSelection(false);
                    }}
                  />
                </label>
                <button className="ui-iconbtn" style={{ border: 0, boxShadow: "none", background: "transparent" }} aria-label="다음 달" onClick={() => slideMonth(1)}>
                  <ChevronRight size={19} />
                </button>
              </div>
              {fmt(selectedDate).slice(0, 7) !== fmt(today).slice(0, 7) || !calHasSelection ? (
                <button
                  className="db-go"
                  style={{ height: 30, border: 0, padding: "0 11px 0 9px" }}
                  onClick={() => {
                    setSelectedDate(today);
                    setCalHasSelection(true);
                    lastClickedRef.current = fmt(today);
                  }}
                >
                  <CornerUpLeft size={13} strokeWidth={2.6} />
                  오늘로
                </button>
              ) : (
                <div className="ui-row ui-sub" style={{ gap: 8, fontSize: "calc(11px * var(--ui-fs, 1))" }}>
                  <span><i style={{ display: "inline-block", width: 7, height: 7, borderRadius: 4, background: "var(--dia-day)", marginRight: 3 }} />주간</span>
                  <span><i style={{ display: "inline-block", width: 7, height: 7, borderRadius: 4, background: "var(--dia-night)", marginRight: 3 }} />야간</span>
                  <span><i style={{ display: "inline-block", width: 7, height: 7, borderRadius: 4, background: "var(--dia-dae)", marginRight: 3 }} />대기</span>
                </div>
              )}
            </div>
            <div className="ui-cal-head">
              {["일", "월", "화", "수", "목", "금", "토"].map((w, i) => (
                <div key={w} className={i === 0 ? "ui-sun" : i === 6 ? "ui-sat" : ""} style={{ padding: "2px 0" }}>
                  {w}
                </div>
              ))}
            </div>
            <div className="ui-cal-area" ref={calAreaRef} onTouchStart={onCalTouchStart} onTouchMove={onCalTouchMove} onTouchEnd={onCalTouchEnd}>
              <div
                ref={setGridWrap}
                style={{ display: "flex", width: "300%", height: "100%", willChange: "transform" }}
              >
                {[-1, 0, 1].map((offset) => {
                  const monthDate = addMonthsSafe(selectedDate, offset);
                  const all = monthGridSunday(monthDate);
                  const mIdx = monthDate.getMonth();
                  let last = 0;
                  all.forEach((d, i) => {
                    if (d.getMonth() === mIdx) last = i;
                  });
                  const rows = Math.floor(last / 7) + 1;
                  const cells = all.slice(0, rows * 7);
                  const cellH = calAreaH ? (calAreaH - (rows - 1) * 5 - 4) / rows : 80;
                  const showIn = cellH >= 44 * uiFs;
                  const showOut = cellH >= 56 * uiFs;
                  const tight = cellH < 80 * uiFs;
                  const activeName = tempName || myName;
                  return (
                    <div
                      key={offset}
                      className="ui-cal-month"
                      style={{ width: "calc(100% / 3)", gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
                    >
                      {offset !== 0 && Math.abs(offset) === 1 && false}
                      {cells.map((d, i) => {
                        const isoD = fmt(d);
                        const isToday = isoD === todayISO;
                        const isSel = calHasSelection && isoD === fmt(selectedDate) && !isToday;
                        const isOut = d.getMonth() !== mIdx;
                        const row = rowAtDateForNameWithOverride(activeName, d);
                        const t = computeInOut(row, d, holidaySet);
                        const k = dayKindOf(row, d);
                        const lab = row?.dia == null ? "" : typeof row.dia === "number" ? `${row.dia}D` : String(row.dia);
                        const dt = getDayType(d, holidaySet);
                        const work = !(k === "off" || k === "hol" || k === "etc") && t.in && t.in !== "-";
                        const isRest = /^휴/.test(lab) || /~$/.test(lab); // 휴·비번은 가운데
                        return (
                          <button
                            key={i}
                            className={"ui-cell" + (isOut ? " out" : "") + (isToday ? " today" : "") + (isSel ? " sel" : "") + (cellH >= 88 * uiFs ? " roomy" : "") + (tight && showOut ? " tight" : "")}
                            onTouchStart={() => {
                              longPressDidFireRef.current = false;
                              longPressActiveRef.current = true;
                              clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = setTimeout(() => {
                                if (!longPressActiveRef.current) return;
                                longPressDidFireRef.current = true;
                                const person = (tempName || myName || "").trim();
                                if (!person) return;
                                try {
                                  navigator.vibrate?.(12);
                                } catch {}
                                setDutyModal({ open: true, date: stripTime(d), name: person });
                              }, LONG_MS);
                            }}
                            onTouchMove={() => {
                              longPressActiveRef.current = false;
                              clearTimeout(longPressTimerRef.current);
                            }}
                            onTouchEnd={() => {
                              clearTimeout(longPressTimerRef.current);
                              longPressActiveRef.current = false;
                            }}
                            onContextMenu={(e) => e.preventDefault()}
                            onClick={() => {
                              if (longPressDidFireRef.current) {
                                longPressDidFireRef.current = false;
                                return;
                              }
                              const iso2 = fmt(d);
                              if (lastClickedRef.current === iso2 && calHasSelection) {
                                setRouteTargetName(tempName || "");
                                setRoutePage(0);
                                setSelectedTab("route");
                              } else {
                                setSelectedDate(stripTime(d));
                                lastClickedRef.current = iso2;
                                setCalHasSelection(true);
                              }
                            }}
                            aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일 ${lab} ${work ? t.in + " " + t.out : ""}`}
                          >
                            {row && hasOverride(selectedDepot, d, activeName) && <span className="dot" />}
                            <span className={"d " + (dt === "휴" ? "ui-sun" : dt === "토" ? "ui-sat" : "")} style={isToday ? { color: "var(--accent)" } : undefined}>
                              {d.getDate()}
                            </span>
                            {/* 날짜 숫자 높이 통일: 모든 칸 줄 수를 같게 (빈 줄은 안 보이게 자리만) · 휴만 가운데 */}
                            <span className={"dia k-" + k + (isRest ? " ph" : "")}>{lab || "\u00a0"}</span>
                            {showIn && <span className={"t" + (work ? "" : " ph")}>{work ? t.in : "00:00"}</span>}
                            {showOut && <span className={"t t2" + (work ? "" : " ph")}>{work ? t.out : "00:00"}</span>}
                            {isRest && <span className={"dia rest-mid k-" + k}>{lab}</span>}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
            {vpH >= 700 && (
              <div className="ui-muted" style={{ fontSize: "calc(11.5px * var(--ui-fs, 1))", textAlign: "center", marginTop: 5 }}>
                누르면 그날 근무 · 꾹 눌러 변경 · 좌우로 달 · 위로 밀면 전체
              </div>
            )}
          </div>}
          second={
            <>
              <div className="ui-vtop2" data-no-gesture>
                <DateBar
                  date={selectedDate}
                  today={today}
                  holidaySet={holidaySet}
                  onPrev={goPrevDay}
                  onNext={goNextDay}
                  onPick={(d) => setSelectedDate(stripTime(d))}
                  onToday={() => setSelectedDate(today)}
                />
              </div>
              {allOrderSeg}
              {(() => {
                const tapH = (e) => {
                  setRouteTargetName(e.name === myName ? "" : e.name);
                  setRoutePage(0);
                  setHomePage(0);
                  setSelectedTab("route");
                };
                const mk = (ents, k) => (
                  <RosterBoard key={k} entries={ents} grouped={orderMode === "dia"} bySurname={orderMode === "name"} myName={myName} highlightMap={highlightMap} onTap={tapH} onLong={(e) => setPaSheet({ open: true, name: e.name, row: e.row, label: e.label, kind: e.kind, date: stripTime(new Date(selectedDate)) })} />
                );
                return (
                  <DayCarousel
                    dayKey={fmt(selectedDate)}
                    onPrev={goPrevDay}
                    onNext={goNextDay}
                    prev={mk(prevEntries, "hp")}
                    cur={mk(dayRosterEntries, "hr")}
                    next={mk(nextEntries, "hn")}
                  />
                );
              })()}
            </>
          } />
        )}

        {/* 전체 탭 — 75명 한 화면, 주·야·비번·휴 묶음 */}
        {selectedTab === "roster" && (
          <div className={"ui-scroll" + (vpH < 800 ? " ui-short" : "")}>
            {(() => {
              const short = vpH < 800;
              const narrow = vpW < 350;
              const seg = (
                <div className="ui-seg" role="tablist" aria-label="정렬" style={{ ...(short ? { flex: "none" } : { marginTop: 8 }), "--i": ["person", "dia", "name"].indexOf(orderMode), "--n": 3 }}>
                  {[
                    ["person", "순번"],
                    ["dia", "DIA"],
                    ["name", "이름"],
                  ].map(([k, t]) => (
                    <button key={k} role="tab" aria-selected={orderMode === k} onClick={() => setOrderMode(k)}>
                      {t}
                    </button>
                  ))}
                </div>
              );
              const depotPill = (
                <label className="ui-pill" style={{ position: "relative", height: 32, padding: "0 8px 0 10px", flex: "none" }}>
                  {selectedDepot}
                  <ChevronDown size={14} />
                  <select
                    aria-label="소속"
                    value={selectedDepot}
                    style={{ position: "absolute", inset: 0, opacity: 0 }}
                    onChange={(e) => {
                      setSelectedDepot(e.target.value);
                      setHomeDepot(e.target.value);
                    }}
                  >
                    {DEPOTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
              );
              return (
                <>
                  {rosterEditMode ? (
                    <div className="ui-between" style={{ height: 40 }}>
                      <h1 className="ui-h1">전체 교번 수정</h1>
                      <button className="ui-pill warn" onClick={() => setRosterEditMode(false)}>
                        <Check size={16} strokeWidth={2.6} />
                        완료
                      </button>
                    </div>
                  ) : (
                    <div className="ui-row" style={{ height: 40 }}>
                      <h1 className="ui-h1" style={{ flex: "none" }}>
                        {short ? "전체" : "전체 교번"}
                      </h1>
                      {depotPill}
                      <div style={{ flex: 1 }} />
                      {short && seg}
                      {!(short && narrow) && (
                        <button className="ui-iconbtn" aria-label="이름 검색" onClick={() => setRosterSearch((v) => (v == null ? "" : null))}>
                          <Search size={17} />
                        </button>
                      )}
                      {short ? (
                        <button className="ui-iconbtn" aria-label="수정" onClick={() => setRosterEditMode(true)}>
                          <Pencil size={16} />
                        </button>
                      ) : (
                        <button className="ui-pill" onClick={() => setRosterEditMode(true)}>
                          <Pencil size={15} />
                          수정
                        </button>
                      )}
                    </div>
                  )}
                  <div style={{ marginTop: 8 }}>
                    <DateBar
                      date={selectedDate}
                      today={today}
                      holidaySet={holidaySet}
                      onPrev={goPrevDay}
                      onNext={goNextDay}
                      onPick={(d) => setSelectedDate(stripTime(d))}
                      onToday={() => setSelectedDate(today)}
                    />
                  </div>
                  {rosterEditMode ? (
                    <div className="ui-editbar">
                      <Pencil size={15} />
                      바꿀 사람을 누르세요
                    </div>
                  ) : (
                    !short && seg
                  )}
                  {rosterSearch != null && !rosterEditMode && (
                    <div className="ui-search">
                      <Search size={17} />
                      <input autoFocus placeholder="이름 검색" value={rosterSearch} onChange={(e) => setRosterSearch(e.target.value)} />
                      <button className="ui-pill" style={{ height: 30, border: 0, boxShadow: "none" }} onClick={() => setRosterSearch(null)}>
                        닫기
                      </button>
                    </div>
                  )}
                  {(() => {
                    const tapA = (e, ev) => {
                      if (rosterEditMode) {
                        // 꾹 누르기와 같은 메뉴 (이날만 / 맞바꾸기 / 자리 옮기기 / 이름)
                        setPaSheet({ open: true, name: e.name, row: e.row, label: e.label, kind: e.kind, date: stripTime(new Date(selectedDate)) });
                        return;
                      }
                      const btn = ev?.currentTarget;
                      try {
                        btn?.animate(
                          [
                            { transform: "scale(1)", filter: "brightness(1)" },
                            { transform: "scale(1.12)", filter: "brightness(1.35)", boxShadow: "0 0 18px rgba(10,132,255,0.55)" },
                            { transform: "scale(1)", filter: "brightness(1)" },
                          ],
                          { duration: 260, easing: "cubic-bezier(0.22,1,0.36,1)" }
                        );
                      } catch {}
                      setTimeout(() => {
                        setRouteTargetName(e.name === myName ? "" : e.name);
                        triggerRouteTransition();
                      }, 120);
                    };
                    const mk = (ents, k) => (
                      <RosterBoard
                        key={k}
                        entries={ents}
                        grouped={orderMode === "dia"}
                        bySurname={orderMode === "name"}
                        editMode={rosterEditMode}
                        myName={myName}
                        highlightMap={highlightMap}
                        short={short}
                        onTap={tapA}
                        onLong={(e) => setPaSheet({ open: true, name: e.name, row: e.row, label: e.label, kind: e.kind, date: stripTime(new Date(selectedDate)) })}
                      />
                    );
                    return (
                      <DayCarousel
                        dayKey={fmt(selectedDate)}
                        onPrev={goPrevDay}
                        onNext={goNextDay}
                        prev={mk(prevEntries, "rbp")}
                        cur={mk(rosterEntries, "rb")}
                        next={mk(nextEntries, "rbn")}
                      />
                    );
                  })()}
                  {rosterEditMode && (
                    <div className="ui-muted" style={{ fontSize: "calc(11.5px * var(--ui-fs, 1))", textAlign: "center", margin: "10px 0 4px" }}>
                      칸을 누르면 교번·이름을 바꿀 수 있어요
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* 행로 탭 — 행로표 / 출근 알람 / 중간 알람 */}
        {selectedTab === "route" && (
          <VPager page={routePage === 3 ? 1 : 0} onPage={onRoutePager} first={
          <div className="ui-scroll" ref={routeWrapRef}>
            <div className="ui-seg" role="tablist" style={{ "--i": [0, 3, 1, 2].indexOf(routePage), "--n": 4 }}>
              {[
                ["행로표", 0],
                ["전체", 3],
                ["출근 알람", 1],
                ["중간 알람", 2],
              ].map(([t, i]) => (
                <button key={t} role="tab" aria-selected={routePage === i} onClick={() => setRoutePage(i)}>
                  {t}
                </button>
              ))}
            </div>
            {(() => {
              const k = dayKindOf(routeRow, selectedDate);
              const off = k === "off" || k === "hol" || k === "etc";
              const isT = fmt(selectedDate) === fmt(today);
              return (
                <>
                <div className="ui-rcard rc3">
                  <div className="ui-rtop">
                    <div className="ui-rdate">
                      <button className="ui-ghostbtn" aria-label="이전 날" onClick={goPrevDay}>
                        <ChevronLeft size={18} />
                      </button>
                      <label className={"d" + (isT ? " is-today" : "")}>
                        <DateText date={selectedDate} today={today} holidaySet={holidaySet} />
                        <input
                          type="date"
                          aria-label="날짜 고르기"
                          value={fmt(selectedDate)}
                          onChange={(e) => {
                            const d = parseYMD(e.target.value);
                            if (d) setSelectedDate(d);
                          }}
                        />
                      </label>
                      <button className="ui-ghostbtn" aria-label="다음 날" onClick={goNextDay}>
                        <ChevronRight size={18} />
                      </button>
                    </div>
                    <div className="ui-row" style={{ gap: 4 }}>
                      {routeTargetPhone ? (
                        <a className="ui-ghostbtn" aria-label={`${routeTarget}에게 전화`} href={`tel:${String(routeTargetPhone).replace(/[^0-9+]/g, "")}`}>
                          <Phone size={16} />
                        </a>
                      ) : null}
                      <button className="ui-pill" style={{ height: 30, padding: "0 7px 0 10px" }} onClick={() => setWhoSheet("route")}>
                        <span style={{ maxWidth: 86, overflow: "hidden", textOverflow: "ellipsis" }}>{routeTarget || "이름"}</span>
                        <ChevronDown size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="ui-rinfo3">
                    <b className={"dia k-" + k}>{routeDiaLabel === "-" ? "-" : typeof routeRow?.dia === "number" ? `${routeRow.dia}D` : routeDiaLabel}</b>
                    {!off && (
                      <span className="ui-badge" style={{ background: "var(--card-inner)", color: "var(--text-sub)" }}>
                        {routeT.isNight ? "야간" : routeT.combo === "평" ? "평일" : routeT.combo === "토" ? "토요일" : "휴일"}
                      </span>
                    )}
                    <span style={{ flex: 1 }} />
                    {off ? (
                      <span className="ui-muted" style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                        {offLabel(routeRow, selectedDate, routeTarget)}
                      </span>
                    ) : (
                      <span className="tt">
                        <small>출근</small>
                        <b>{routeIn}</b>
                        <small>퇴근</small>
                        <b>
                          {routeOut}
                          {routeT.isNight && <i>다음날</i>}
                        </b>
                      </span>
                    )}
                  </div>
                  {isT && !off && routeLive && (
                    <button
                      type="button"
                      className="ui-rloc2"
                      onClick={() => {
                        window.__crewOpen = routeLive.id;
                        setSelectedTab("live");
                      }}
                    >
                      <i className={routeLive.driving ? "drv" : ""} />
                      <b>{routeLive.where}</b>
                      {routeLive.next && <span>· 다음 {routeLive.next}</span>}
                      <em>›</em>
                    </button>
                  )}
                  {(!isT || (myName && routeTarget !== myName)) && (
                    <div className="ui-totoday-row slim">
                      {myName && routeTarget !== myName && (
                        <button className="ui-totoday me" onClick={() => setRouteTargetName("")}>
                          나로 가기
                        </button>
                      )}
                      {!isT && (
                        <button className="ui-totoday" onClick={() => setSelectedDate(today)}>
                          오늘로 돌아가기
                        </button>
                      )}
                    </div>
                  )}
                </div>
                </>
              );
            })()}
            <div id="route-panel0" key={`rp-${routePage}`} className="ui-fade" style={{ marginTop: 8 }}>
              {routePage === 0 && (
                <FitBox
                  boxRef={swipeRouteP0.ref}
                  deps={[fmt(selectedDate), routeTarget, myName, fmt(today), routeScale, !!routeLive]}
                  onTouchStart={swipeRouteP0.onStart}
                  onTouchMove={swipeRouteP0.onMove}
                  onTouchEnd={swipeRouteP0.onEnd(goPrevDay, goNextDay)}
                  style={swipeRouteP0.style}
                  className="rounded-xl bg-gray-900/60 p-2"
                >
                  <RouteImageView
                    paths={commonAt(currentCommonData, selectedDate)?.paths || currentPaths}
                    common={commonAt(currentCommonData, selectedDate)}
                    depot={selectedDepot}
                    code={routeCodeStr}
                    dateStr={fmt(selectedDate)}
                    holidaySet={holidaySet}
                    busImageSrc={defaultBusMap[selectedDepot]}
                    scale={routeScale}
                    onScaleChange={(v) => setRouteScaleForDepot(selectedDepot, v)}
                  />
                </FitBox>
              )}
              {routePage === 1 && (
                <div>
                  <WakeIcsPanel
                    dateObj={selectedDate}
                    selectedDate={selectedDate}
                    who={routeTarget}
                    startHM={startHM ?? toHMorNull(routeIn)}
                    endHM={endHM ?? toHMorNull(routeOut)}
                    rawLabel={routeIn}
                  />
                </div>
              )}
              {routePage === 2 && (
                <div>
                  <WakeMidPanel
                    selectedDate={selectedDate}
                    selectedDepot={selectedDepot}
                    routeCombo={routeT?.combo || ""}
                    routeDia={routeRow?.dia ?? null}
                    row={routeRow}
                    shortcutName="교번-알람-만들기"
                    commonData={currentCommonData}
                    holidaySet={holidaySet}
                    routeCode={routeCodeStr}
                  />
                </div>
              )}
            </div>
          </div>}
          second={
            <>
              <div className="ui-vtop2" data-no-gesture>
                <DateBar
                  date={selectedDate}
                  today={today}
                  holidaySet={holidaySet}
                  onPrev={goPrevDay}
                  onNext={goNextDay}
                  onPick={(d) => setSelectedDate(stripTime(d))}
                  onToday={() => setSelectedDate(today)}
                />
              </div>
              {allOrderSeg}
              {(() => {
                const tapR = (e) => {
                  setRouteTargetName(e.name === myName ? "" : e.name);
                  setRoutePage(0);
                };
                const mk = (ents, k) => (
                  <RosterBoard key={k} entries={ents} grouped={orderMode === "dia"} bySurname={orderMode === "name"} myName={myName} highlightMap={highlightMap} onTap={tapR} onLong={(e) => setPaSheet({ open: true, name: e.name, row: e.row, label: e.label, kind: e.kind, date: stripTime(new Date(selectedDate)) })} />
                );
                return (
                  <DayCarousel
                    dayKey={fmt(selectedDate)}
                    onPrev={goPrevDay}
                    onNext={goNextDay}
                    prev={mk(prevEntries, "rp")}
                    cur={mk(dayRosterEntries, "rr")}
                    next={mk(nextEntries, "rn")}
                  />
                );
              })()}
            </>
          } />
        )}
        {/* 그룹(비교) 탭 */}
        {selectedTab === "compare" && (
          <CompareWeeklyBoard
            {...{
              selectedDepot,
              setSelectedDepot,
              selectedDate,
              setSelectedDate,
              nameList,
              myName,
              holidaySet,
              monthGridMonday,
              computeInOut,
              compareSelected,
              setCompareSelected,
              slideViewportH,
              tablesByDepot,
              commonMap,
              anchorDateByDepot,
              highlightMap,
              overridesByDepot,
              setRouteTargetName,
              setSelectedTab,
              onCellLongPress: (name, depot, d) => setDutyModal({ open: true, date: stripTime(d), name, depot }),
            }}
          />
        )}

        {/* 지도 탭 — 지금 위치 (교번·시각표·셔틀로 추정) */}
        {selectedTab === "live" && (
          <CompareWeeklyBoard
            {...{
              selectedDepot,
              setSelectedDepot,
              selectedDate: today,
              setSelectedDate: () => {},
              nameList,
              myName,
              holidaySet,
              monthGridMonday,
              computeInOut,
              compareSelected,
              setCompareSelected,
              slideViewportH,
              tablesByDepot,
              commonMap,
              anchorDateByDepot,
              highlightMap,
              overridesByDepot,
              setRouteTargetName,
              setSelectedTab,
              forceMode: "live",
            }}
          />
        )}

        {/* 설정 탭 */}
        {selectedTab === "settings" && (
          <React.Suspense fallback={<div className="p-4">로딩…</div>}>
            <SettingsView
              {...{
                selectedDepot,
                // 설정에서 바꾼 소속은 "기본 소속" — 홈으로 가도 유지되도록
                setSelectedDepot: (v) => {
                  setSelectedDepot(v);
                  setHomeDepot(v);
                },
                onRenamePerson: (oldN, newN) =>
                  applyPermanentRename(oldN, newN),
                myName,
                setMyNameForDepot,
                nameList,
                anchorDateStr: anchorDateByDepot[selectedDepot] ?? fmt(today),
                setAnchorDateStr: (v) =>
                  setAnchorDateStrForDepot(selectedDepot, v),
                holidaysText,
                setHolidaysText,
                newHolidayDate,
                setNewHolidayDate,
                nightDiaByDepot,
                setNightDiaForDepot,
                routeScaleByDepot,
                setRouteScaleForDepot,
                highlightMap,
                setHighlightMap,
                currentTableText,
                setTablesByDepot,
                selectedDate,
                setSelectedDate,
                DEPOTS,
                DEFAULT_HOLIDAYS_25_26,
                onUpload,
                buildGyodaeTable,
                theme,
                setTheme,
                onOpenSetupWizard: () => setShowSetupWizard(true),
                onResetAll: resetAll,
                commonMap,
                setCommonMap,
                peopleRows,
                tablesInfo: selCommonRaw?.next ? `${+selCommonRaw.next.start.slice(5, 7)}/${+selCommonRaw.next.start.slice(8)} 자동으로 바뀜` : offerTbl ? "새 교번표 나옴" : "",
                renderTables: () => (
                  <TablesPage
                    depot={selectedDepot}
                    common={selCommonRaw}
                    onAdd={() => setTableSheet({ open: true, edit: null })}
                    offer={offerTbl}
                    onAuto={autoScheduleBundled}
                    autoBusy={autoTblBusy}
                    onEdit={() => setTableSheet({ open: true, edit: selCommonRaw?.next || null })}
                    onDelete={async () => {
                      const nextMap = { ...commonMap };
                      for (const k of Object.keys(nextMap)) {
                        if (nextMap[k]?.next) {
                          const { next: _n, ...rest } = nextMap[k];
                          nextMap[k] = rest;
                        }
                      }
                      setCommonMap(nextMap);
                      await saveCommonDataToDB(nextMap).catch(() => {});
                      toast("새 교번표를 뺐어요");
                    }}
                  />
                ),
                routePreview: (sc) => {
                  const r = myName ? rowAtDateForNameWithOverride(myName, today) : null;
                  const code = tsvDiaToRouteCode(r?.dia);
                  if (!currentCommonData || !code) return null;
                  return (
                    <div className="sc-box">
                      <RouteImageView
                        paths={currentPaths}
                        common={currentCommonData}
                        depot={selectedDepot}
                        code={code}
                        dateStr={fmt(today)}
                        holidaySet={holidaySet}
                        busImageSrc={defaultBusMap[selectedDepot]}
                        scale={sc}
                        onScaleChange={(v) => setRouteScaleForDepot(selectedDepot, v)}
                      />
                    </div>
                  );
                },
              }}
            />
          </React.Suspense>
        )}

        {/* 하단 탭바 */}
        <FixedTabbarPortal>
          <nav
            ref={tabbarRef}
            className="bg-gray-900/90 backdrop-blur-md border-t border-gray-700 fixed left-0 right-0 bottom-0 pt-3 pb-[0] ui-tabbar"
          >
            <div className="flex justify-around items-center text-gray-300 text-xs">
              {tabOrder.map((k) => {
                const tb = TAB_DEFS[k];
                if (!tb) return null;
                return (
                  <button
                    key={k}
                    onClick={() => {
                      if (tabLP.current.fired) {
                        tabLP.current.fired = false;
                        return;
                      }
                      tb.go();
                    }}
                    onTouchStart={tabLPStart}
                    onTouchMove={tabLPCancel}
                    onTouchEnd={tabLPCancel}
                    onTouchCancel={tabLPCancel}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setTabEdit(true);
                    }}
                    className={`flex flex-col items-center ${selectedTab === k ? "text-blue-400" : "text-gray-300"}`}
                  >
                    {tb.icon}
                    {tb.label}
                  </button>
                );
              })}
            </div>
          </nav>
        </FixedTabbarPortal>
      </div>

      <ShuttleSheet open={shuttleOpen} onClose={() => setShuttleOpen(false)} depot={selectedDepot} dayTypeOf={(d) => getDayType(d, holidaySet)} segs={nextUpData?.segs} />

      <BottomSheet
        open={tabEdit}
        onClose={() => setTabEdit(false)}
        label="탭 순서"
        head={
          <div className="ui-between">
            <div style={{ fontSize: "calc(19px * var(--ui-fs, 1))", fontWeight: 800 }}>탭 순서 바꾸기</div>
            <button type="button" className="ui-pill" onClick={() => setTabOrder(TAB_KEYS)}>
              기본 순서
            </button>
          </div>
        }
        foot={
          <button type="button" className="ui-btn primary" style={{ width: "100%" }} onClick={() => setTabEdit(false)}>
            완료
          </button>
        }
      >
        <div className="ui-taborder">
          {tabOrder.map((k, i) => (
            <div key={k} className="ui-tabrow">
              <span className="ic">{TAB_DEFS[k]?.icon}</span>
              <b>{TAB_DEFS[k]?.label}</b>
              <button type="button" className="ui-iconbtn" aria-label="왼쪽으로" disabled={i === 0} onClick={() => moveTab(k, -1)}>
                <ChevronUp size={18} />
              </button>
              <button type="button" className="ui-iconbtn" aria-label="오른쪽으로" disabled={i === tabOrder.length - 1} onClick={() => moveTab(k, 1)}>
                <ChevronDown size={18} />
              </button>
            </div>
          ))}
          <div className="ui-muted" style={{ fontSize: 12.5, marginTop: 4 }}>위가 탭바 왼쪽이에요. 아래 탭을 꾹 누르면 언제든 다시 열 수 있어요.</div>
        </div>
      </BottomSheet>

      <BottomSheet
        open={!!whoSheet}
        onClose={() => setWhoSheet(false)}
        label="소속·대상 선택"
        head={<div style={{ fontSize: "calc(19px * var(--ui-fs, 1))", fontWeight: 800 }}>{whoSheet === "route" ? "누구 행로표를 볼까요?" : "누구 근무표를 볼까요?"}</div>}
      >
        <div className="ui-lbl">소속</div>
        <div className="ui-codes" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {DEPOTS.map((d) => (
            <button
              key={d}
              className={"ui-code quick" + (d === selectedDepot ? " sel" : "")}
              onClick={() => {
                setSelectedDepot(d);
                if (whoSheet !== "route") {
                  setHomeDepot(d);
                  setTempName("");
                }
              }}
            >
              <span className="c">{d}</span>
            </button>
          ))}
        </div>
        <div className="ui-lbl">대상 ({nameList.length}명)</div>
        <NameGroups
          names={nameList}
          me={myName}
          style={{ paddingBottom: 12 }}
          render={(n) => (
            <button
              key={n}
              style={
                (whoSheet === "route" ? routeTarget : tempName || myName) === n
                  ? { borderColor: "var(--accent)", color: "var(--accent)", fontWeight: 800 }
                  : undefined
              }
              onClick={() => {
                if (whoSheet === "route") setRouteTargetName(n === myName ? "" : n);
                else setTempName(n === myName ? "" : n);
                setWhoSheet(false);
              }}
            >
              {n === myName ? `${n} (나)` : n}
            </button>
          )}
        />
      </BottomSheet>
      <NewTableSheet
        open={tableSheet.open}
        onClose={() => setTableSheet({ open: false, edit: null })}
        depotKey={DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot}
        depot={selectedDepot}
        curCommon={selCommonRaw}
        editNext={tableSheet.edit}
        bundled={offerTbl}
        autoBundled={!!tableSheet.auto}
        myName={myName}
        oldLabelAt={curOnlyLabelAt}
        kindOf={codeKind}
        onSave={scheduleTables}
      />
      {(() => {
        // 전체 › 사람 꾹 → 바꾸기 메뉴 · 맞바꾸기
        const labelAt = (n, d) => {
          const r = rowAtDateForNameWithOverride(n, d);
          const label = r?.dia == null ? "" : typeof r.dia === "number" ? `${r.dia}D` : String(r.dia).replace(/\s+/g, "");
          return { label, kind: codeKind(label), over: hasOverride(selectedDepot, d, n) };
        };
        const baseLabel = (n, d) => {
          const r = rowAtDateForName(n, d);
          return r?.dia == null ? "" : typeof r.dia === "number" ? `${r.dia}D` : String(r.dia).replace(/\s+/g, "");
        };
        const monthCount = (() => {
          if (!paSheet.open || !paSheet.date) return 0;
          const pre = fmt(paSheet.date).slice(0, 7);
          const m = overridesByDepot?.[selectedDepot] || {};
          return Object.keys(m).filter((iso) => iso.startsWith(pre) && m[iso]?.[paSheet.name] != null).length;
        })();
        const swapPeople = swapSheet.open
          ? (nameList || []).map((n) => ({ name: n, ...labelAt(n, swapSheet.date) }))
          : [];
        return (
          <>
            <PersonActionSheet
              open={paSheet.open}
              name={paSheet.name}
              label={paSheet.label}
              kind={paSheet.kind}
              date={paSheet.date || selectedDate}
              monthCount={monthCount}
              onClose={() => setPaSheet({ open: false })}
              onPick={(k) => {
                const p = paSheet;
                setPaSheet({ open: false });
                setTimeout(() => {
                  if (k === "day") setDutyModal({ open: true, date: p.date, name: p.name });
                  else if (k === "swap") setSwapSheet({ open: true, name: p.name, date: p.date });
                  else if (k === "move") openPersonEditModal(p.name, p.row, { tab: "code", scope: "perm" });
                  else if (k === "name") openPersonEditModal(p.name, p.row, { tab: "name" });
                }, 260);
              }}
            />
            <SwapSheet
              open={swapSheet.open}
              name={swapSheet.name}
              date={swapSheet.date}
              people={swapPeople}
              labelAt={labelAt}
              onClose={() => setSwapSheet({ open: false })}
              onApply={async ({ partner, scope, from, to }) => {
                const A = swapSheet.name;
                const undo = snapshotForUndo();
                setSwapSheet({ open: false });
                if (scope === "perm") {
                  const codeB = baseLabel(partner, from);
                  await applyPermanentCode(A, codeB, from, true);
                  toast(`${krDate(from)}부터 ${A} ⇄ ${partner} 자리를 바꿨어요`, { onAction: undo });
                  return;
                }
                let n = 0,
                  skipped = 0;
                for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
                  const day = stripTime(new Date(d));
                  if (hasOverride(selectedDepot, day, A) || hasOverride(selectedDepot, day, partner)) {
                    skipped++;
                    continue;
                  }
                  const a = baseLabel(A, day),
                    b = baseLabel(partner, day);
                  if (!a || !b || a === b) continue;
                  setOverride(selectedDepot, day, A, b);
                  setOverride(selectedDepot, day, partner, a);
                  n++;
                }
                toast(`${A} ⇄ ${partner} ${n}일 맞바꿨어요${skipped ? ` · 하루 변경 있는 ${skipped}일은 그대로` : ""}`, { onAction: undo });
              }}
            />
          </>
        );
      })()}
      {(() => {
        // 그룹에서 다른 소속 사람도 바꿀 수 있게: 그 사람 소속 교번표 기준
        const dDepot = dutyModal.depot || selectedDepot;
        const same = dDepot === selectedDepot;
        const pack = packsForHome?.[dDepot];
        const dDate = dutyModal.date;
        const timeOf = (code) => {
          const base = pack?.rows?.[0];
          if (!base || !dDate || !code) return null;
          return computeInOut(applyOverride(base, code, pack.templates), dDate, holidaySet);
        };
        const kindOf = (c) => {
          if (same) return codeKind(c);
          const s0 = String(c || "");
          if (s0 === "휴가" || s0 === "교육") return "etc";
          if (/^휴/.test(s0)) return "hol";
          if (!s0 || /~$/.test(s0) || s0 === "비번" || s0 === "비") return "off";
          if (/^대/.test(s0)) return "dae";
          return timeOf(c)?.isNight ? "night" : "day";
        };
        const curLabel = (() => {
          if (!dutyModal.open || !dDate) return "";
          const r = same ? rowAtDateForNameWithOverride(dutyModal.name, dDate) : rowForHome(dutyModal.name, dDepot, dDate);
          if (r?.dia == null) return "";
          return typeof r.dia === "number" ? `${r.dia}D` : String(r.dia);
        })();
        return (
          <DutySheet
            open={dutyModal.open}
            date={dDate}
            name={dutyModal.name}
            depotLabel={same ? "" : dDepot}
            options={same ? DUTY_OPTIONS : dutyOptionsOf(pack?.rows || [])}
            kindOf={kindOf}
            timeOf={timeOf}
            currentLabel={curLabel}
            hasOverride={dutyModal.open && !!dDate && hasOverride(dDepot, dDate, dutyModal.name)}
            onApply={(opt) => {
              const undo = snapshotForUndo();
              setOverride(dDepot, dDate, dutyModal.name, opt);
              toast(`${dutyModal.name} ${krDate(dDate)} ${ro(opt)} 바꿨어요`, { onAction: undo });
              setDutyModal({ open: false, date: null, name: null });
            }}
            onClear={() => {
              const undo = snapshotForUndo();
              setOverride(dDepot, dDate, dutyModal.name, null);
              toast("원래 근무로 되돌렸어요", { onAction: undo, actionLabel: "취소" });
              setDutyModal({ open: false, date: null, name: null });
            }}
            onClose={() => setDutyModal({ open: false, date: null, name: null })}
          />
        );
      })()}

      {/* ✅ SetupWizard — ZIP/TSV 초기설정 */}
      {showSetupWizard && (
        <div className="fixed inset-0 z-[99999] bg-gray-900 overflow-y-auto">
          <SetupWizard
            onComplete={handleSetupComplete}
            onCancel={
              commonMap && localStorage.getItem("setupDone")
                ? () => setShowSetupWizard(false)
                : undefined
            }
            existingTsvData={commonMap}
            defaultDepot={selectedDepot}
          />
        </div>
      )}

      {/* ✅ 근무자 편집 모달 (이름 + 교번) */}
      <PersonEditSheet
        open={personEditModal.open}
        initTab={personEditModal.initTab}
        initScope={personEditModal.initScope}
        date={selectedDate}
        name={personEditModal.oldName}
        currentCode={personEditModal.oldCode}
        curTimes={personEditModal.curTimes}
        codeKind={codeKind}
        oldName={personEditModal.oldName}
        oldCode={personEditModal.oldCode}
        baseName={personEditModal.baseName}
        baseCode={personEditModal.baseCode}
        hasTodayCode={personEditModal.hasTodayCode}
        hasTodayName={personEditModal.hasTodayName}
        nameList={nameList}
        codeList={personEditCodeList}
        codeOwnerMap={codeOwnerMap}
        timeOf={(code) => {
          const base = peopleRows?.[0];
          if (!base || !code || !selectedDate) return null;
          try {
            return computeInOut(applyOverride(base, dispCodeOf(code), overrideTemplates), selectedDate, holidaySet);
          } catch {
            return null;
          }
        }}
        onClose={() =>
          setPersonEditModal({
            open: false,
            oldName: "",
            oldCode: "",
            baseName: "",
            baseCode: "",
            hasTodayCode: false,
            hasTodayName: false,
          })
        }
        onResetToday={(kind) => {
          // kind: "name" | "code"
          const name = personEditModal.oldName;
          const iso = fmt(stripTime(new Date(selectedDate)));
          if (kind === "code") {
            setOverride(
              selectedDepot,
              stripTime(new Date(selectedDate)),
              name,
              null
            );
          } else if (kind === "name") {
            setNameOverridesByDepot((prev) => {
              const depotMap = { ...(prev?.[selectedDepot] || {}) };
              const dayMap = { ...(depotMap[iso] || {}) };
              delete dayMap[name];
              if (Object.keys(dayMap).length === 0) delete depotMap[iso];
              else depotMap[iso] = dayMap;
              return { ...prev, [selectedDepot]: depotMap };
            });
          }
          setPersonEditModal({
            open: false,
            oldName: "",
            oldCode: "",
            baseName: "",
            baseCode: "",
            hasTodayCode: false,
            hasTodayName: false,
          });
        }}
        onApply={async ({ newName, newCode }, scope) => {
          const oldName = personEditModal.oldName;
          const undo = snapshotForUndo();
          const md = krDate(selectedDate);
          // 영구 개명 시 oldName→newName 이관이 일어나므로,
          // 교번 override 대상 이름은 "영구 개명 후 이름"으로 잡는다.
          const targetName =
            newName && scope === "permanent" ? newName : oldName;

          // 1) 이름 변경
          if (newName) {
            if (scope === "today") {
              applyTodayRename(oldName, newName, selectedDate);
            } else {
              await applyPermanentRename(oldName, newName);
            }
          }

          // 2) 교번 변경
          if (newCode) {
            if (scope === "today") {
              // 이 날짜만 — overridesByDepot 에 저장.
              // 원래 교번을 다시 고르면 변경 해제로 처리.
              const nz = (x) => String(x || "").replace(/\s+/g, "").toLowerCase();
              setOverride(
                selectedDepot,
                stripTime(new Date(selectedDate)),
                targetName,
                nz(newCode) === nz(personEditModal.baseCode) ? null : newCode
              );
            } else {
              await applyPermanentCode(targetName, newCode, selectedDate, true);
            }
          }
          const what = newCode
            ? `${targetName} ${ro(newCode.replace(/d$/i, "D"))} 바꿨어요`
            : `"${oldName}" 이름을 "${newName}"(으)로 바꿨어요`;
          toast(scope === "today" ? `${md} · ${what}` : `앞으로 계속 · ${what}`, { onAction: undo });
        }}
      />
    </div>
  );
}

/* ─── 공통 컴포넌트 ─── */

/* ─── 근무 변경 모달 (달력 길게 누르기) ───
 *  예전엔 App 안에서 정의된 컴포넌트라 App 이 다시 그려질 때마다 새로
 *  만들어졌고, onPointerDown 에서 선택 → 같은 탭의 onClick 에서 "이미 선택됨"
 *  으로 판단해 한 번만 눌러도 바로 반영됐음. 또 "완료" 는 선택을 버렸음.
 *  지금: 한 번 탭 = 선택, 같은 걸 한 번 더 탭 또는 "완료" = 반영.
 */
function DutyModalView({
  open,
  date,
  name,
  options,
  currentLabel,
  hasOverride,
  onApply,
  onClear,
  onClose,
}) {
  const [pendingOpt, setPendingOpt] = React.useState(null);
  React.useEffect(() => {
    if (open) setPendingOpt(null);
  }, [open, date, name]);
  if (!open || !date) return null;
  const iso2 = fmt(date);
  return (
    <div className="fixed inset-0 z-[9999] bg-black/60 flex items-end sm:items-center justify-center p-2">
      <div
        className="w-[min(680px,100vw)] rounded-2xl bg-gray-800 text-gray-100 p-3 shadow-lg mb-[72px] sm:mb-0"
        style={{ marginBottom: "max(72px, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="font-semibold">근무 변경</div>
          <button className="text-sm opacity-70" onClick={onClose}>
            닫기
          </button>
        </div>
        <div className="text-xs text-gray-300 mb-3">
          {name} · {iso2}
          {currentLabel ? ` · 현재 ${hasOverride ? "*" : ""}${currentLabel}` : ""}
        </div>
        <div
          className="grid gap-2 grid-cols-6 sm:grid-cols-8"
          style={{ paddingBottom: "80px" }}
        >
          {options.map((opt) => {
            const active = pendingOpt === opt;
            return (
              <button
                key={opt}
                onClick={() => {
                  if (pendingOpt === opt) onApply(opt);
                  else setPendingOpt(opt);
                }}
                className={[
                  "h-9 rounded-lg bg-gray-700 hover:bg-gray-600",
                  "text-xs font-medium flex items-center justify-center",
                  active ? "ring-2 ring-indigo-400" : "",
                ].join(" ")}
              >
                {opt}
              </button>
            );
          })}
        </div>
        <div className="mt-3 mb-6 flex items-center justify-between">
          <div className="text-[11px] text-gray-400">
            한 번 누르면 선택,{" "}
            <span className="text-gray-200">두 번 누르거나 완료로 반영</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClear}
              disabled={!hasOverride}
              className="px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-xs disabled:opacity-40"
            >
              설정 해제
            </button>
            <button
              onClick={() => (pendingOpt ? onApply(pendingOpt) : onClose())}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs text-white"
            >
              완료
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RosterGrid({
  rows,
  holidaySet,
  date,
  nightDiaThreshold,
  highlightMap,
  onPick,
  onCodeTap,
  onEditTap, // 수정 모드에서 셀 탭시 (name, row) 전달
  editMode = false, // 이름 수정 모드 on/off
  displayName, // (name, date) => 표시 이름 (override 반영)
  hasNameOverride, // (depot, date, name) => boolean
  daySwipe,
  selectedDepot,
  isOverridden,
}) {
  const [selectedName, setSelectedName] = React.useState(null);
  return (
    <div
      className="grid gap-1"
      style={{
        gridTemplateColumns: "repeat(auto-fill, minmax(40px, 1fr))",
        ...(daySwipe?.style || {}),
      }}
      ref={daySwipe?.ref}
      onTouchStart={daySwipe?.onStart}
      onTouchMove={daySwipe?.onMove}
      onTouchEnd={daySwipe?.onEnd}
    >
      {rows.map(({ name, row }) => {
        const t = computeInOut(row, date, holidaySet, nightDiaThreshold);
        const diaLabel =
          row?.dia == null
            ? "-"
            : (isOverridden?.(name, date) ? "*" : "") +
              (typeof row.dia === "number" ? String(row.dia) : String(row.dia));
        const color = highlightMap?.[name];
        const isHighlighted = !!color;
        // 강조: 칸을 채우지 않고 테두리 + 옅은 바탕 (다이아 색은 그대로)
        const style = isHighlighted
          ? {
              boxShadow: `inset 0 0 0 2.5px ${color}`,
              backgroundColor: `color-mix(in srgb, ${color} 18%, var(--cell-bg))`,
            }
          : {};
        const isSelected = selectedName === name;

        // 표시할 이름 (override 적용)
        const shownName = displayName ? displayName(name, date) : name;
        const hasNameOv = !!hasNameOverride?.(selectedDepot, date, name);

        return (
          <button
            key={name}
            onClick={(e) => {
              // 편집 모드면 PersonEditModal 열기 우선
              if (editMode && onEditTap) {
                onEditTap(name, row);
                return;
              }
              if (onCodeTap) {
                // 전체탭/행로탭: 교번 변경 피커 열기
                onCodeTap(name, row?.dia, selectedDepot);
              } else if (onPick) {
                // 홈탭: 기존 행로표 이동 (onPick 직접 호출)
                setSelectedName(name);
                const btn = e.currentTarget;
                btn.animate(
                  [
                    {
                      transform: "scale(1)",
                      filter: "brightness(1)",
                      opacity: 1,
                    },
                    {
                      transform: "scale(1.15)",
                      filter: "brightness(1.4)",
                      boxShadow: "0 0 18px rgba(255,255,255,0.9)",
                      opacity: 1,
                    },
                    {
                      transform: "scale(1)",
                      filter: "brightness(1)",
                      opacity: 1,
                    },
                  ],
                  { duration: 300, easing: "cubic-bezier(0.22,1,0.36,1)" }
                );
                setTimeout(() => {
                  onPick(name);
                }, 130);
              }
            }}
            className={
              "aspect-square w-full rounded-lg p-1.5 text-left transition-all duration-200 relative " +
              (isSelected
                ? "ring-4 ring-white/80 shadow-[0_0_10px_rgba(255,255,255,0.4)] "
                : editMode
                ? "bg-amber-900/40 hover:bg-amber-800/60 ring-1 ring-amber-500/60 "
                : "bg-gray-700/80 hover:bg-gray-600 hover:shadow-[0_0_6px_rgba(255,255,255,0.3)]") +
              (isHighlighted ? " roster-person-colored" : "")
            }
            style={style}
            title={`${shownName} • ${diaLabel} • ${t.combo}${
              t.isNight ? " (야)" : ""
            }`}
          >
            {editMode && (
              <span className="absolute top-0.5 left-0.5 text-[9px]">✏️</span>
            )}
            <div className="text-[11px] font-semibold whitespace-nowrap w-full text-center">
              {hasNameOv ? "*" : ""}
              {shownName}
            </div>
            <div className="text-[12px] font-extrabold text-gray-200 whitespace-nowrap">
              {diaLabel}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function FixedTabbarPortal({ children }) {
  const mountRef = React.useRef(null);
  if (!mountRef.current && typeof document !== "undefined")
    mountRef.current = document.createElement("div");
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    el.style.position = "fixed";
    el.style.left = "0";
    el.style.right = "0";
    el.style.bottom = "0";
    el.style.zIndex = "9999";
    el.style.width = "100%";
    el.style.pointerEvents = "none";
    el.style.transform = "translateY(0)";
    el.style.willChange = "transform";
    document.body.appendChild(el);
    const vv = window.visualViewport;
    const isEditableFocused = () => {
      const ae = document.activeElement;
      if (!ae) return false;
      const tag = (ae.tagName || "").toLowerCase();
      return (
        tag === "input" || tag === "textarea" || ae.isContentEditable === true
      );
    };
    const sync = () => {
      if (!vv) return;
      const layoutH = window.innerHeight,
        visibleH = vv.height + vv.offsetTop,
        deficit = Math.max(0, layoutH - visibleH);
      const looksLikeKeyboard = isEditableFocused() && deficit >= 260;
      el.style.transform = looksLikeKeyboard
        ? `translateY(${-deficit}px)`
        : "translateY(0)";
      el.style.bottom = "0px";
    };
    sync();
    const onResize = () => sync(),
      onFocusIn = () => sync(),
      onFocusOut = () => setTimeout(sync, 0);
    vv?.addEventListener("resize", onResize, { passive: true });
    vv?.addEventListener("scroll", onResize, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", onResize, { passive: true });
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    return () => {
      vv?.removeEventListener("resize", onResize);
      vv?.removeEventListener("scroll", onResize);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
      try {
        el.remove();
      } catch {}
    };
  }, []);
  return mountRef.current
    ? createPortal(
        <div style={{ pointerEvents: "auto" }}>{children}</div>,
        mountRef.current
      )
    : null;
}

// 소속별 교번표 묶음 + (이름, 소속, 날짜) → 그날 row  (그룹·지도·홈 공통)
function useDepotPacks({ tablesByDepot, commonMap, anchorDateByDepot, overridesByDepot }) {
  const parsedByDepot = React.useMemo(() => {
    const map = {};
    for (const depot of DEPOTS) {
      const key = DEPOT_TO_ZIP_KEY[depot] || depot;
      const common = commonMap?.[key];
      if (common?.names?.length && common?.gyobun?.length) {
        const splitWT = (wt) => {
          const s = String(wt || "").replace(/\s/g, "");
          if (!s || s === "----") return { in: "", out: "" };
          const parts = s.split("-");
          const start = parts[0] || "";
          const end = parts[1] || "";
          // S코드 보정: 출근이 s[1-6]이면 퇴근도 동일하게
          if (/^s[1-6]$/i.test(start)) {
            return { in: start, out: start };
          }
          return { in: start, out: end };
        };
        const wtFor = (code) => {
          const k = String(code || "")
            .trim()
            .toLowerCase();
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
          const nextCode = common.gyobun[(i + 1) % len] || "";
          const wtNext = wtFor(nextCode);
          const dia = /^\d+d$/i.test(code)
            ? Number(code.replace(/d$/i, ""))
            : code;
          return {
            seq: String(i + 1),
            name,
            dia,
            phone: common.phones?.[i] || "",
            weekday: wt.weekday,
            saturday: wt.saturday,
            holiday: wt.holiday,
            weekdayNext: wtNext.weekday,
            saturdayNext: wtNext.saturday,
            holidayNext: wtNext.holiday,
          };
        });
        const nameMap = buildNameIndexMap(rows);
        map[depot] = {
          rows,
          nameMap,
          names: rows.map((r) => r.name).filter(Boolean),
          templates: buildTemplates(rows),
          baseDate: common.baseDate || null,
          shift: calcSeatShift(common),
          // 교번표 개편 (예약·지난)
          vc: common,
          nextPack: common.next?.common ? buildPack(common.next.common) : null,
          prevPack: common.prev?.common ? buildPack(common.prev.common) : null,
        };
        continue;
      }
      const text = tablesByDepot?.[depot] || "";
      const rows = parsePeopleTable(text);
      const len = rows.length;
      for (let i = 0; i < len; i++) {
        const nx = rows[(i + 1) % len];
        rows[i].weekdayNext = nx?.weekday || { in: "", out: "" };
        rows[i].saturdayNext = nx?.saturday || { in: "", out: "" };
        rows[i].holidayNext = nx?.holiday || { in: "", out: "" };
      }
      const nameMap = buildNameIndexMap(rows);
      map[depot] = {
        rows,
        nameMap,
        names: rows.map((r) => r.name).filter(Boolean),
        templates: buildTemplates(rows),
        baseDate: null,
        shift: 0,
      };
    }
    return map;
  }, [tablesByDepot, commonMap]);
  const rowAtDateFor = React.useCallback(
    (name, depot, date) => {
      const pack0 = parsedByDepot[depot];
      if (!pack0) return undefined;
      const ver = pack0.vc ? versionOf(pack0.vc, date) : "cur";
      const vpack = ver === "next" ? pack0.nextPack : ver === "prev" ? pack0.prevPack : null;
      if (vpack) {
        const base = rowFromPack(vpack, name, date);
        if (!base) return undefined;
        const v0 = overridesByDepot?.[depot]?.[fmt(stripTime(new Date(date)))]?.[name];
        return applyOverride(base, v0, vpack.templates);
      }
      const pack = pack0;
      const { rows, nameMap } = pack;
      if (!nameMap.has(name) || !rows.length) return undefined;
      const baseIdx = nameMap.get(name);
      // 기준일: commonMap 의 baseDate 가 있으면 그것을 우선 (이름 배치의 실제 기준)
      const anchorStr = pack.baseDate || anchorDateByDepot?.[depot];
      const anchor = anchorStr
        ? parseYMD(anchorStr) || stripTime(new Date())
        : stripTime(new Date());
      const dd = diffDays(date, anchor);
      const k = baseIdx + (pack.shift || 0) + dd;
      const idx = ((k % rows.length) + rows.length) % rows.length;
      const baseRow = rows[idx];
      const iso = fmt(stripTime(new Date(date)));
      const v = overridesByDepot?.[depot]?.[iso]?.[name];
      // 다른 소속 사람도 "그 사람 소속" 의 교번표로 적용
      return applyOverride(baseRow, v, pack.templates);
    },
    [parsedByDepot, anchorDateByDepot, overridesByDepot]
  );
  return { parsedByDepot, rowAtDateFor };
}
// CompareWeeklyBoard — commonMap 기반 row + 단일 야간 판정 (worktime)
// v2: 세로 스와이프 제거, 좌/우 스와이프로 "주 단위" 이동 (월 경계 자동 넘김)
//     인원이 많으면 내부 영역 자체가 스크롤 가능
function CompareWeeklyBoard({
  selectedDepot,
  setSelectedDepot,
  selectedDate,
  setSelectedDate,
  nameList,
  myName,
  holidaySet,
  monthGridMonday,
  computeInOut,
  highlightMap,
  tablesByDepot,
  commonMap,
  anchorDateByDepot,
  compareSelected,
  setCompareSelected,
  slideViewportH,
  overridesByDepot,
  setRouteTargetName,
  setSelectedTab,
  forceMode,
  onCellLongPress,
}) {
  // 칸 꾹 누르기 → 그날 다이아 바꾸기
  const cellLp = React.useRef({ t: 0, fired: false, x: 0, y: 0 });
  const cellLpHandlers = (name, depot, d) =>
    onCellLongPress
      ? {
          onTouchStart: (e) => {
            const t0 = e.touches?.[0];
            cellLp.current.fired = false;
            cellLp.current.x = t0?.clientX || 0;
            cellLp.current.y = t0?.clientY || 0;
            clearTimeout(cellLp.current.t);
            cellLp.current.t = setTimeout(() => {
              cellLp.current.fired = true;
              try {
                navigator.vibrate?.(12);
              } catch {}
              onCellLongPress(name, depot, d);
            }, 450);
          },
          onTouchMove: (e) => {
            const t0 = e.touches?.[0];
            if (Math.abs((t0?.clientX || 0) - cellLp.current.x) > 8 || Math.abs((t0?.clientY || 0) - cellLp.current.y) > 8) clearTimeout(cellLp.current.t);
          },
          onTouchEnd: () => clearTimeout(cellLp.current.t),
          onContextMenu: (e) => e.preventDefault(),
        }
      : {};
  // 이름·소속 → 전화번호 (인원·전화번호 편집 반영)
  const phoneOf = React.useCallback(
    (name, depot) => {
      const common = commonMap?.[DEPOT_TO_ZIP_KEY[depot] || depot];
      const i = (common?.names || []).indexOf(name);
      return String((i >= 0 && common?.phones?.[i]) || "").trim();
    },
    [commonMap]
  );
  const isOverridden = React.useCallback(
    (name, depot, date) => {
      const iso = fmt(stripTime(new Date(date)));
      return overridesByDepot?.[depot]?.[iso]?.[name] != null;
    },
    [overridesByDepot]
  );
  const { parsedByDepot, rowAtDateFor } = useDepotPacks({ tablesByDepot, commonMap, anchorDateByDepot, overridesByDepot });
  // 지도에서 사람 눌렀을 때 그 사람 행로표 (화면 이동 없이 그 자리에서)
  const routeView = React.useCallback(
    (name, depot, date) => {
      const common = commonAt(commonMap?.[DEPOT_TO_ZIP_KEY[depot] || depot], date);
      const row = rowAtDateFor(name, depot, date);
      const code = tsvDiaToRouteCode(row?.dia);
      if (!common || !code) return null;
      return (
        <RouteImageView
          paths={common.paths || {}}
          common={common}
          depot={depot}
          code={code}
          dateStr={fmt(stripTime(new Date(date)))}
          holidaySet={holidaySet}
          busImageSrc={defaultBusMap[depot]}
        />
      );
    },
    [commonMap, rowAtDateFor, holidaySet]
  );
  const groupMode = forceMode === "live" ? "live" : "week";
  const normalized = React.useMemo(() => {
    if (!Array.isArray(compareSelected) || !compareSelected.length)
      return myName ? [{ name: myName, depot: selectedDepot }] : [];
    return compareSelected.map((x) =>
      typeof x === "string" ? { name: x, depot: selectedDepot } : x
    );
  }, [compareSelected, myName, selectedDepot]);
  const [groups, setGroups] = React.useState(() => {
    try {
      const saved = localStorage.getItem("compareGroups_v1");
      if (saved) return JSON.parse(saved);
    } catch {}
    const basePeople =
      normalized.length > 0
        ? normalized
        : myName
        ? [{ name: myName, depot: selectedDepot }]
        : [];
    return [{ id: "g1", label: "그룹 1", people: basePeople }];
  });
  React.useEffect(() => {
    try {
      localStorage.setItem("compareGroups_v1", JSON.stringify(groups));
    } catch {}
  }, [groups]);
  const [activeGroupId, setActiveGroupId] = React.useState(() => {
    try {
      const saved = localStorage.getItem("compareActiveGroupId_v1");
      if (saved) return saved;
    } catch {}
    return "g1";
  });
  React.useEffect(() => {
    try {
      localStorage.setItem("compareActiveGroupId_v1", activeGroupId);
    } catch {}
  }, [activeGroupId]);
  // 저장된 activeGroupId 가 실제로 존재하는지 확인
  React.useEffect(() => {
    if (!groups.length) return;
    if (!groups.some((g) => g.id === activeGroupId)) {
      const fallbackId = groups[0].id;
      setActiveGroupId(fallbackId);
      setCompareSelected(groups[0].people || []);
    }
  }, [groups, activeGroupId]);
  const [editingGroupId, setEditingGroupId] = React.useState(null);
  const [editingLabel, setEditingLabel] = React.useState("");
  const activeGroup =
    groups.find((g) => g.id === activeGroupId) || groups[0] || null;
  const people = activeGroup ? activeGroup.people : [];
  const handleDeleteGroup = () => {
    if (!activeGroup) return;
    if (groups.length <= 1) {
      alert("마지막 그룹은 삭제할 수 없어요.");
      return;
    }
    if (!window.confirm(`"${activeGroup.label}" 그룹을 삭제할까요?`)) return;
    const nextGroups = groups.filter((g) => g.id !== activeGroup.id);
    setGroups(nextGroups);
    const nextActive = nextGroups[0] || null;
    setActiveGroupId(nextActive?.id || "");
    setCompareSelected(nextActive?.people || []);
    setEditingGroupId(null);
    setEditingLabel("");
  };
  const addPerson = (name, depot) => {
    setGroups((prev) => {
      if (!prev.length) return prev;
      const idxRaw = prev.findIndex((g) => g.id === activeGroupId);
      const idx = idxRaw === -1 ? 0 : idxRaw;
      const target = prev[idx] || prev[0];
      const base = target.people || [];
      if (base.some((p) => p.name === name && p.depot === depot)) return prev;
      const nextPeople = [...base, { name, depot }];
      const nextGroups = [...prev];
      nextGroups[idx] = { ...target, people: nextPeople };
      setCompareSelected(nextPeople);
      return nextGroups;
    });
  };
  const removePerson = (name, depot) => {
    setGroups((prev) => {
      if (!prev.length) return prev;
      const idxRaw = prev.findIndex((g) => g.id === activeGroupId);
      const idx = idxRaw === -1 ? 0 : idxRaw;
      const target = prev[idx] || prev[0];
      const base = target.people || [];
      let nextPeople = base.filter(
        (p) => !(p.name === name && p.depot === depot)
      );
      if (!nextPeople.length && myName)
        nextPeople = [{ name: myName, depot: selectedDepot }];
      const nextGroups = [...prev];
      nextGroups[idx] = { ...target, people: nextPeople };
      setCompareSelected(nextPeople);
      return nextGroups;
    });
  };

  // ─────────────────────────────────────────
  //  탭 동작: 첫 탭은 선택 (파란 테두리), 같은 사람 또 탭하면 행로 이동
  //   • 시간 제한 없음 — 다른 사람 탭하면 선택만 옮겨짐
  //   • 같은 사람 두 번째 탭 → 행로 탭으로 이동
  // ─────────────────────────────────────────
  // 셀 단위 선택 — depot::name::iso 가 키
  const [selectedCellKey, setSelectedCellKey] = React.useState(null);
  const handleCellTap = (name, depot, dateObj) => {
    const iso = fmt(stripTime(new Date(dateObj)));
    const key = `${depot}::${name}::${iso}`;
    if (selectedCellKey === key) {
      // 같은 셀 두 번째 탭 — 그 셀의 날짜로 행로 이동
      setSelectedCellKey(null);
      try {
        navigator.vibrate?.(10);
      } catch {}
      const targetDate = stripTime(new Date(dateObj));
      // ⚠️ 순서 중요: 날짜·이름·기지를 flushSync 로 동기 반영한 후
      //    탭 전환을 트리거해야 행로 탭이 그 날짜의 dia 를 표시함.
      flushSync(() => {
        if (depot !== selectedDepot) setSelectedDepot(depot);
        setRouteTargetName(name);
        setSelectedDate(targetDate);
      });
      if (window.triggerRouteTransition) {
        window.triggerRouteTransition();
      } else {
        setSelectedTab("route");
      }
      return;
    }
    // 첫 탭 또는 다른 셀 탭 — 선택만 옮김
    setSelectedCellKey(key);
  };
  // ─────────────────────────────────────────
  //  주(week) 계산 — 선택 날짜가 속한 주를 month-independent 로 추출
  //  좌/우 스와이프 시 selectedDate 를 ±7 일 이동. 이 때 달이 자동으로 바뀜.
  //  (monthGridMonday 는 헤더의 월 라벨 결정용으로만 사용, 데이터 그리드는
  //   selectedDate 기준 "해당 주"만 렌더)
  // ─────────────────────────────────────────
  const currentWeekDays = React.useMemo(() => {
    const d = stripTime(selectedDate);
    const dow = (d.getDay() + 6) % 7; // 월=0, 일=6
    const monday = new Date(d);
    monday.setDate(d.getDate() - dow);
    const arr = [];
    for (let i = 0; i < 7; i++) {
      const x = new Date(monday);
      x.setDate(monday.getDate() + i);
      arr.push(stripTime(x));
    }
    return arr;
  }, [selectedDate]);

  // ─────────────────────────────────────────
  //  viewMonth — 라벨/음영 기준이 되는 "표시 중인 달".
  //  selectedDate 와 분리해서 관리한다.
  //   • 같은 주 안에서 4월↔5월 시점만 토글 가능 (selectedDate 는 그대로)
  //   • 다른 주로 점프하면 selectedDate 의 달로 자동 동기화
  // ─────────────────────────────────────────
  const [viewMonth, setViewMonth] = React.useState(() => ({
    year: selectedDate.getFullYear(),
    month: selectedDate.getMonth(),
  }));

  // selectedDate 가 "다른 주"로 점프하면 viewMonth 를 그 달로 동기화.
  // (월 picker, 오늘로 버튼, 외부에서 setSelectedDate 가 호출될 때 모두 처리)
  const prevSelectedRef = React.useRef(selectedDate);
  React.useEffect(() => {
    const prev = prevSelectedRef.current;
    const curr = selectedDate;
    const weekStartTime = (d) => {
      const dow = (d.getDay() + 6) % 7;
      const x = new Date(d);
      x.setDate(d.getDate() - dow);
      x.setHours(0, 0, 0, 0);
      return x.getTime();
    };
    if (weekStartTime(prev) !== weekStartTime(curr)) {
      // 새 주의 7일 계산
      const dow = (curr.getDay() + 6) % 7;
      const monday = new Date(curr);
      monday.setDate(curr.getDate() - dow);
      const weekDays = [];
      for (let i = 0; i < 7; i++) {
        const x = new Date(monday);
        x.setDate(monday.getDate() + i);
        weekDays.push(x);
      }
      // 방향성 반영: forward(다음 주) → 가장 이른 달, backward(이전 주) → 가장 늦은 달
      const goingForward = curr.getTime() > prev.getTime();
      const target = goingForward
        ? weekDays.reduce((a, b) =>
            a.getFullYear() < b.getFullYear() ||
            (a.getFullYear() === b.getFullYear() && a.getMonth() < b.getMonth())
              ? a
              : b
          )
        : weekDays.reduce((a, b) =>
            a.getFullYear() > b.getFullYear() ||
            (a.getFullYear() === b.getFullYear() && a.getMonth() > b.getMonth())
              ? a
              : b
          );
      setViewMonth({
        year: target.getFullYear(),
        month: target.getMonth(),
      });
    }
    prevSelectedRef.current = curr;
  }, [selectedDate]);
  // ─────────────────────────────────────────
  //  순서 변경 (long-press → 들어올림 → 드래그)
  //
  //  draggingIdx: 현재 들어올린 행의 인덱스 (null = 비활성)
  //  hoverIdx:    현재 손가락이 가리키는 슬롯 인덱스 (= 놓으면 들어갈 자리)
  //  dragOffsetY: 들어올린 행이 시각적으로 따라가는 Y 거리 (px)
  // ─────────────────────────────────────────
  const [draggingIdx, setDraggingIdx] = React.useState(null);
  const [hoverIdx, setHoverIdx] = React.useState(null);
  const [dragOffsetY, setDragOffsetY] = React.useState(0);

  // long-press 타이머 + 시작 좌표
  const lpRef = React.useRef({
    timer: null,
    startY: 0,
    startX: 0,
    rowHeight: 56, // 측정 후 갱신됨
    listTop: 0,
    fired: false,
    moved: false,
  });
  const LP_MS = 500;
  const LP_MOVE_CANCEL_PX = 8;

  // 행 DOM 측정용 — 리스트 컨테이너
  const listRef = React.useRef(null);

  // 들어올림 모드 종료 (commit 또는 cancel)
  const endDrag = React.useCallback(
    (commit) => {
      if (
        commit &&
        draggingIdx != null &&
        hoverIdx != null &&
        draggingIdx !== hoverIdx
      ) {
        setGroups((prev) => {
          const idxRaw = prev.findIndex((g) => g.id === activeGroupId);
          const gi = idxRaw === -1 ? 0 : idxRaw;
          const target = prev[gi];
          if (!target?.people?.length) return prev;
          const arr = [...target.people];
          const [moved] = arr.splice(draggingIdx, 1);
          // hoverIdx 가 draggingIdx 보다 뒤면 splice 로 인해 한 칸 당겨졌으므로
          // 그대로 insert. 앞이면 그대로.
          arr.splice(hoverIdx, 0, moved);
          const next = [...prev];
          next[gi] = { ...target, people: arr };
          setCompareSelected(arr);
          return next;
        });
      }
      setDraggingIdx(null);
      setHoverIdx(null);
      setDragOffsetY(0);
    },
    [draggingIdx, hoverIdx, activeGroupId, setCompareSelected]
  );

  // 행 핸들러 팩토리
  const makeRowDragHandlers = (idx) => ({
    onTouchStart: (e) => {
      // 1명뿐이거나 X 버튼 등은 무시
      if (people.length < 2) return;
      if (e.target.closest("[data-no-drag]")) return;
      const t = e.touches[0];
      lpRef.current.startY = t.clientY;
      lpRef.current.startX = t.clientX;
      lpRef.current.fired = false;
      lpRef.current.moved = false;
      // 행 높이 측정 (첫 행 기준)
      const firstRow = listRef.current?.querySelector("[data-row]");
      if (firstRow) lpRef.current.rowHeight = firstRow.offsetHeight || 56;
      // 리스트 상단 좌표 측정
      const listRect = listRef.current?.getBoundingClientRect();
      lpRef.current.listTop = listRect?.top || 0;

      clearTimeout(lpRef.current.timer);
      lpRef.current.timer = setTimeout(() => {
        if (lpRef.current.moved) return;
        lpRef.current.fired = true;
        try {
          navigator.vibrate?.(15);
        } catch {}
        setDraggingIdx(idx);
        setHoverIdx(idx);
        setDragOffsetY(0);
      }, LP_MS);
    },
    onTouchMove: (e) => {
      const t = e.touches[0];
      const dy = t.clientY - lpRef.current.startY;
      const dx = t.clientX - lpRef.current.startX;

      // 아직 long-press 발동 전 — 일정 거리 이상 움직였으면 long-press 취소
      if (!lpRef.current.fired) {
        if (
          Math.abs(dx) > LP_MOVE_CANCEL_PX ||
          Math.abs(dy) > LP_MOVE_CANCEL_PX
        ) {
          lpRef.current.moved = true;
          clearTimeout(lpRef.current.timer);
        }
        return;
      }

      // 들어올림 모드 — 페이지 스크롤/스와이프 모두 막고 위치 추적
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      setDragOffsetY(dy);

      // 손가락 Y 가 어느 행 위에 있는지 계산
      const rh = lpRef.current.rowHeight || 56;
      const relY = t.clientY - lpRef.current.listTop;
      let target = Math.floor(relY / rh);
      if (target < 0) target = 0;
      if (target > people.length - 1) target = people.length - 1;
      setHoverIdx(target);
    },
    onTouchEnd: () => {
      clearTimeout(lpRef.current.timer);
      if (lpRef.current.fired) {
        endDrag(true);
      }
      lpRef.current.fired = false;
      lpRef.current.moved = false;
    },
    onTouchCancel: () => {
      clearTimeout(lpRef.current.timer);
      if (lpRef.current.fired) endDrag(false);
      lpRef.current.fired = false;
      lpRef.current.moved = false;
    },
  });

  // 다른 행들이 비켜줄 거리 계산
  // - 들린 행: 손가락 따라 dragOffsetY 만큼 이동
  // - 들린 행과 hoverIdx 사이의 다른 행들: rowHeight 만큼 위/아래로 비켜줌
  const getRowTransform = (idx) => {
    if (draggingIdx == null || hoverIdx == null) return "";
    if (idx === draggingIdx) {
      return `translateY(${dragOffsetY}px) scale(1.03)`;
    }
    const rh = lpRef.current.rowHeight || 56;
    if (draggingIdx < hoverIdx) {
      // 아래로 이동 중 — 들린 행 다음 ~ hoverIdx 까지는 위로 한 칸 비킴
      if (idx > draggingIdx && idx <= hoverIdx) return `translateY(-${rh}px)`;
    } else if (draggingIdx > hoverIdx) {
      // 위로 이동 중 — hoverIdx ~ 들린 행 직전 까지는 아래로 한 칸 비킴
      if (idx >= hoverIdx && idx < draggingIdx) return `translateY(${rh}px)`;
    }
    return "";
  };

  const headerRef = React.useRef(null);
  const [headerH, setHeaderH] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const measure = () => setHeaderH(el.offsetHeight || 0);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      try {
        ro.disconnect();
      } catch {}
      window.removeEventListener("resize", measure);
    };
  }, []);

  // ─────────────────────────────────────────
  //  좌/우 스와이프만 처리 — 헤더 영역에만 붙음
  //  스크롤 영역은 완전 독립적으로 자연 스크롤
  // ─────────────────────────────────────────
  const wrapRef = React.useRef(null);
  const [dragX, setDragX] = React.useState(0);
  const [snapping, setSnapping] = React.useState(false);
  const gRef = React.useRef({ sx: 0, sy: 0, lock: null, lx: 0, t: 0 });
  const X_DIST = 40,
    VEL = 0.35,
    SNAP_MS = 300;

  const onTouchStart = (e) => {
    if (e.target.closest("[data-no-gesture]")) return;
    if (draggingIdx != null) return;
    const t = e.touches[0];
    gRef.current = {
      sx: t.clientX,
      sy: t.clientY,
      lock: null,
      lx: t.clientX,
      t: performance.now(),
    };
    setSnapping(false);
    setDragX(0);
  };
  const onTouchMove = (e) => {
    if (e.target.closest("[data-no-gesture]")) return;
    // 행 들어올림 중에는 가로 스와이프(주 이동) 무시
    if (draggingIdx != null) return;
    const t = e.touches[0];
    const dx = t.clientX - gRef.current.sx,
      dy = t.clientY - gRef.current.sy;
    if (gRef.current.lock === null) {
      // 가로 우세면 'h', 세로 우세면 'v' 로 lock.
      // 본문 영역은 touchAction:pan-y 라 세로는 브라우저가 처리 → lock="v" 면 리턴.
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy))
        gRef.current.lock = "h";
      else if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx))
        gRef.current.lock = "v";
    }
    if (gRef.current.lock === "h") {
      if (e.cancelable) e.preventDefault();
      setDragX(dx);
      gRef.current.lx = t.clientX;
      gRef.current.t = performance.now();
    }
  };
  const onTouchEnd = (e) => {
    if (gRef.current.lock !== "h") {
      gRef.current.lock = null;
      setDragX(0);
      return;
    }
    const t = e.changedTouches[0];
    const now = performance.now(),
      dt = Math.max(1, now - gRef.current.t);
    const vx = (t.clientX - gRef.current.lx) / dt;
    const goNext = dragX < -X_DIST || vx < -VEL;
    const goPrev = dragX > X_DIST || vx > VEL;
    const width = wrapRef.current?.offsetWidth || 320;
    setSnapping(true);
    if (goNext) {
      setDragX(-width);
      setTimeout(() => {
        // 현재 주가 spanning week 인지 확인 (viewMonth 와 viewMonth+1 둘 다 포함)
        const nextM = (viewMonth.month + 1) % 12;
        const nextY =
          viewMonth.month === 11 ? viewMonth.year + 1 : viewMonth.year;
        const hasCurrentMonth = currentWeekDays.some(
          (d) =>
            d.getMonth() === viewMonth.month &&
            d.getFullYear() === viewMonth.year
        );
        const hasNextMonth = currentWeekDays.some(
          (d) => d.getMonth() === nextM && d.getFullYear() === nextY
        );

        if (hasCurrentMonth && hasNextMonth) {
          // 현재 주가 spanning week — viewMonth 만 다음 달로 (같은 주 유지)
          // 예: 4/27~5/3 (4월 라벨) → 4/27~5/3 (5월 라벨)
          setViewMonth({ year: nextY, month: nextM });
        } else {
          // 일반 주 이동 (+7일)
          // 다음 주가 spanning week 라면 useEffect 가 viewMonth 를 selectedDate 의 달로 맞춰줌
          // → 4/20~26 (4월) → +7 → selectedDate=4/27, useEffect → viewMonth=4월
          //   → 4/27~5/3 (4월 라벨) 로 진입 ✓
          setSelectedDate((prev) => {
            const d = new Date(prev);
            d.setDate(d.getDate() + 7);
            return stripTime(d);
          });
        }
        setDragX(0);
        setSnapping(false);
      }, SNAP_MS);
    } else if (goPrev) {
      setDragX(width);
      setTimeout(() => {
        const prevM = (viewMonth.month + 11) % 12;
        const prevY =
          viewMonth.month === 0 ? viewMonth.year - 1 : viewMonth.year;
        const hasCurrentMonth = currentWeekDays.some(
          (d) =>
            d.getMonth() === viewMonth.month &&
            d.getFullYear() === viewMonth.year
        );
        const hasPrevMonth = currentWeekDays.some(
          (d) => d.getMonth() === prevM && d.getFullYear() === prevY
        );

        if (hasCurrentMonth && hasPrevMonth) {
          // 현재 주가 spanning week — viewMonth 만 이전 달로 (같은 주 유지)
          // 예: 4/27~5/3 (5월 라벨) → 4/27~5/3 (4월 라벨)
          setViewMonth({ year: prevY, month: prevM });
        } else {
          // 일반 주 이동 (-7일)
          setSelectedDate((prev) => {
            const d = new Date(prev);
            d.setDate(d.getDate() - 7);
            return stripTime(d);
          });
        }
        setDragX(0);
        setSnapping(false);
      }, SNAP_MS);
    } else {
      setDragX(0);
      setTimeout(() => setSnapping(false), SNAP_MS);
    }
    gRef.current.lock = null;
  };

  function jumpToToday() {
    const today = stripTime(new Date());
    setSelectedDate(today);
    setSnapping(true);
    setDragX(0);
    setTimeout(() => setSnapping(false), 300);
  }
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [filterText, setFilterText] = React.useState("");
  const [pickerDepot, setPickerDepot] = React.useState(selectedDepot);
  const selectableNames = React.useMemo(() => {
    const src = parsedByDepot[pickerDepot]?.names ?? [];
    const pickedKey = new Set(people.map((p) => `${p.depot}::${p.name}`));
    return src
      .filter(
        (n) =>
          !pickedKey.has(`${pickerDepot}::${n}`) &&
          (filterText.trim()
            ? n.toLowerCase().includes(filterText.trim().toLowerCase())
            : true)
      )
      .sort((a, b) => String(a).localeCompare(String(b), "ko"));
  }, [parsedByDepot, pickerDepot, people, filterText]);
  const NAME_COL_W = 80;
  const displayedWeekDays = currentWeekDays;
  // 라벨/음영 모두 viewMonth 기준으로 일원화
  const monthIdx = viewMonth.month;
  const monthYear = viewMonth.year;
  const todayISO = fmt(stripTime(new Date()));
  const isCurrentWeekHasToday = React.useMemo(
    () => displayedWeekDays.some((d) => fmt(d) === todayISO),
    [displayedWeekDays, todayISO]
  );
  const todayColIndex = React.useMemo(() => {
    if (!isCurrentWeekHasToday) return -1;
    return displayedWeekDays.findIndex((d) => fmt(d) === todayISO);
  }, [isCurrentWeekHasToday, displayedWeekDays, todayISO]);

  const monthLabel = `${monthYear}.${String(monthIdx + 1).padStart(2, "0")}`;

  function getContrastText(bg) {
    if (!bg) return "#fff";
    const c = bg.replace("#", "");
    const r = parseInt(c.slice(0, 2), 16),
      g = parseInt(c.slice(2, 4), 16),
      b = parseInt(c.slice(4, 6), 16);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 150 ? "#000" : "#fff";
  }

  // 스크롤 영역 높이 = 뷰포트 - 헤더(요일 바) - 상단 툴바 - picker(열려있을 때) - 하단 안내
  // 넉넉히 빼서 안전하게
  const scrollAreaH = Math.max(
    200,
    slideViewportH - headerH - (pickerOpen ? 340 : 80) - 40
  );

  // 주 이동 (버튼) — 스와이프와 같은 규칙
  function weekMove(dir) {
    if (dir > 0) {
      const nextM = (viewMonth.month + 1) % 12;
      const nextY = viewMonth.month === 11 ? viewMonth.year + 1 : viewMonth.year;
      const hasCur = currentWeekDays.some((d) => d.getMonth() === viewMonth.month && d.getFullYear() === viewMonth.year);
      const hasNext = currentWeekDays.some((d) => d.getMonth() === nextM && d.getFullYear() === nextY);
      if (hasCur && hasNext) setViewMonth({ year: nextY, month: nextM });
      else setSelectedDate((prev) => addDaysSafe(prev, 7));
    } else {
      const prevM = (viewMonth.month + 11) % 12;
      const prevY = viewMonth.month === 0 ? viewMonth.year - 1 : viewMonth.year;
      const hasCur = currentWeekDays.some((d) => d.getMonth() === viewMonth.month && d.getFullYear() === viewMonth.year);
      const hasPrev = currentWeekDays.some((d) => d.getMonth() === prevM && d.getFullYear() === prevY);
      if (hasCur && hasPrev) setViewMonth({ year: prevY, month: prevM });
      else setSelectedDate((prev) => addDaysSafe(prev, -7));
    }
  }
  function stepWeek(dir) {
    const width = wrapRef.current?.offsetWidth || 320;
    setSnapping(true);
    setDragX(dir > 0 ? -width : width);
    setTimeout(() => {
      weekMove(dir);
      setDragX(0);
      setSnapping(false);
    }, SNAP_MS);
  }
  const first = displayedWeekDays[0],
    last = displayedWeekDays[6];
  const weekLabel =
    first.getMonth() === last.getMonth()
      ? `${first.getMonth() + 1}월 ${first.getDate()}일 ~ ${last.getDate()}일`
      : `${first.getMonth() + 1}/${first.getDate()} ~ ${last.getMonth() + 1}/${last.getDate()}`;
  const kindOfRow = (row, t) => {
    const s = String(row?.dia ?? "").replace(/\s/g, "");
    if (!s) return "off";
    if (s === "교육" || s === "휴가") return "etc";
    if (s.startsWith("휴")) return "hol";
    if (s.endsWith("~") || s === "비번" || s === "비") return "off";
    if (t.isNight) return "night";
    if (s.startsWith("대")) return "dae";
    return "day";
  };
  const addGroup = () => {
    setGroups((prev) => {
      const used = new Set(prev.map((g) => g.label).filter(Boolean));
      let n = 1;
      while (used.has(`그룹 ${n}`)) n++;
      const label = `그룹 ${n}`,
        id = `g${Date.now()}_${n}`;
      setActiveGroupId(id);
      setCompareSelected([]);
      return [...prev, { id, label, people: [] }];
    });
    setPickerOpen(true);
  };
  const saveLabel = () => {
    const trimmed = editingLabel.trim();
    setGroups((prev) => prev.map((g) => (g.id === editingGroupId ? { ...g, label: trimmed || g.label } : g)));
    setEditingGroupId(null);
    setEditingLabel("");
  };
  const NAME_W = 64;

  return (
    <div ref={wrapRef} className="ui-scroll ui-groupv" style={{ touchAction: "pan-y" }}>
      <div className="ui-row" style={{ height: 40 }}>
        <h1 className="ui-h1" style={{ flex: 1 }}>
          {groupMode === "live" ? "지도" : "그룹"}
        </h1>
        {groupMode === "live" ? (
          <span className="ui-pill cl-hdr-pill">추정 위치 · 시각표(행로표) 기반</span>
        ) : (
          <button className="ui-pill" onClick={() => setPickerOpen(true)}>
            <Users size={15} />
            인원 편집
          </button>
        )}
      </div>
      {groupMode === "live" ? (
        <CrewLive {...{ selectedDepot, myName, parsedByDepot, rowAtDateFor, computeInOut, holidaySet, phoneOf, routeView }} />
      ) : (
      <>
      <div className="ui-chiprow" data-no-gesture>
        {groups.map((g) => (
          <button
            key={g.id}
            className={"ui-gchip" + (g.id === activeGroupId ? " on" : "")}
            onClick={() => {
              setActiveGroupId(g.id);
              setCompareSelected(g.people || []);
            }}
          >
            {g.label}
            <small>{(g.people || []).length}</small>
          </button>
        ))}
        <button className="ui-gchip add" aria-label="새 그룹" onClick={addGroup}>
          +
        </button>
      </div>
      <div className="ui-datebar" style={{ marginTop: 8 }} data-no-gesture>
        <button className="ui-iconbtn" aria-label="이전 주" onClick={() => stepWeek(-1)}>
          <ChevronLeft size={19} />
        </button>
        <div className="mid">
          {weekLabel}
          {isCurrentWeekHasToday ? (
            <span className="ui-badge">이번 주</span>
          ) : (
            <span className="ui-badge go" onClick={jumpToToday}>
              이번 주로
            </span>
          )}
        </div>
        <button className="ui-iconbtn" aria-label="다음 주" onClick={() => stepWeek(1)}>
          <ChevronRight size={19} />
        </button>
      </div>

      <div className="ui-gcard">
        <div
          ref={headerRef}
          className="ui-ghead"
          style={{ gridTemplateColumns: `${NAME_W}px repeat(7, minmax(0,1fr))` }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="mon">{monthIdx + 1}월</div>
          {displayedWeekDays.map((d, i) => {
            const dow = d.getDay(),
              isoD = fmt(d);
            const red = dow === 0 || holidaySet?.has(isoD);
            const outside = d.getMonth() !== monthIdx;
            return (
              <div key={isoD} className={"dh" + (i === todayColIndex ? " today" : "") + (outside ? " outm" : "")}>
                <b className={red ? "ui-sun" : dow === 6 ? "ui-sat" : ""}>{d.getDate()}</b>
                <small className={red ? "ui-sun" : dow === 6 ? "ui-sat" : ""}>
                  {["일", "월", "화", "수", "목", "금", "토"][dow]}
                  {dow !== 0 && holidaySet?.has(isoD) ? "·공" : ""}
                </small>
              </div>
            );
          })}
        </div>
        <div
          style={{
            transform: `translateX(${dragX}px)`,
            transition: snapping ? `transform ${SNAP_MS}ms ease-out` : "none",
            willChange: "transform",
            touchAction: "pan-y",
          }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="relative" ref={listRef}>
            {people.map(({ name, depot }, rowIdx) => {
              const isDragging = draggingIdx === rowIdx;
              const rowTransform = getRowTransform(rowIdx);
              const dragHandlers = makeRowDragHandlers(rowIdx);
              const me = name === myName && depot === selectedDepot;
              return (
                <div
                  key={`${depot}::${name}`}
                  data-row
                  className={"ui-grow" + (isDragging ? " lifted" : "")}
                  style={{
                    gridTemplateColumns: `${NAME_W}px repeat(7, minmax(0,1fr))`,
                    transform: rowTransform || undefined,
                    transition: draggingIdx == null ? "transform 200ms ease" : isDragging ? "none" : "transform 180ms ease",
                    zIndex: isDragging ? 10 : "auto",
                    touchAction: isDragging ? "none" : undefined,
                  }}
                >
                  <div
                    className={"nm" + (me ? " me" : "")}
                    onTouchStart={dragHandlers.onTouchStart}
                    onTouchMove={dragHandlers.onTouchMove}
                    onTouchEnd={dragHandlers.onTouchEnd}
                    onTouchCancel={dragHandlers.onTouchCancel}
                    style={{ touchAction: "pan-y" }}
                  >
                    <span>{name}</span>
                    {depot !== selectedDepot && <small>{depot}</small>}
                  </div>
                  {displayedWeekDays.map((d, ci) => {
                    const row = rowAtDateFor(name, depot, d);
                    const t = computeInOut(row, d, holidaySet);
                    const k = kindOfRow(row, t);
                    const lab = row?.dia == null ? "-" : typeof row.dia === "number" ? `${row.dia}D` : String(row.dia).replace(/\s+/g, "");
                    const outside = d.getMonth() !== monthIdx;
                    const cellKey = `${depot}::${name}::${fmt(d)}`;
                    const sel = selectedCellKey === cellKey;
                    const work = (k === "day" || k === "night" || k === "dae") && t.in && t.in !== "-";
                    return (
                      <button
                        key={cellKey}
                        className={"gc k-bg-" + k + (ci === todayColIndex ? " today" : "") + (sel ? " sel" : "") + (outside ? " outm" : "")}
                        {...cellLpHandlers(name, depot, d)}
                        onClick={() => {
                          if (cellLp.current.fired) {
                            cellLp.current.fired = false;
                            return;
                          }
                          handleCellTap(name, depot, d);
                        }}
                      >
                        {isOverridden(name, depot, d) && <i className="dot" />}
                        <b className={"k-" + k}>{lab}</b>
                        {work && <span>{t.in}</span>}
                        {work && t.out && t.out !== "-" && <span className="out">{t.out}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {people.length === 0 && (
              <button className="ui-gempty" onClick={() => setPickerOpen(true)}>
                <Users size={22} />
                <b>이 그룹에 아직 사람이 없어요</b>
                <span>눌러서 같이 볼 사람을 추가하세요</span>
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="ui-muted" style={{ fontSize: "calc(11.5px * var(--ui-fs, 1))", textAlign: "center", margin: "10px 0 4px" }}>
        좌우로 밀면 주 이동 · 이름 꾹 = 순서 변경 · 칸 꾹 = 그날 근무 바꾸기 · 칸 두 번 = 행로표
      </div>
      </>
      )}

      <BottomSheet
        open={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          setEditingGroupId(null);
        }}
        tall
        label="그룹 편집"
        head={
          <div>
            <div className="ui-sub">그룹 편집</div>
            {editingGroupId ? (
              <div className="ui-row" style={{ marginTop: 6 }}>
                <input
                  autoFocus
                  className="ui-input"
                  style={{ height: 42 }}
                  value={editingLabel}
                  placeholder="그룹 이름"
                  onChange={(e) => setEditingLabel(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveLabel()}
                />
                <button className="ui-pill warn" style={{ height: 42 }} onClick={saveLabel}>
                  저장
                </button>
              </div>
            ) : (
              <div className="ui-between" style={{ marginTop: 2 }}>
                <div style={{ fontSize: "calc(20px * var(--ui-fs, 1))", fontWeight: 800, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {activeGroup?.label || "그룹"}
                </div>
                <div className="ui-row">
                  <button
                    className="ui-pill"
                    style={{ height: 32 }}
                    onClick={() => {
                      setEditingGroupId(activeGroup?.id);
                      setEditingLabel(activeGroup?.label || "");
                    }}
                  >
                    이름 변경
                  </button>
                  <button className="ui-pill" style={{ height: 32, color: "var(--accent-red)" }} disabled={groups.length <= 1} onClick={handleDeleteGroup}>
                    삭제
                  </button>
                </div>
              </div>
            )}
          </div>
        }
      >
        <div className="ui-lbl">그룹 인원 ({people.length}명) · 눌러서 빼기</div>
        <div className="ui-namelist">
          {people.length === 0 && <span className="ui-muted" style={{ fontSize: 13 }}>아래에서 추가하세요</span>}
          {people.map(({ name, depot }) => (
            <button key={`${depot}::${name}`} onClick={() => removePerson(name, depot)} style={{ borderColor: "var(--accent)", color: "var(--accent)", fontWeight: 700 }}>
              {name}
              {depot !== selectedDepot ? ` · ${depot}` : ""} ✕
            </button>
          ))}
        </div>
        <div className="ui-lbl">사람 추가</div>
        <div className="ui-row">
          <label className="ui-pill" style={{ position: "relative", height: 42, flex: "none" }}>
            {pickerDepot}
            <ChevronDown size={14} />
            <select value={pickerDepot} onChange={(e) => setPickerDepot(e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0 }}>
              {DEPOTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <input className="ui-input" style={{ height: 42 }} placeholder="이름 검색" value={filterText} onChange={(e) => setFilterText(e.target.value)} />
        </div>
        {selectableNames.length === 0 ? (
          <div className="ui-namelist" style={{ paddingBottom: 16 }}>
            <span className="ui-muted" style={{ fontSize: 13 }}>
              {filterText.trim() ? "검색 결과가 없어요" : "추가할 사람이 없어요"}
            </span>
          </div>
        ) : (
          <NameGroups
            names={selectableNames}
            style={{ paddingBottom: 16 }}
            render={(n) => (
              <button key={`${pickerDepot}::${n}`} onClick={() => addPerson(n, pickerDepot)}>
                + {n}
              </button>
            )}
          />
        )}
      </BottomSheet>
    </div>
  );
}

