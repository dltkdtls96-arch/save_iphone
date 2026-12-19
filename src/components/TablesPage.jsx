// 설정 › 교번표 — 지금 교번표 · 예약한 새 교번표 · 지난 교번표, 새 교번표 추가 (파일 → 시작일·기준 → 확인)
import React from "react";
import { Plus, Upload, Package, AlertTriangle, Download } from "lucide-react";
import BottomSheet from "./ui/BottomSheet";
import { loadZipToCommonMap } from "../dataEngine";
import { buildPack, rowFromPack, withBase, parseYmd, ymdOf, suggestBase } from "../tableVersions";

const WK = ["일", "월", "화", "수", "목", "금", "토"];
const kr = (s) => {
  const d = parseYmd(s);
  return d ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WK[d.getDay()]})` : "-";
};
const krS = (s) => {
  const d = parseYmd(s);
  return d ? `${d.getMonth() + 1}월 ${d.getDate()}일 (${WK[d.getDay()]})` : "-";
};
const krY = (s) => {
  const d = parseYmd(s);
  if (!d) return "-";
  return (d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : "") + krS(s);
};
const addDays = (s, n) => {
  const d = parseYmd(s) || new Date();
  d.setDate(d.getDate() + n);
  return ymdOf(d);
};
const labelOf = (dia) => (dia == null ? "" : typeof dia === "number" ? `${dia}D` : String(dia).replace(/\s+/g, ""));
const diaCount = (c) => new Set((c?.gyobun || []).filter((g) => /^\d+d$/i.test(String(g)))).size;

export function TablesPage({ depot, common, onAdd, onEdit, onDelete, offer, onAuto, autoBusy }) {
  const today = ymdOf(new Date());
  const nx = common?.next;
  const pv = common?.prev;
  const dleft = nx ? Math.round((parseYmd(nx.start) - parseYmd(today)) / 86400000) : 0;
  if (!common?.names?.length)
    return (
      <div className="sp-wrap">
        <div className="sp-card sp-note">이 소속({depot})은 교번표 파일(ZIP)로 쓰는 소속이 아니라서 새 교번표를 넣을 수 없어요.</div>
      </div>
    );
  return (
    <div className="sp-wrap">
      <div className="tb-card cur">
        <div className="tb-r">
          <span className="sp-bdg g">● 지금 쓰는 중</span>
          <span className="sp-flex" />
          {nx && <span className="sp-sub">{krS(addDays(nx.start, -1))}까지</span>}
        </div>
        <div className="tb-t">{common.label || "기존 교번표"}</div>
        <div className="sp-note">
          {diaCount(common)} 다이아 · {common.names.length}명{common.since ? ` · ${kr(common.since)}부터` : ""}
        </div>
      </div>
      {nx && (
        <>
          <div className="tb-arrow">↓ {krS(nx.start)} 첫차부터 자동으로 바뀌어요</div>
          <div className="tb-card next">
            <div className="tb-r">
              <span className="sp-bdg b">새 교번표 · {dleft > 0 ? `D-${dleft}` : "오늘"}</span>
              <span className="sp-flex" />
              <span className="sp-sub">{kr(nx.start)}부터</span>
            </div>
            <div className="tb-t">{nx.label || "새 교번표"}</div>
            <div className="sp-note">
              {diaCount(nx.common)} 다이아 · {nx.common?.names?.length || 0}명 · 기준:{" "}
              {nx.base?.mode === "date" ? `${krY(nx.base.date)} 첫 줄부터` : `${krY(nx.common?.baseDate)} ${nx.common?.baseName} = ${labelOf(nx.common?.baseCode).replace(/d$/i, "D")}`}
            </div>
            <div className="sp-btns" style={{ marginTop: 10 }}>
              <button type="button" className="ui-btn primary" style={{ flex: "1 1 auto", width: "auto", whiteSpace: "nowrap" }} onClick={onEdit}>
                내 근무 보기·고치기
              </button>
              <button
                type="button"
                className="ui-btn"
                style={{ color: "#ff5a5f", flex: "0 0 auto", width: "auto", padding: "0 20px", whiteSpace: "nowrap" }}
                onClick={() => window.confirm("넣어 둔 새 교번표를 뺄까요? 기존 교번표로 계속 써요.") && onDelete()}
              >
                빼기
              </button>
            </div>
          </div>
        </>
      )}
      {pv && (
        <div className="sp-group" style={{ marginTop: 12 }}>
          <div className="sp-row">
            <span className="sp-sub">예전 교번표</span>
            <span className="sp-flex" />
            <span style={{ fontWeight: 700, fontSize: 13.5 }}>
              {pv.label || "기존 교번표"} · {krS(pv.until)}까지
            </span>
          </div>
        </div>
      )}
      {!nx && offer && (
        <div className="tb-card offer">
          <div className="tb-r">
            <span className="sp-bdg b">🆕 새 교번표가 나왔어요</span>
          </div>
          <div className="tb-t">{offer.label}</div>
          <div className="sp-note">{kr(offer.start)} 첫차부터 쓰는 교번표예요</div>
          <button type="button" className="ui-btn primary tb-auto" disabled={autoBusy} onClick={onAuto}>
            {autoBusy ? (
              <>
                <span className="tb-spin" /> 받는 중…
              </>
            ) : (
              <>
                <Download size={17} /> 새 교번표 넣기
              </>
            )}
          </button>
          <div className="sp-note" style={{ marginTop: 8, textAlign: "center" }}>
            넣어 두면 그날 첫차부터 자동으로 바뀌어요
          </div>
        </div>
      )}
      {!nx && (
        <button type="button" className={"sp-dash" + (offer ? " sub" : "")} onClick={onAdd}>
          {offer ? (
            <>
              <Upload size={15} /> 직접 넣기 (날짜·기준 바꾸기 · ZIP 파일)
            </>
          ) : (
            <>
              <Plus size={17} /> 새 교번표 넣기 (ZIP 파일)
            </>
          )}
        </button>
      )}
      <div className="sp-note" style={{ marginTop: 12, padding: "0 4px" }}>
        기존 교번표랑 새 교번표를 넣어 두면, 바뀌는 날 첫차부터 자동으로 새 교번표로 바뀌어요. 달력에서 그 날짜로 넘겨 보면 미리 볼 수 있어요. 휴가·교육 같은 하루 변경, 전화번호·강조색은 그대로 남아요.
      </div>
    </div>
  );
}

export function NewTableSheet({ open, onClose, depotKey, depot, curCommon, editNext, bundled, autoBundled, myName, oldLabelAt, kindOf, onSave }) {
  const [step, setStep] = React.useState(1);
  const [loading, setLoading] = React.useState("");
  const [err, setErr] = React.useState("");
  const [file, setFile] = React.useState(null);
  const [map, setMap] = React.useState(null);
  const [start, setStart] = React.useState("");
  const [mode, setMode] = React.useState("person");
  const [bDate, setBDate] = React.useState("");
  const [bName, setBName] = React.useState("");
  const [bCode, setBCode] = React.useState("");
  const [label, setLabel] = React.useState("");
  const fileBase = React.useRef(null);
  const [suggested, setSuggested] = React.useState(null);

  React.useEffect(() => {
    if (!open) return;
    setErr("");
    setLoading("");
    if (editNext) {
      const c = editNext.common;
      setMap(null);
      setFile(null);
      setStart(editNext.start);
      setLabel(editNext.label || "");
      const b = editNext.base || { mode: "person", date: c.baseDate, name: c.baseName, code: c.baseCode };
      setMode(b.mode || "person");
      setBDate(b.date || c.baseDate);
      setBName(b.name || c.baseName || "");
      setBCode(b.code || c.baseCode || "");
      fileBase.current = editNext.fileBase || { baseDate: c.baseDate, baseName: c.baseName, baseCode: c.baseCode };
      setStep(2);
    } else {
      setStep(1);
      setMap(null);
      setFile(null);
      setLabel("");
      if (autoBundled && bundled) loadBundled(); // 처음 설정에서 이어서 → 파일은 바로 받아서 2단계부터
    }
  }, [open]);

  const nextCommon0 = editNext ? editNext.common : map?.[depotKey];
  const tomorrow = addDays(ymdOf(new Date()), 1);

  const loadFile = async (f, hintStart, hintLabel) => {
    setErr("");
    setLoading("파일 읽는 중…");
    try {
      const m = await loadZipToCommonMap(f, null, "next");
      const c = m?.[depotKey];
      if (!c?.names?.length) throw new Error(`이 파일에 ${depot} 교번표가 없어요`);
      setMap(m);
      setFile(f);
      fileBase.current = { baseDate: c.baseDate, baseName: c.baseName, baseCode: c.baseCode };
      const st = hintStart && hintStart >= tomorrow ? hintStart : c.baseDate && c.baseDate >= tomorrow ? c.baseDate : tomorrow;
      setStart(st);
      // 기준 추천: 내 이름으로 "바뀌는 날에 나 = ○D" (파일 기준으로 계산)
      const sb = suggestBase(c, myName, st);
      setMode("person");
      setBDate(sb.date || st);
      setBName(sb.name || c.baseName || c.names[0]);
      setBCode(sb.code || c.baseCode || c.gyobun[0]);
      setSuggested(sb.mine ? sb : null);
      setLabel(hintLabel || `${(parseYmd(st) || new Date()).getFullYear()} 개편 교번표`);
      setStep(2);
    } catch (e) {
      setErr(e.message || "파일을 읽지 못했어요");
    } finally {
      setLoading("");
    }
  };
  const loadBundled = async () => {
    setErr("");
    setLoading("앱에 들어있는 새 교번 불러오는 중…");
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}${bundled.file}`);
      if (!res.ok) throw new Error("앱에 들어있는 파일을 못 찾았어요");
      const blob = await res.blob();
      await loadFile(new File([blob], bundled.file.split("/").pop(), { type: "application/zip" }), bundled.start, bundled.label);
    } catch (e) {
      setErr(e.message || "불러오지 못했어요");
      setLoading("");
    }
  };

  // 바뀌는 날을 바꾸면, 추천 기준(나)도 그 날로 같이 옮김
  const onStart = (v) => {
    setStart(v);
    if (suggested && mode === "person" && bDate === suggested.date && bName === suggested.name && bCode === suggested.code && nextCommon0) {
      const sb = suggestBase(withBase(nextCommon0, { mode: "person", date: suggested.date, name: suggested.name, code: suggested.code }), myName, v);
      if (sb.mine) {
        setBDate(sb.date);
        setBCode(sb.code);
        setSuggested(sb);
      }
    }
  };
  const isSuggested = !!suggested && mode === "person" && bDate === suggested.date && bName === suggested.name && bCode === suggested.code;
  const base = mode === "date" ? { mode, date: bDate } : { mode, date: bDate, name: bName, code: bCode };
  const nextCommon = nextCommon0 ? withBase(nextCommon0, base) : null;
  const pack = React.useMemo(() => (nextCommon ? buildPack(nextCommon) : null), [nextCommon0, mode, bDate, bName, bCode]);

  // 미리보기: 시작일 앞 3일(지금 교번표) + 시작일부터 4일(새 교번표)
  const days = start ? Array.from({ length: 7 }, (_, i) => addDays(start, i - 3)) : [];
  const meCells = days.map((d) => {
    const isNew = d >= start;
    const lab = isNew ? labelOf(rowFromPack(pack, myName, parseYmd(d))?.dia) : oldLabelAt(myName, parseYmd(d));
    return { d, lab, isNew };
  });
  const oldNames = new Set((curCommon?.names || []).filter(Boolean));
  const newNames = new Set((nextCommon?.names || []).filter(Boolean));
  const same = [...newNames].filter((n) => oldNames.has(n)).length;
  const added = [...newNames].filter((n) => !oldNames.has(n));
  const removed = [...oldNames].filter((n) => !newNames.has(n));
  const shortRest = React.useMemo(() => {
    if (!start || !pack) return [];
    const dPrev = parseYmd(addDays(start, -1));
    const dS = parseYmd(start);
    return [...newNames].filter((n) => {
      const a = oldLabelAt(n, dPrev);
      const b = labelOf(rowFromPack(pack, n, dS)?.dia);
      return a && kindOf(a) === "night" && kindOf(b) === "day";
    });
  }, [start, pack]);

  const gyobunOpts = [...new Set((nextCommon0?.gyobun || []).filter(Boolean))];
  const nameOpts = [...new Set((nextCommon0?.names || []).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));
  const okStep2 = start && start >= tomorrow && bDate && (mode === "date" || (bName && bCode));

  const Steps = (
    <div className="tb-steps">
      {["새 교번표", "바뀌는 날", "확인"].map((t, i) => (
        <span key={t} className={step > i + 1 ? "ok" : step === i + 1 ? "on" : ""}>
          <i>{step > i + 1 ? "✓" : i + 1}</i>
          {t}
        </span>
      ))}
    </div>
  );
  const title = step === 1 ? "새 교번표 넣기" : step === 2 ? "언제부터 바뀌나요?" : "이렇게 바뀌어요";
  const foot =
    step === 1 ? (
      <button className="ui-btn ghost" style={{ width: "100%" }} onClick={onClose}>
        나중에 하기
      </button>
    ) : (
      <div style={{ display: "flex", gap: 8 }}>
        <button className="ui-btn ghost" style={{ flex: 1 }} onClick={() => (step === 2 && !editNext ? setStep(1) : step === 3 ? setStep(2) : onClose())}>
          {step === 2 && editNext ? "닫기" : "이전"}
        </button>
        {step === 2 ? (
          <button className="ui-btn primary" style={{ flex: 2 }} disabled={!okStep2} onClick={() => setStep(3)}>
            다음 · 확인
          </button>
        ) : (
          <button
            className="ui-btn primary"
            style={{ flex: 2 }}
            onClick={() => onSave({ map, file, start, base, label: label.trim() || "새 교번표", fileBase: fileBase.current })}
          >
            {krS(start)}부터 자동으로 바뀌게
          </button>
        )}
      </div>
    );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      tall
      label="새 교번표"
      head={
        <div>
          {Steps}
          <div style={{ fontSize: "calc(21px * var(--ui-fs, 1))", fontWeight: 800, marginTop: 10 }}>{title}</div>
        </div>
      }
      foot={foot}
    >
      {step === 1 && (
        <>
          {bundled && (
          <button type="button" className="pa-opt" onClick={loadBundled} disabled={!!loading}>
            <span className="ic" style={{ background: "#4b91f722", color: "#4b91f7" }}>
              <Package size={18} />
            </span>
            <span className="tx">
              <b>앱에 들어있는 새 교번</b>
              <small>{kr(bundled.start)}부터 쓰는 {bundled.label}</small>
            </span>
          </button>
          )}
          <label className="pa-opt" style={{ cursor: "pointer" }}>
            <span className="ic" style={{ background: "#30d15822", color: "#30d158" }}>
              <Upload size={18} />
            </span>
            <span className="tx">
              <b>ZIP 파일 올리기</b>
              <small>회사에서 받은 교번표 파일</small>
            </span>
            <input type="file" accept=".zip,application/zip" style={{ display: "none" }} onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
          </label>
          {loading && <div className="sp-msg">{loading}</div>}
          {err && <div className="sp-msg" style={{ color: "#ff5a5f" }}>{err}</div>}
        </>
      )}
      {step === 2 && (
        <>
          <div className="ui-lbl" style={{ marginTop: 2 }}>
            바뀌는 날
          </div>
          <label className="sp-inp">
            <span>바뀌는 날</span>
            <input type="date" min={tomorrow} value={start} onChange={(e) => onStart(e.target.value)} />
          </label>
          <div className="sp-note" style={{ margin: "-2px 2px 0" }}>
            이 날 첫차부터 새 교번표 · 전날까지는 기존 교번표
          </div>
          <div className="ui-lbl" style={{ marginTop: 16 }}>
            기준 (보통 그대로 두면 돼요)
          </div>
          <div className="ui-seg" style={{ "--i": mode === "date" ? 1 : 0, "--n": 2 }}>
            <button type="button" aria-selected={mode === "person"} onClick={() => setMode("person")}>
              그날 누가 몇 다이아
            </button>
            <button type="button" aria-selected={mode === "date"} onClick={() => setMode("date")}>
              기준일로
            </button>
          </div>
          <div style={{ marginTop: 10 }}>
            <label className="sp-inp">
              <span>{mode === "date" ? "기준일" : "날짜"}</span>
              <input type="date" value={bDate} onChange={(e) => setBDate(e.target.value)} />
            </label>
            {mode === "person" ? (
              <>
                <label className="sp-inp">
                  <span>누가</span>
                  <select value={bName} onChange={(e) => setBName(e.target.value)}>
                    {nameOpts.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sp-inp">
                  <span>몇 다이아</span>
                  <select value={bCode} onChange={(e) => setBCode(e.target.value)}>
                    {gyobunOpts.map((c) => (
                      <option key={c} value={c}>
                        {labelOf(c).replace(/d$/i, "D")}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="ds-prev">
                  {isSuggested && (
                    <span className="sp-bdg b" style={{ marginBottom: 6, display: "inline-flex" }}>
                      추천 · 내 이름으로
                    </span>
                  )}
                  <div>
                    <b>
                      {krY(bDate)}에 {bName} = {labelOf(bCode).replace(/d$/i, "D")}
                    </b>
                  </div>
                  <div className="ds-prev-n">
                    {isSuggested
                      ? "새 교번표 파일로 계산한 내 다이아예요. 다르면 고쳐 주세요. 다른 사람은 순서대로 자동 배치돼요"
                      : "이걸 기준으로 다른 사람은 교번표 순서대로 자동 배치돼요"}
                  </div>
                </div>
              </>
            ) : (
              <div className="ds-prev">
                <b>
                  기준일 {krS(bDate)} → 적용 {krS(start)}
                </b>
                <div className="ds-prev-n">
                  기준일에 교번표 첫 줄부터 그대로 시작해요 ({nextCommon0?.names?.[0]} = {labelOf(nextCommon0?.gyobun?.[0]).replace(/d$/i, "D")})
                </div>
              </div>
            )}
          </div>
          <label className="sp-inp" style={{ marginTop: 14 }}>
            <span>이름</span>
            <input value={label} placeholder="예: 2027 개편 교번표" onChange={(e) => setLabel(e.target.value)} />
          </label>
          {start && start < tomorrow && <div className="sp-msg" style={{ color: "#ff5a5f" }}>시작일은 내일 이후로 골라 주세요</div>}
        </>
      )}
      {step === 3 && (
        <>
          <div className="sp-group tb-sum">
            {file && (
              <div className="sp-row">
                <span className="sp-sub tb-k">파일</span>
                <b>{file.name}</b>
              </div>
            )}
            <div className="sp-row">
              <span className="sp-sub tb-k">바뀌는 날</span>
              <b>{kr(start)}</b>
            </div>
            <div className="sp-row">
              <span className="sp-sub tb-k">기준</span>
              <b>{mode === "date" ? `기준일 ${krY(bDate)}` : `${krY(bDate)} ${bName} = ${labelOf(bCode).replace(/d$/i, "D")}`}</b>
            </div>
          </div>
          {myName && (
            <>
              <div className="ui-lbl">내 근무가 이렇게 바뀌어요</div>
              <div className="sw-strip" style={{ gridTemplateColumns: "40px repeat(7, 1fr)" }}>
                <span />
                {days.map((d) => (
                  <span key={d} className="sw-h">
                    {parseYmd(d).getDate()}
                    <br />
                    {WK[parseYmd(d).getDay()]}
                  </span>
                ))}
                <span className="sw-n2">나</span>
                {meCells.map((c) => (
                  <div key={c.d} className={"sw-c" + (c.isNew ? " ch" : "")}>
                    <span className={"k-" + kindOf(c.lab)}>{c.lab || "-"}</span>
                  </div>
                ))}
              </div>
              <div className="tb-legend">
                <span>기존 교번표</span>
                <b>새 교번표 →</b>
              </div>
            </>
          )}
          <div className="ui-lbl">사람 연결</div>
          <div className="inner-box">
            <div>
              <b>{same}명</b> <span className="sp-sub">이름이 같아서 자동 연결</span>
            </div>
            <div className="tb-tags">
              {added.length > 0 && <span className="sp-bdg b">새로 옴 {added.length}</span>}
              {removed.length > 0 && <span className="sp-bdg" style={{ color: "#ff5a5f" }}>빠짐 {removed.length}</span>}
              <span className="sp-bdg">전화번호·강조색 그대로</span>
            </div>
            {(added.length > 0 || removed.length > 0) && (
              <div className="sp-note" style={{ marginTop: 6 }}>
                {added.length > 0 && `새로 옴: ${added.slice(0, 6).join(", ")}${added.length > 6 ? " 외" : ""}`}
                {added.length > 0 && removed.length > 0 && " · "}
                {removed.length > 0 && `빠짐: ${removed.slice(0, 6).join(", ")}${removed.length > 6 ? " 외" : ""}`}
              </div>
            )}
          </div>
          {shortRest.length > 0 && (
            <div className="tb-warn">
              <AlertTriangle size={16} /> {krS(addDays(start, -1))} 야간 → {krS(start)} 주간이 {shortRest.length}명 있어요 (쉬는 시간 짧음):{" "}
              {shortRest.slice(0, 5).join(", ")}
              {shortRest.length > 5 ? " 외" : ""}
            </div>
          )}
        </>
      )}
    </BottomSheet>
  );
}
