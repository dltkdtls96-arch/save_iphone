// 전체 › 사람 꾹 누르기
//  · PersonActionSheet: 무엇을 바꿀지 (이날만 / 맞바꾸기 / 교번 자리 옮기기 / 이름)
//  · SwapSheet: 다른 사람과 맞바꾸기 — 하루만 · 기간 · 앞으로 계속 + 7일 미리보기
import React from "react";
import { CalendarDays, ArrowLeftRight, CornerDownRight, PencilLine, ChevronRight, Search } from "lucide-react";
import BottomSheet from "./ui/BottomSheet";
import { krDate } from "./ui/DateBar";

const WK = ["일", "월", "화", "수", "목", "금", "토"];
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s) => {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const addD = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const dayDiff = (a, b) => Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);

export function PersonActionSheet({ open, onClose, name, label, kind, date, monthCount, onPick }) {
  if (!open) return null;
  const Opt = ({ k, icon, color, t, d, small }) => (
    <button type="button" className={"pa-opt" + (small ? " small" : "")} onClick={() => onPick(k)}>
      <span className="ic" style={{ background: color + "22", color }}>
        {icon}
      </span>
      <span className="tx">
        <b>{t}</b>
        {d && <small>{d}</small>}
      </span>
      <ChevronRight size={18} className="chev" />
    </button>
  );
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      label="바꾸기"
      head={
        <div>
          <div className="ui-between">
            <span className="pa-who">
              <b className={"k-" + kind}>{label}</b> {name}
            </span>
            <span className="ui-sub">{krDate(date)} 기준</span>
          </div>
          <div style={{ fontSize: "calc(21px * var(--ui-fs, 1))", fontWeight: 800, marginTop: 10 }}>무엇을 바꿀까요?</div>
        </div>
      }
    >
      <Opt k="day" icon={<CalendarDays size={18} />} color="#ff9f0a" t="이날만 근무 바꾸기" d={`휴가·교육·다른 다이아 · ${krDate(date)} 하루`} />
      <Opt k="swap" icon={<ArrowLeftRight size={18} />} color="#4b91f7" t="다른 사람과 맞바꾸기" d="두 사람 근무를 서로 교환 · 하루 / 기간 / 계속" />
      <Opt k="move" icon={<CornerDownRight size={18} />} color="#30d158" t="교번 자리 옮기기 (통교번)" d="이 사람을 다른 교번 자리로 · 그날부터 쭉" />
      <Opt k="name" icon={<PencilLine size={18} />} color="#98a2b3" t="이름 바꾸기" small />
      {monthCount > 0 && <div className="pa-note">이번 달 {name} 변경 {monthCount}건</div>}
    </BottomSheet>
  );
}

export function SwapSheet({ open, onClose, name, date, people, labelAt, onApply }) {
  const [q, setQ] = React.useState("");
  const [partner, setPartner] = React.useState("");
  const [scope, setScope] = React.useState("range");
  const [from, setFrom] = React.useState(() => ymd(date || new Date()));
  const [to, setTo] = React.useState(() => ymd(addD(date || new Date(), 6)));
  React.useEffect(() => {
    if (!open) return;
    setQ("");
    setPartner("");
    setScope("range");
    const d0 = date || new Date();
    setFrom(ymd(d0));
    setTo(ymd(addD(d0, 6)));
  }, [open, name]);
  if (!open) return null;

  const f = parse(from) || date;
  const t0 = parse(to) || f;
  const t = scope === "day" ? f : scope === "perm" ? addD(f, 6) : t0 < f ? f : t0;
  const n = dayDiff(f, t) + 1;
  const shown = Math.min(n, 7);
  const days = Array.from({ length: shown }, (_, i) => addD(f, i));

  const qq = q.replace(/\s+/g, "");
  const list = (people || [])
    .filter((p) => p.name !== name)
    .filter((p) => !qq || p.name.includes(qq) || String(p.label).toLowerCase().includes(qq.toLowerCase()))
    .slice(0, qq ? 30 : 14);

  const cellsFor = (who, other) =>
    days.map((d) => {
      const a = labelAt(who, d);
      const b = labelAt(other, d);
      const skip = scope !== "perm" && (a.over || b.over);
      const after = skip ? a : b;
      const ch = !skip && a.label !== b.label;
      return (
        <div key={who + ymd(d)} className={"sw-c" + (ch ? " ch" : "") + (skip ? " skip" : "")}>
          <span className={"k-" + after.kind}>{after.label || "-"}</span>
          {ch && <s>{a.label}</s>}
        </div>
      );
    });

  const btn = !partner ? "누구랑 바꿀지 고르세요" : scope === "day" ? "하루 맞바꾸기" : scope === "perm" ? "앞으로 계속 맞바꾸기" : `${n}일 맞바꾸기`;
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      tall
      label="맞바꾸기"
      head={
        <div>
          <div className="ui-sub">
            {name} ⇄ {partner || "?"}
          </div>
          <div style={{ fontSize: "calc(21px * var(--ui-fs, 1))", fontWeight: 800, marginTop: 2 }}>다른 사람과 맞바꾸기</div>
        </div>
      }
      foot={
        <div style={{ display: "flex", gap: 8 }}>
          <button className="ui-btn ghost" style={{ flex: 1 }} onClick={onClose}>
            취소
          </button>
          <button className="ui-btn primary" style={{ flex: 2 }} disabled={!partner} onClick={() => partner && onApply({ partner, scope, from: f, to: t })}>
            {btn}
          </button>
        </div>
      }
    >
      <div className="ui-lbl" style={{ marginTop: 2 }}>
        누구랑?
      </div>
      <label className="sw-search">
        <Search size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름·교번으로 찾기" />
      </label>
      <div className="sw-chips">
        {list.map((p) => (
          <button key={p.name} type="button" className={"sw-chip" + (partner === p.name ? " on" : "")} onClick={() => setPartner(p.name)}>
            <b className={partner === p.name ? "" : "k-" + p.kind}>{p.label}</b> {p.name}
          </button>
        ))}
        {!list.length && <span className="ui-muted" style={{ fontSize: 13 }}>찾는 사람이 없어요</span>}
      </div>
      <div className="ui-lbl">언제까지?</div>
      <div className="ui-seg" style={{ "--i": ["day", "range", "perm"].indexOf(scope), "--n": 3 }}>
        <button type="button" aria-selected={scope === "day"} onClick={() => setScope("day")}>
          하루만
        </button>
        <button type="button" aria-selected={scope === "range"} onClick={() => setScope("range")}>
          기간
        </button>
        <button type="button" aria-selected={scope === "perm"} onClick={() => setScope("perm")}>
          앞으로 계속
        </button>
      </div>
      <div className="sw-dates">
        <label>
          <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
          <b>{krDate(f)}</b>
        </label>
        {scope === "range" && (
          <>
            <span className="ui-muted">~</span>
            <label>
              <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
              <b>{krDate(t)}</b>
            </label>
            <span className="sw-n">{n}일</span>
          </>
        )}
        {scope === "perm" && <span className="ui-muted" style={{ fontSize: 13 }}>부터 쭉</span>}
      </div>
      {partner && (
        <>
          <div className="ui-lbl">
            미리보기 <span style={{ fontWeight: 600, opacity: 0.75 }}>· 파란 테두리 = 바뀌는 날, 작은 글씨 = 원래</span>
          </div>
          <div className="sw-strip" style={{ gridTemplateColumns: `52px repeat(${shown}, 1fr)` }}>
            <span />
            {days.map((d) => (
              <span key={ymd(d)} className="sw-h">
                {d.getDate()}
                <br />
                {WK[d.getDay()]}
              </span>
            ))}
            <span className="sw-n2">{name}</span>
            {cellsFor(name, partner)}
            <span className="sw-n2">{partner}</span>
            {cellsFor(partner, name)}
          </div>
          {n > 7 && <div className="ui-muted" style={{ fontSize: 12, marginTop: 4 }}>처음 7일만 보여요 · 모두 {n}일</div>}
          <div className="ui-muted" style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.5 }}>
            {scope === "perm"
              ? "두 사람의 교번표 자리가 서로 바뀌어요. 그날부터 계속 적용돼요."
              : "기간이 끝나면 두 사람 모두 원래 교번으로 돌아가요. 휴가 같은 하루 변경이 있는 날은 건드리지 않아요."}
          </div>
        </>
      )}
    </BottomSheet>
  );
}
