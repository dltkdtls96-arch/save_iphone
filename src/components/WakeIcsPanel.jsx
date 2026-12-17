// /project/workspace/src/components/WakeIcsPanel.jsx
import ShortcutCard from "./ui/ShortcutCard";
import React from "react";
import { hasAndroidAlarm, sendAndroidAlarms } from "../utils/androidAlarm";
import Stepper from "./ui/Stepper";
import { Bell, TrainFront } from "lucide-react";

/* =========================
 * helpers
 * ========================= */

const _pad2 = (n) => String(n).padStart(2, "0");

const toValidDate = (v) => {
  if (v instanceof Date && !isNaN(v)) return v;
  const d = new Date(v);
  return isNaN(d) ? null : d;
};

const stripTime = (d) => {
  const x = toValidDate(d) ?? new Date();
  return new Date(x.getFullYear(), x.getMonth(), x.getDate());
};

const fmtYMD = (d) => {
  const x = toValidDate(d) ?? new Date();
  return `${x.getFullYear()}-${_pad2(x.getMonth() + 1)}-${_pad2(x.getDate())}`;
};

const fmtHMfromDate = (d) => {
  const x = toValidDate(d);
  if (!x) return "--:--";
  return `${_pad2(x.getHours())}:${_pad2(x.getMinutes())}`;
};

const parseHM = (hm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm || "");
  if (!m) return null;
  const hh = Math.max(0, Math.min(23, parseInt(m[1], 10)));
  const mm = Math.max(0, Math.min(59, parseInt(m[2], 10)));
  return { hh, mm };
};

/* 여러 키 중 첫 유효값 선택 */
const pick = (...vals) =>
  vals.find((v) => v !== undefined && v !== null && v !== "");

/* 느슨한 시각 파서(0830, 8 30, 8시30분, 08-30 등) */
const parseHMLoose = (raw) => {
  if (!raw && raw !== 0) return null;
  const s = String(raw).trim();
  // 0830, 800 등
  if (/^\d{3,4}$/.test(s)) {
    const mm = s.slice(-2);
    const hh = s.slice(0, s.length - 2);
    return {
      hh: Math.min(23, Math.max(0, parseInt(hh, 10) || 0)),
      mm: Math.min(59, Math.max(0, parseInt(mm, 10) || 0)),
    };
  }
  // 8 30, 8:30, 8시30분 등
  const m =
    s.match(/^(\d{1,2})\D{0,2}(\d{1,2})$/) ||
    s.match(/^(\d{1,2})\s*[:시]\s*(\d{1,2})/);
  if (m) {
    const hh = Math.min(23, Math.max(0, parseInt(m[1], 10) || 0));
    const mm = Math.min(59, Math.max(0, parseInt(m[2], 10) || 0));
    return { hh, mm };
  }
  return null;
};

/* ISO(+타임존) 포맷: 단축어 AM/PM 오해 방지 */
const fmtISOWithTZ = (d) => {
  const x = toValidDate(d);
  if (!x) return null;
  const pad = (n) => String(n).padStart(2, "0");

  const y = x.getFullYear();
  const M = pad(x.getMonth() + 1);
  const D = pad(x.getDate());
  const H = pad(x.getHours());
  const m = pad(x.getMinutes());
  const s = "00";

  const tzMin = -x.getTimezoneOffset();
  const sign = tzMin >= 0 ? "+" : "-";
  const abs = Math.abs(tzMin);
  const tzH = pad(Math.floor(abs / 60));
  const tzM = pad(abs % 60);

  return `${y}-${M}-${D}T${H}:${m}:${s}${sign}${tzH}:${tzM}`;
};

/* platform helpers */
const isIOS = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const plat = navigator.platform || "";
  return (
    /iP(ad|hone|od)/.test(ua) ||
    (plat === "MacIntel" && navigator.maxTouchPoints > 1)
  );
};

/* Shortcuts URL */
const buildShortcutURL = (name, payload) => {
  const p = encodeURIComponent(JSON.stringify(payload));
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}&input=${p}`;
};

/* =========================
 * persisted settings (localStorage)
 * ========================= */
const LS_KEY = "wakeIcsPanel.v1";
const isBrowser = typeof window !== "undefined";
const BOARD_PRE_OPTIONS = [3, 5, 7, 9, 10, 13, 15, 17, 20, 30]; // 첫차 타기 알람 후보

const clamp = (n, lo, hi, def) =>
  Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : def;

const readSaved = () => {
  if (!isBrowser) return null;
  try {
    const s = localStorage.getItem(LS_KEY);
    if (!s) return null;
    const o = JSON.parse(s);
    return {
      from: clamp(o?.from, 0, 720, 120),
      to: clamp(o?.to, 0, 720, 10),
      step: clamp(o?.step, 1, 120, 10),
      boardPreMin: clamp(o?.boardPreMin, 1, 180, 5),
    };
  } catch {
    return null;
  }
};

const writeSaved = (from, to, step, boardPreMin) => {
  if (!isBrowser) return;
  try {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ from, to, step, boardPreMin })
    );
  } catch {}
};

export default function WakeIcsPanel(props) {
  const who = props?.who ?? props?.name ?? "나";
  const baseDate =
    toValidDate(props?.selectedDate ?? props?.date ?? props?.dateObj) ??
    new Date();

  /* ===== 출근시간 계산 ===== */
  const inTime = React.useMemo(() => {
    // 1) Date 비슷한 값들 먼저
    const dateLike = pick(
      props?.panel0InDate,
      props?.inDate,
      props?.inTimeDate,
      props?.inTs,
      props?.panel0InTs,
      props?.panel0InISOString
    );
    const d1 = toValidDate(dateLike);
    if (d1) return d1;

    // 2) "HH:MM", "0830" 등의 문자열
    const hmRaw = pick(
      props?.panel0InHM,
      props?.inHM,
      props?.startHM,
      props?.in,
      props?.panel0In
    );
    const hm = parseHMLoose(hmRaw) || parseHM(hmRaw);
    if (hm) {
      const base = stripTime(baseDate);
      return new Date(
        base.getFullYear(),
        base.getMonth(),
        base.getDate(),
        hm.hh,
        hm.mm,
        0,
        0
      );
    }
    return null;
  }, [
    props?.panel0InDate,
    props?.inDate,
    props?.inTimeDate,
    props?.inTs,
    props?.panel0InTs,
    props?.panel0InISOString,
    props?.panel0InHM,
    props?.inHM,
    props?.startHM,
    props?.in,
    props?.panel0In,
    baseDate,
  ]);

  /* ===== 범위 알람(출근 N분 전 ~ M분 전, 간격 X분) ===== */
  const MAX_RANGE_MIN = 720;

  // 0~30분 → 1분 단위, 30~120분 → 5분 단위, 120~720분 → 10분 단위
  const minuteOptions = React.useMemo(() => {
    const arr = [];
    for (let m = 0; m <= 30; m += 1) arr.push(m);
    for (let m = 35; m <= 120; m += 5) arr.push(m);
    for (let m = 130; m <= MAX_RANGE_MIN; m += 10) arr.push(m);
    return arr;
  }, []);

  // 간격: 1~10분 1단위, 10~60분 5단위
  const stepOptions = React.useMemo(() => {
    const arr = [];
    for (let m = 1; m <= 10; m += 1) arr.push(m);
    for (let m = 15; m <= 60; m += 5) arr.push(m);
    return arr;
  }, []);

  // 초기값 로딩
  const saved = readSaved();
  const [rangeFromMin, setRangeFromMin] = React.useState(saved?.from ?? 120);
  const [rangeToMin, setRangeToMin] = React.useState(saved?.to ?? 10);
  const [rangeStepMin, setRangeStepMin] = React.useState(saved?.step ?? 10);
  const [boardPreMin, setBoardPreMin] = React.useState(saved?.boardPreMin ?? 5);

  // 변경시 저장
  React.useEffect(() => {
    writeSaved(rangeFromMin, rangeToMin, rangeStepMin, boardPreMin);
  }, [rangeFromMin, rangeToMin, rangeStepMin, boardPreMin]);

  // 리스트 생성
  const makeHMList = React.useCallback(() => {
    if (!inTime) return [];

    const from = Math.max(0, Number(rangeFromMin) || 0);
    const to = Math.max(0, Number(rangeToMin) || 0);
    const far = Math.max(from, to);
    const near = Math.min(from, to);

    const startMs = inTime.getTime() - far * 60 * 1000;
    const endMs = inTime.getTime() - near * 60 * 1000;
    const stepMs =
      Math.max(1, Math.floor(Number(rangeStepMin) || 1)) * 60 * 1000;

    const out = [];
    for (let t = startMs; t <= endMs; t += stepMs) {
      const dt = new Date(t);
      out.push({ h: dt.getHours(), m: dt.getMinutes(), ts: t, dt });
    }
    return out;
  }, [inTime, rangeFromMin, rangeToMin, rangeStepMin]);

  const list = React.useMemo(() => makeHMList(), [makeHMList]);

  const preview = React.useMemo(() => {
    if (!list.length) return { count: 0, first: null, last: null };
    return {
      count: list.length,
      first: list[0].dt,
      last: list[list.length - 1].dt,
    };
  }, [list]);

  /* ===== 첫차 타기(+60분) & X분 전 단일 알람 ===== */
  const boardTime = React.useMemo(
    () => (inTime ? new Date(inTime.getTime() + 60 * 60 * 1000) : null),
    [inTime]
  );

  const boardAlarmTime = React.useMemo(() => {
    if (!boardTime) return null;
    const offset = Number.isFinite(boardPreMin) ? boardPreMin : 5;
    return new Date(boardTime.getTime() - offset * 60 * 1000);
  }, [boardTime, boardPreMin]);

  const onIOSBoardOnce = React.useCallback(() => {
    if (!inTime) return alert("기준 시간이 없습니다.");
    if (!isIOS() && !hasAndroidAlarm()) return alert("아이폰 또는 교번 안드로이드 앱에서만 지원됩니다.");
    if (!boardTime || !boardAlarmTime)
      return alert("유효한 알람 시간이 없습니다.");

    const offset = Number.isFinite(boardPreMin) ? boardPreMin : 5;
    const label = `[${who}] 차타기 ${offset}분 전 (${fmtYMD(boardTime)})`;

    const times = [
      {
        iso: fmtISOWithTZ(boardAlarmTime),
        h: boardAlarmTime.getHours(),
        m: boardAlarmTime.getMinutes(),
        label,
      },
    ];

    if (hasAndroidAlarm()) return void sendAndroidAlarms(times);
    const url = buildShortcutURL("교번-알람-만들기", {
      times,
      baseDateIso: fmtISOWithTZ(boardTime),
    });
    window.location.href = url;
  }, [inTime, who, boardTime, boardAlarmTime, boardPreMin]);

  /* ===== iOS 배치 알람 ===== */
  const onIOSAlarmBatch = React.useCallback(() => {
    if (!inTime) return alert("출근 시간이 없습니다.");
    if (!isIOS() && !hasAndroidAlarm()) return alert("아이폰 또는 교번 안드로이드 앱에서만 지원됩니다.");
    if (!list.length) return alert("설정 범위에 유효한 시간이 없습니다.");

    const label = `[${who}] 기상 (${fmtYMD(inTime)})`;
    const times = list.map(({ dt, h, m }) => ({
      iso: fmtISOWithTZ(dt),
      h,
      m,
      label,
    }));

    if (hasAndroidAlarm()) return void sendAndroidAlarms(times);
    const url = buildShortcutURL("교번-알람-만들기", {
      times,
      baseDateIso: fmtISOWithTZ(inTime),
    });
    window.location.href = url;
  }, [inTime, who, list]);

  const canMake = isIOS() || hasAndroidAlarm();
  const fromOpts = minuteOptions.filter((m) => m > 0);

  /* ===== 렌더 ===== */
  return (
    <div className="ui-alarm">
      <ShortcutCard />
      {!inTime ? (
        <div className="ui-acard ui-empty">
          <Bell size={22} />
          <b>이 날은 출근 시각이 없어요</b>
          <span>비번·휴무 날에는 출근 알람을 만들 수 없어요.</span>
        </div>
      ) : (
        <>
          <section className="ui-acard">
            <div className="ui-ahead">
              <div>
                <div className="ui-alabel">출근 전 알람 · {who}</div>
                <div className="ui-abig">
                  출근 <b>{fmtHMfromDate(inTime)}</b>
                </div>
              </div>
              <span className="ui-count">{preview.count}개</span>
            </div>
            <div className="ui-srow">
              <span>시작</span>
              <Stepper label="시작" value={rangeFromMin} options={fromOpts} format={(v) => `${v}분 전`} onChange={setRangeFromMin} />
            </div>
            <div className="ui-srow">
              <span>끝</span>
              <Stepper label="끝" value={rangeToMin} options={minuteOptions} format={(v) => `${v}분 전`} onChange={setRangeToMin} />
            </div>
            <div className="ui-srow">
              <span>간격</span>
              <Stepper label="간격" value={rangeStepMin} options={stepOptions} onChange={setRangeStepMin} />
            </div>
            <div className="ui-chips">
              {list.length ? list.map(({ dt }, i) => <span key={i}>{fmtHMfromDate(dt)}</span>) : <em>설정 범위에 알람이 없어요</em>}
            </div>
            {canMake ? (
              <button className="ui-btn primary" style={{ marginTop: 12 }} onClick={onIOSAlarmBatch} disabled={!list.length}>
                <Bell size={18} />
                알람 {preview.count}개 만들기
              </button>
            ) : (
              <div className="ui-note">아이폰 단축어 또는 교번 안드로이드 앱에서 만들 수 있어요</div>
            )}
          </section>

          <section className="ui-acard">
            <div className="ui-ahead">
              <div>
                <div className="ui-alabel">첫차 타기 알람</div>
                <div className="ui-abig">
                  차 타는 시각 <b>{boardTime ? fmtHMfromDate(boardTime) : "--:--"}</b>
                </div>
              </div>
              <TrainFront size={22} className="ui-muted" />
            </div>
            <div className="ui-srow">
              <span>
                알람 <b className="ui-strong">{boardAlarmTime ? fmtHMfromDate(boardAlarmTime) : "--:--"}</b>
              </span>
              <Stepper label="첫차 알람" value={boardPreMin} options={BOARD_PRE_OPTIONS} format={(v) => `${v}분 전`} onChange={setBoardPreMin} />
            </div>
            {canMake && (
              <button className="ui-btn ghost" style={{ marginTop: 10 }} onClick={onIOSBoardOnce}>
                {boardAlarmTime ? fmtHMfromDate(boardAlarmTime) : ""} 알람 만들기
              </button>
            )}
            <div className="ui-note" style={{ textAlign: "left" }}>출근 1시간 뒤를 차 타는 시각으로 잡아요 (후반사업 시각 데이터를 모으는 중)</div>
          </section>
        </>
      )}
      <div className="ui-note">
        아이폰 단축어 「교번-알람-만들기」로 만들어요 ·{" "}
        <a href="https://www.icloud.com/shortcuts/f9a1d7ce2f8545768ee494b47bc40a15" target="_blank" rel="noopener noreferrer">
          단축어 받기
        </a>
      </div>
    </div>
  );
}
