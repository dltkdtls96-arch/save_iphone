// 전체 › 수정 › 사람 누르면 열리는 편집 창
//  · 맨 위: 날짜 + 그 사람 지금 근무
//  · 교번 / 이름 탭
//  · 교번은 자주 쓰는 것 · 주간 · 야간 · 비번 자리 · 휴무 자리 순서, 칸 아래 = 그 날 그 교번인 사람
//  · 바닥(항상 보임): 하루만 / 앞으로 계속 + 결과 미리보기 + 적용 버튼
import React from "react";
import { X, RotateCcw } from "lucide-react";
import BottomSheet from "./ui/BottomSheet";
import { krDate } from "./ui/DateBar";
import { ro } from "./ui/josa";

const QUICK = ["휴가", "교육", "비번", "휴"];
const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();
export const dispCode = (c) => {
  const s = String(c || "");
  return /^\d+d$/i.test(s) ? s.replace(/d$/i, "D") : s;
};
const numOf = (c) => {
  const m = String(c).match(/\d+/);
  return m ? +m[0] : 999;
};
const sortCodes = (a, b) => {
  const ga = /^대/.test(a) ? 1 : 0,
    gb = /^대/.test(b) ? 1 : 0;
  return ga - gb || numOf(a) - numOf(b);
};

export default function PersonEditSheet({
  open,
  onClose,
  date,
  name,
  currentCode,
  baseCode,
  baseName,
  curTimes,
  hasTodayCode,
  hasTodayName,
  nameList,
  codeList,
  codeOwnerMap,
  codeKind,
  onApply,
  onResetToday,
  initTab,
  initScope,
}) {
  const [tab, setTab] = React.useState("code");
  const [code, setCode] = React.useState("");
  const [scope, setScope] = React.useState("today");
  const [q, setQ] = React.useState("");
  React.useEffect(() => {
    if (open) {
      setTab(initTab || (hasTodayName && !hasTodayCode ? "name" : "code"));
      setCode("");
      setScope(initScope || "today");
      setQ(name || "");
    }
  }, [open, name]);

  const owners = codeOwnerMap || {};
  const inTable = (c) => Object.prototype.hasOwnProperty.call(owners, c);
  const sections = React.useMemo(() => {
    const all = Array.from(new Set(codeList || []));
    const table = all.filter(inTable);
    const by = (k) => table.filter((c) => codeKind(c) === k).sort(sortCodes);
    return [
      { title: "자주 쓰는 것", quick: true, list: QUICK.filter((c) => all.includes(c) && !inTable(c)) },
      { title: "주간 · 대기", list: [...by("day"), ...by("dae")] },
      { title: "야간", list: by("night") },
      { title: "비번 자리", list: by("off") },
      { title: "휴무 자리", list: by("hol") },
    ].filter((s) => s.list.length);
  }, [codeList, codeOwnerMap, codeKind]);

  if (!open || !date) return null;

  // ── 교번 탭 계산 ──
  const codeChanged = !!code && norm(code) !== norm(currentCode);
  const codeOnlyToday = !!code && !inTable(code);
  const swapWith = codeChanged && !codeOnlyToday ? owners[code] || "" : "";
  const swapOther = swapWith && swapWith !== name ? swapWith : "";
  // ── 이름 탭 계산 ──
  const qq = q.replace(/\s+/g, " ").trim();
  const nameChanged = !!qq && norm(qq) !== norm(name);
  const sameNames = (nameList || []).filter((n) => norm(n) === norm(qq) && norm(n) !== norm(name));
  const nameSwap = sameNames.length === 1 ? sameNames[0] : "";
  const ambiguous = sameNames.length > 1;
  const suggestions = qq
    ? (nameList || []).filter((n) => n.includes(qq) && norm(n) !== norm(name)).slice(0, 12)
    : [];

  const isCode = tab === "code";
  const permDisabled = isCode ? codeOnlyToday : ambiguous;
  const effScope = permDisabled ? "today" : scope;
  const changed = isCode ? codeChanged : nameChanged && !ambiguous;
  const md = `${date.getMonth() + 1}월 ${date.getDate()}일`;

  let note = "",
    btn = "",
    btnKind = "primary",
    warn = null;
  if (isCode) {
    if (!code) btn = "바꿀 교번을 고르세요";
    else if (!codeChanged) btn = "지금과 같은 교번이에요";
    else if (effScope === "today") {
      btn = `하루만 ${ro(dispCode(code))} 바꾸기`;
      note = `${name} ${dispCode(currentCode)}에서 ${ro(dispCode(code))} · ${md}만 바뀌어요`;
    } else if (swapOther) {
      btn = `${swapOther}님과 자리 바꾸기`;
      btnKind = "warn";
      warn = (
        <>
          {md}부터 두 사람 자리가 바뀌어요 (이후 모든 날짜)
          <br />
          <b>{name}</b> {dispCode(currentCode)}에서 <b>{ro(dispCode(code))}</b>
          <br />
          <b>{swapOther}</b> {dispCode(code)}에서 <b>{ro(dispCode(currentCode))}</b>
        </>
      );
    } else {
      btn = `앞으로 ${ro(dispCode(code))} 바꾸기`;
      btnKind = "warn";
      warn = <>{md}부터 이후 모든 날짜에 적용돼요</>;
    }
  } else {
    if (!nameChanged) btn = "새 이름을 입력하세요";
    else if (ambiguous) btn = "같은 이름이 여러 명이에요";
    else if (effScope === "today") {
      btn = `${md}만 이름 바꾸기`;
      note = `"${name}" 대신 "${qq}" · ${md}만 바뀌어요`;
    } else if (nameSwap) {
      btn = `${nameSwap}님과 자리 바꾸기`;
      btnKind = "warn";
      warn = (
        <>
          <b>{name}</b> ↔ <b>{nameSwap}</b> 두 사람 자리를 서로 바꿔요 (교번도 같이 바뀜)
        </>
      );
    } else {
      btn = `이름을 "${qq}"(으)로 바꾸기`;
      btnKind = "warn";
      warn = <>이 자리의 이름을 앞으로 계속 "{qq}"로 바꿔요 (오타 수정·인사이동)</>;
    }
  }

  const apply = () => {
    if (!changed) return;
    const sc = effScope === "today" ? "today" : "permanent";
    if (isCode) onApply?.({ newName: null, newCode: code }, sc);
    else onApply?.({ newName: nameSwap && sc === "permanent" ? nameSwap : qq, newCode: null }, sc);
    onClose?.();
  };
  const hasOv = isCode ? hasTodayCode : hasTodayName;

  const head = (
    <>
      <div className="ui-between" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div className="ui-sub">{krDate(date)}</div>
          <div style={{ fontSize: 19, fontWeight: 800, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {name} <span className={"k-" + (codeKind(currentCode) || "day")}>{dispCode(currentCode) || "—"}</span>{" "}
            <span className="ui-muted" style={{ fontSize: 13.5, fontWeight: 600 }}>
              {curTimes}
            </span>
          </div>
        </div>
        <button className="ui-iconbtn" aria-label="닫기" onClick={onClose}>
          <X size={17} />
        </button>
      </div>
      {hasOv && (
        <div className="ui-warnbox ui-between" style={{ marginTop: 8 }}>
          <span>
            {md}만 바뀐 상태 · 원래 <b>{isCode ? dispCode(baseCode) : baseName}</b>
          </span>
          <button
            className="ui-pill"
            style={{ height: 32 }}
            onClick={() => {
              onResetToday?.(isCode ? "code" : "name");
            }}
          >
            <RotateCcw size={14} />
            원래대로
          </button>
        </div>
      )}
      <div className="ui-seg" role="tablist" style={{ marginTop: 10, "--i": tab === "code" ? 0 : 1, "--n": 2 }}>
        {[
          ["code", "교번"],
          ["name", "이름"],
        ].map(([k, t]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {t}
          </button>
        ))}
      </div>
    </>
  );

  const foot = (
    <>
      <div className="ui-scope">
        <button aria-pressed={effScope === "today"} onClick={() => setScope("today")}>
          <b>{md} 하루만</b>
          <small>휴가·대근·교육 등</small>
        </button>
        <button aria-pressed={effScope === "perm"} disabled={permDisabled} onClick={() => setScope("perm")}>
          <b>앞으로 계속</b>
          <small>{isCode ? (codeOnlyToday ? "하루만 가능" : "자리 교환") : nameSwap ? "자리 교환" : "개명·오타"}</small>
        </button>
      </div>
      {warn ? <div className="ui-warnbox">{warn}</div> : note ? <div className="ui-note">{note}</div> : null}
      <button className={"ui-btn " + btnKind} style={{ marginTop: 8 }} disabled={!changed} onClick={apply}>
        {btn}
      </button>
    </>
  );

  return (
    <BottomSheet open={open} onClose={onClose} head={head} foot={foot} tall label="근무자 편집">
      {isCode ? (
        <>
          <div className="ui-muted" style={{ fontSize: 12, marginTop: 6 }}>
            칸 아래 이름 = {md} 그 교번인 사람
          </div>
          {sections.map((s) => (
            <div key={s.title}>
              <div className="ui-lbl">{s.title}</div>
              <div className="ui-codes" style={s.quick ? { gridTemplateColumns: "repeat(4, minmax(0,1fr))" } : undefined}>
                {s.list.map((c) => {
                  const cur = norm(c) === norm(currentCode);
                  const sel = norm(c) === norm(code);
                  const k = s.quick ? (c === "휴" ? "hol" : c === "비번" ? "off" : "etc") : codeKind(c);
                  return (
                    <button
                      key={c}
                      className={"ui-code" + (s.quick ? " quick" : "") + (sel ? " sel" : cur ? " cur" : "")}
                      onClick={() => setCode(c)}
                      aria-pressed={sel}
                    >
                      <span className={"c k-" + k}>{dispCode(c)}</span>
                      {!s.quick && <span className="o">{cur ? "지금" : owners[c] || ""}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      ) : (
        <>
          <div className="ui-lbl">새 이름</div>
          <input className="ui-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름 입력" />
          {suggestions.length > 0 && (
            <div className="ui-namelist">
              {suggestions.map((n) => (
                <button key={n} onClick={() => setQ(n)}>
                  {n}
                </button>
              ))}
            </div>
          )}
          <div className="ui-note" style={{ textAlign: "left" }}>
            · 명단에 없는 이름: 이름만 바뀌어요 (오타·인사이동)
            <br />· 명단에 있는 이름 + 앞으로 계속: 두 사람 자리가 바뀌어요
          </div>
        </>
      )}
    </BottomSheet>
  );
}
