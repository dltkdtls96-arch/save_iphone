// ‹ 12월 17일 (목) [오늘] › — 가운데를 누르면 날짜 고르기
import React from "react";
import { ChevronLeft, ChevronRight, CornerUpLeft } from "lucide-react";

const WK = ["일", "월", "화", "수", "목", "금", "토"];
const iso = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
// 공휴일 목록 (App 이 바뀔 때마다 알려줌) → krDate 에 "(금·공)" 표시
let HOLS = null;
export const setKrHolidays = (set) => {
  HOLS = set || null;
};
export const krDate = (d) =>
  `${d.getMonth() + 1}월 ${d.getDate()}일 (${WK[d.getDay()]}${d.getDay() !== 0 && HOLS?.has?.(iso(d)) ? "·공" : ""})`;

// "12월 19일 (토)" — 토 파랑 · 일·공휴일 빨강 · 오늘이면 날짜 강조
export function DateText({ date, today, holidaySet, suffix }) {
  if (!date) return null;
  const isT = today && iso(date) === iso(today);
  const hol = date.getDay() === 0 || !!holidaySet?.has?.(iso(date));
  const wc = hol ? "wd-sun" : date.getDay() === 6 ? "wd-sat" : "";
  return (
    <span className={"dl" + (isT ? " is-today" : "")}>
      <span className="dl-md">
        {date.getMonth() + 1}월 {date.getDate()}일
      </span>{" "}
      <span className={wc}>
        ({WK[date.getDay()]}
        {date.getDay() !== 0 && holidaySet?.has?.(iso(date)) ? "·공" : ""})
      </span>
      {suffix}
    </span>
  );
}

export default function DateBar({ date, today, holidaySet, onPrev, onNext, onPick, onToday }) {
  const isToday = iso(date) === iso(today);
  return (
    <div className="ui-datebar">
      <button className="ui-iconbtn" aria-label="이전 날" onClick={onPrev}>
        <ChevronLeft size={19} />
      </button>
      <div className="mid">
        <DateText date={date} today={today} holidaySet={holidaySet} />
        {isToday ? (
          <span className="db-today">오늘</span>
        ) : (
          <span
            className="db-go"
            style={{ position: "relative", zIndex: 2 }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToday?.();
            }}
          >
            <CornerUpLeft size={12} strokeWidth={2.6} />
            오늘로
          </span>
        )}
        <input
          type="date"
          aria-label="날짜 고르기"
          value={iso(date)}
          onChange={(e) => {
            const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.target.value || "");
            if (m) onPick?.(new Date(+m[1], +m[2] - 1, +m[3]));
          }}
        />
      </div>
      <button className="ui-iconbtn" aria-label="다음 날" onClick={onNext}>
        <ChevronRight size={19} />
      </button>
    </div>
  );
}
