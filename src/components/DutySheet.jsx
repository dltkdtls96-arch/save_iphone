// 홈 달력 꾹 누르기 → 그 날 근무 변경
import React from "react";
import BottomSheet from "./ui/BottomSheet";
import { krDate } from "./ui/DateBar";
import { ro } from "./ui/josa";

const QUICK = ["휴가", "교육", "비번", "휴"];
const showOpt = (o) => o;

export default function DutySheet({ open, date, name, options, currentLabel, hasOverride, kindOf, onApply, onClear, onClose }) {
  const [pick, setPick] = React.useState(null);
  React.useEffect(() => {
    if (open) setPick(null);
  }, [open, date, name]);
  if (!open || !date) return null;
  const quick = QUICK.filter((q) => options.includes(q));
  const rest = options.filter((o) => !QUICK.includes(o));
  const head = (
    <div>
      <div className="ui-sub">
        {name} · {krDate(date)}
      </div>
      <div className="ui-between" style={{ marginTop: 2 }}>
        <div style={{ fontSize: 20, fontWeight: 800 }}>근무 변경</div>
        <div className="ui-sub">
          지금 <b className={"k-" + kindOf(currentLabel)} style={{ fontSize: 15 }}>{(hasOverride ? "*" : "") + (currentLabel || "-")}</b>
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
        {pick ? `${ro(showOpt(pick))} 바꾸기` : "바꿀 근무를 고르세요"}
      </button>
    </div>
  );
  return (
    <BottomSheet open={open} onClose={onClose} head={head} foot={foot} label="근무 변경">
      <div className="ui-lbl">자주 쓰는 것</div>
      <div className="ui-codes" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
        {quick.map((o) => (
          <button key={o} className={"ui-code quick" + (pick === o ? " sel" : "")} onClick={() => setPick(o)}>
            <span className={"c k-" + kindOf(o)}>{o}</span>
          </button>
        ))}
      </div>
      <div className="ui-lbl">교번으로 바꾸기</div>
      <div className="ui-codes">
        {rest.map((o) => (
          <button key={o} className={"ui-code quick" + (pick === o ? " sel" : "")} onClick={() => setPick(o)}>
            <span className={"c k-" + kindOf(o)}>{o}</span>
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
