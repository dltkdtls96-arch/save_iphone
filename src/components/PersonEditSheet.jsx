// 전체 › 수정 › 사람 누르면 열리는 창 — 달력 "다이아 바꾸기"와 같은 모양
//  · 위: 이름·날짜 / 근무 바꾸기 · 지금 근무
//  · [교번 | 이름]  [이날만 | 앞으로 계속]
//  · 교번: 자주 쓰는 것 · 주간 · 야간 · 대기 · 비번 자리 · 휴무 자리
//    칸 아래 = 이날만이면 출근 시각, 앞으로 계속이면 그 자리 사람
//  · 고르면 아래 미리보기 (4D → 22D · 출근·퇴근 / 두 사람 자리 바뀜)
import React from "react";
import { RotateCcw } from "lucide-react";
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
  timeOf,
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
      setScope(initScope === "perm" ? "perm" : "today");
      setQ(name || "");
    }
  }, [open, name]);

  const owners = codeOwnerMap || {};
  const inTable = (c) => Object.prototype.hasOwnProperty.call(owners, c);
  const groups = React.useMemo(() => {
    const all = Array.from(new Set(codeList || []));
    const table = all.filter(inTable);
    const by = (k) => table.filter((c) => codeKind(c) === k).sort(sortCodes);
    return [
      { t: "주간", list: by("day") },
      { t: "야간", list: by("night") },
      { t: "대기", list: by("dae") },
      { t: "비번 자리", list: by("off") },
      { t: "휴무 자리", list: by("hol") },
    ].filter((s) => s.list.length);
  }, [codeList, codeOwnerMap, codeKind]);
  const quick = React.useMemo(() => QUICK.filter((c) => (codeList || []).includes(c) && !inTable(c)), [codeList, codeOwnerMap]);

  if (!open || !date) return null;
  const tm = (c) => (timeOf ? timeOf(c) : null) || null;
  const hasT = (t) => t?.in && t.in !== "-";

  // ── 교번 ──
  const codeChanged = !!code && norm(code) !== norm(currentCode);
  const codeOnlyToday = !!code && !inTable(code);
  const swapWith = codeChanged && !codeOnlyToday ? owners[code] || "" : "";
  const swapOther = swapWith && swapWith !== name ? swapWith : "";
  // ── 이름 ──
  const qq = q.replace(/\s+/g, " ").trim();
  const nameChanged = !!qq && norm(qq) !== norm(name);
  const sameNames = (nameList || []).filter((n) => norm(n) === norm(qq) && norm(n) !== norm(name));
  const nameSwap = sameNames.length === 1 ? sameNames[0] : "";
  const ambiguous = sameNames.length > 1;
  const suggestions = qq ? (nameList || []).filter((n) => n.includes(qq) && norm(n) !== norm(name)).slice(0, 12) : [];

  const isCode = tab === "code";
  const permDisabled = isCode ? codeOnlyToday : ambiguous;
  const effScope = permDisabled ? "today" : scope;
  const perm = effScope === "perm";
  const changed = isCode ? codeChanged : nameChanged && !ambiguous;
  const md = `${date.getMonth() + 1}월 ${date.getDate()}일`;

  let btn = "",
    btnKind = "primary";
  if (isCode) {
    if (!code) btn = "바꿀 근무를 고르세요";
    else if (!codeChanged) btn = "지금과 같은 근무예요";
    else if (!perm) btn = `${ro(dispCode(code))} 바꾸기`;
    else if (swapOther) {
      btn = `${swapOther}님과 자리 바꾸기`;
      btnKind = "warn";
    } else {
      btn = `앞으로 ${ro(dispCode(code))} 바꾸기`;
      btnKind = "warn";
    }
  } else {
    if (!nameChanged) btn = "새 이름을 입력하세요";
    else if (ambiguous) btn = "같은 이름이 여러 명이에요";
    else if (!perm) btn = `${md}만 이름 바꾸기`;
    else if (nameSwap) {
      btn = `${nameSwap}님과 자리 바꾸기`;
      btnKind = "warn";
    } else {
      btn = `이름을 "${qq}"(으)로 바꾸기`;
      btnKind = "warn";
    }
  }

  const apply = () => {
    if (!changed) return;
    const sc = perm ? "permanent" : "today";
    if (isCode) onApply?.({ newName: null, newCode: code }, sc);
    else onApply?.({ newName: nameSwap && sc === "permanent" ? nameSwap : qq, newCode: null }, sc);
    onClose?.();
  };
  const hasOv = isCode ? hasTodayCode : hasTodayName;
  const curT = tm(currentCode);

  const head = (
    <div>
      <div className="ui-sub">
        {name} · {krDate(date)} ·{" "}
        <b style={{ color: perm ? "var(--accent-orange, #ff9f0a)" : "var(--accent)" }}>{perm ? `${md}부터 계속` : "이날만"}</b>
      </div>
      <div className="ui-between" style={{ marginTop: 2 }}>
        <div style={{ fontSize: "calc(20px * var(--ui-fs, 1))", fontWeight: 800 }}>{isCode ? "근무 바꾸기" : "이름 바꾸기"}</div>
        <div className="ui-sub" style={{ whiteSpace: "nowrap" }}>
          지금{" "}
          <b className={"k-" + (codeKind(currentCode) || "day")} style={{ fontSize: 15 }}>
            {(hasTodayCode ? "*" : "") + (dispCode(currentCode) || "-")}
          </b>
          {hasT(curT) ? ` ${curT.in}~${curT.out && curT.out !== "-" ? curT.out : ""}` : curTimes && !timeOf ? ` ${curTimes}` : ""}
        </div>
      </div>
      {hasOv && (
        <div className="pe-ov">
          <span>
            {md}만 바뀐 상태 · 원래 <b>{isCode ? dispCode(baseCode) : baseName}</b>
          </span>
          <button className="pe-ovbtn" onClick={() => onResetToday?.(isCode ? "code" : "name")}>
            <RotateCcw size={13} />
            원래대로
          </button>
        </div>
      )}
      <div className="pe-segs">
        <div className="ui-seg" role="tablist" style={{ "--i": isCode ? 0 : 1, "--n": 2 }}>
          {[
            ["code", "근무"],
            ["name", "이름"],
          ].map(([k, t]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {t}
            </button>
          ))}
        </div>
        <div className="ui-seg" role="tablist" style={{ "--i": perm ? 1 : 0, "--n": 2 }}>
          <button role="tab" aria-selected={!perm} onClick={() => setScope("today")}>
            이날만
          </button>
          <button role="tab" aria-selected={perm} disabled={permDisabled} onClick={() => setScope("perm")}>
            앞으로 계속
          </button>
        </div>
      </div>
    </div>
  );

  const foot = (
    <button className={"ui-btn " + btnKind} style={{ width: "100%" }} disabled={!changed} onClick={apply}>
      {btn}
    </button>
  );

  const cell = (c) => {
    const cur = norm(c) === norm(currentCode);
    const sel = norm(c) === norm(code);
    const t = tm(c);
    const sub = cur ? "지금" : perm ? owners[c] || "" : hasT(t) ? t.in : owners[c] || "";
    return (
      <button key={c} className={"ui-code ds-code" + (sel ? " sel" : cur ? " cur" : "")} onClick={() => setCode(c)} aria-pressed={sel}>
        <span className={"c k-" + codeKind(c)}>{dispCode(c)}</span>
        {sub && <span className="o">{sub}</span>}
      </button>
    );
  };

  // 미리보기
  let prev = null;
  if (isCode && codeChanged) {
    const pt = tm(code);
    if (!perm) {
      prev = (
        <div className="ds-prev">
          <div className="ds-prev-r">
            <b className={"k-" + codeKind(currentCode)}>{dispCode(currentCode) || "-"}</b>
            <span className="ar">→</span>
            <b className={"big k-" + codeKind(code)}>{dispCode(code)}</b>
            <span className="sp" />
            <span className="tm">{hasT(pt) ? `출근 ${pt.in}${pt.out && pt.out !== "-" ? ` · 퇴근 ${pt.out}` : ""}` : "출퇴근 없음"}</span>
          </div>
          <div className="ds-prev-n">{krDate(date)} 하루만 바뀌어요. 다른 날은 그대로예요.</div>
        </div>
      );
    } else {
      prev = (
        <div className="ds-prev warn">
          {swapOther ? (
            <div className="pe-swap">
              <div>
                <span className="n">{name}</span>
                <b className={"k-" + codeKind(currentCode)}>{dispCode(currentCode)}</b>
                <span className="ar">→</span>
                <b className={"k-" + codeKind(code)}>{dispCode(code)}</b>
              </div>
              <div>
                <span className="n">{swapOther}</span>
                <b className={"k-" + codeKind(code)}>{dispCode(code)}</b>
                <span className="ar">→</span>
                <b className={"k-" + codeKind(currentCode)}>{dispCode(currentCode)}</b>
              </div>
            </div>
          ) : (
            <div className="ds-prev-r">
              <b className={"k-" + codeKind(currentCode)}>{dispCode(currentCode)}</b>
              <span className="ar">→</span>
              <b className={"big k-" + codeKind(code)}>{dispCode(code)}</b>
            </div>
          )}
          <div className="ds-prev-n">
            {md}부터 이후 모든 날짜에 적용돼요{swapOther ? " · 두 사람 자리가 서로 바뀌어요" : ""}
          </div>
        </div>
      );
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} head={head} foot={foot} tall label="근무 바꾸기">
      {isCode ? (
        <>
          {!perm && quick.length > 0 && (
            <>
              <div className="ui-lbl">자주 쓰는 것</div>
              <div className="ui-codes" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
                {quick.map((c) => (
                  <button key={c} className={"ui-code quick" + (norm(c) === norm(code) ? " sel" : "")} onClick={() => setCode(c)}>
                    <span className={"c k-" + (c === "휴" ? "hol" : c === "비번" ? "off" : "etc")}>{c}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {groups.map((g, i) => (
            <React.Fragment key={g.t}>
              <div className="ui-lbl">
                {g.t}
                {i === 0 && <span style={{ fontWeight: 600, opacity: 0.75 }}> · 칸 아래는 {perm ? `${md} 그 자리 사람` : "출근 시각"}</span>}
              </div>
              <div className="ui-codes ds-grid">{g.list.map(cell)}</div>
            </React.Fragment>
          ))}
          {prev}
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
          {nameChanged && !ambiguous && (
            <div className={"ds-prev" + (perm ? " warn" : "")}>
              <div className="ds-prev-r">
                <b>{name}</b>
                <span className="ar">{perm && nameSwap ? "⇄" : "→"}</span>
                <b className="big">{qq}</b>
              </div>
              <div className="ds-prev-n">
                {!perm
                  ? `${md}만 "${qq}"(으)로 보여요`
                  : nameSwap
                  ? "두 사람 자리를 서로 바꿔요 (근무도 같이 바뀜)"
                  : "이 자리 이름을 앞으로 계속 바꿔요 (오타·인사이동)"}
              </div>
            </div>
          )}
          <div className="ui-note" style={{ textAlign: "left", marginTop: 10 }}>
            · 명단에 없는 이름: 이름만 바뀌어요 (오타·인사이동)
            <br />· 명단에 있는 이름 + 앞으로 계속: 두 사람 자리가 바뀌어요
          </div>
        </>
      )}
    </BottomSheet>
  );
}
