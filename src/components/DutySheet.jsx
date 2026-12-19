// 그 날 근무만 바꾸기 (홈 달력 꾹 · 그룹 칸 꾹 · 전체 꾹 → 이날만)
//  · 다이아마다 그 날 출근 시각을 같이 보여줌
//  · 고르면 아래에 "10D → 22D · 출근·퇴근" 미리보기
import React from "react";
import BottomSheet from "./ui/BottomSheet";
import { krDate } from "./ui/DateBar";
import { ro } from "./ui/josa";

const QUICK = ["휴가", "교육", "비번", "휴"];

export default function DutySheet({ open, date, name, depotLabel, options, currentLabel, hasOverride, kindOf, timeOf, onApply, onClear, onClose }) {
  const [pick, setPick] = React.useState(null);
  React.useEffect(() => {
    if (open) setPick(null);
  }, [open, date, name]);
  if (!open || !date) return null;
  const tm = (c) => (timeOf ? timeOf(c) : null) || null;
  const quick = QUICK.filter((q) => options.includes(q));
  const rest = options.filter((o) => !QUICK.includes(o));
  const groups = [
    { t: "주간", list: rest.filter((o) => kindOf(o) === "day") },
    { t: "야간", list: rest.filter((o) => kindOf(o) === "night") },
    { t: "대기", list: rest.filter((o) => kindOf(o) === "dae") },
    { t: "그 밖", list: rest.filter((o) => !["day", "night", "dae"].includes(kindOf(o))) },
  ].filter((g) => g.list.length);
  const cur = tm(currentLabel);
  const pt = pick ? tm(pick) : null;
  const head = (
    <div>
      <div className="ui-sub">
        {name}
        {depotLabel ? ` (${depotLabel})` : ""} · {krDate(date)} · <b style={{ color: "var(--accent)" }}>이날만</b>
      </div>
      <div className="ui-between" style={{ marginTop: 2 }}>
        <div style={{ fontSize: "calc(20px * var(--ui-fs, 1))", fontWeight: 800 }}>다이아 바꾸기</div>
        <div className="ui-sub">
          지금 <b className={"k-" + kindOf(currentLabel)} style={{ fontSize: 15 }}>{(hasOverride ? "*" : "") + (currentLabel || "-")}</b>
          {cur?.in && cur.in !== "-" ? ` ${cur.in}~${cur.out && cur.out !== "-" ? cur.out : ""}` : ""}
        </div>
      </div>
    </div>
  );
  const foot = (
    <div style={{ display: "flex", gap: 8 }}>
      <button className="ui-btn ghost" style={{ flex: 1 }} disabled={!hasOverride} onClick={onClear}>
        원래대로
      </button>
      <button className="ui-btn primary" style={{ flex: 2 }} disabled={!pick} onClick={() => pick && onApply(pick)}>
        {pick ? `${ro(pick)} 바꾸기` : "바꿀 근무를 고르세요"}
      </button>
    </div>
  );
  const cell = (o) => {
    const t = tm(o);
    return (
      <button
        key={o}
        className={"ui-code ds-code" + (pick === o ? " sel" : "") + (o === currentLabel ? " cur" : "")}
        onClick={() => setPick(o)}
      >
        <span className={"c k-" + kindOf(o)}>{o}</span>
        {t?.in && t.in !== "-" && <span className="o">{t.in}</span>}
      </button>
    );
  };
  return (
    <BottomSheet open={open} onClose={onClose} head={head} foot={foot} label="근무 변경" tall>
      <div className="ui-lbl">자주 쓰는 것</div>
      <div className="ui-codes" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
        {quick.map((o) => (
          <button key={o} className={"ui-code quick" + (pick === o ? " sel" : "")} onClick={() => setPick(o)}>
            <span className={"c k-" + kindOf(o)}>{o}</span>
          </button>
        ))}
      </div>
      {groups.map((g, i) => (
        <React.Fragment key={g.t}>
          <div className="ui-lbl">
            {g.t}
            {i === 0 && <span style={{ fontWeight: 600, opacity: 0.75 }}> · 칸 아래는 출근 시각</span>}
          </div>
          <div className="ui-codes ds-grid">{g.list.map(cell)}</div>
        </React.Fragment>
      ))}
      {pick && (
        <div className="ds-prev">
          <div className="ds-prev-r">
            <b className={"k-" + kindOf(currentLabel)}>{currentLabel || "-"}</b>
            <span className="ar">→</span>
            <b className={"big k-" + kindOf(pick)}>{pick}</b>
            <span className="sp" />
            {pt?.in && pt.in !== "-" ? (
              <span className="tm">
                출근 {pt.in}
                {pt.out && pt.out !== "-" ? ` · 퇴근 ${pt.out}` : ""}
              </span>
            ) : (
              <span className="tm">출퇴근 없음</span>
            )}
          </div>
          <div className="ds-prev-n">{krDate(date)} 하루만 바뀌어요. 교번표 자리와 다른 날은 그대로예요.</div>
        </div>
      )}
    </BottomSheet>
  );
}
