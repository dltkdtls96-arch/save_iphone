// 설정 › 공휴일 · 인원·전화번호 · 사람별 강조 색 · 행로표 배율 (v2.30 새 디자인)
import React from "react";
import { Phone, Search, X, Plus, RefreshCw, ChevronRight } from "lucide-react";
import BottomSheet from "./ui/BottomSheet";
import { KR_HOLIDAYS, holidayNameOf } from "../holidays";

const WK = ["일", "월", "화", "수", "목", "금", "토"];
const parse = (s) => {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const lsJSON = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || "null");
    return v == null ? d : v;
  } catch {
    return d;
  }
};
const lsSet = (k, v) => {
  try {
    localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
  } catch {}
};
const codeLabel = (dia) => (dia == null ? "" : typeof dia === "number" ? `${dia}D` : String(dia).replace(/\s+/g, ""));
const kindOfLabel = (s) => {
  if (!s) return "off";
  if (s === "휴가" || s === "교육") return "etc";
  if (/^휴/.test(s)) return "hol";
  if (/~$/.test(s) || s === "비번" || s === "비") return "off";
  if (/^대/.test(s)) return "dae";
  return "day";
};

// ───────────────────────── 공휴일 ─────────────────────────
const SRC = { kasi: "천문연 공식", official: "공식 데이터", builtin: "앱 내장 목록", nager: "임시(해외)", fixed: "고정일만" };
export function HolidayPage({ holidaysText, setHolidaysText, onCheckNow, loading, msg }) {
  const [, bump] = React.useState(0);
  const [auto, setAuto] = React.useState(() => {
    try {
      return localStorage.getItem("holidayAuto") !== "0";
    } catch {
      return true;
    }
  });
  const dates = React.useMemo(
    () =>
      [...new Set(String(holidaysText || "").split(/[\s,]+/).map((v) => v.trim()).filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)))].sort(),
    [holidaysText]
  );
  const builtin = React.useMemo(() => new Set(KR_HOLIDAYS), []);
  const autoAdded = new Set(lsJSON("holidayAutoAdded", []));
  const custom = lsJSON("holidayCustomNames", {});
  const info = lsJSON("holidaySyncInfo", null);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const thisYear = today.getFullYear();
  const years = [...new Set([thisYear - 1, thisYear, thisYear + 1, ...dates.map((d) => +d.slice(0, 4))])].sort();
  const [year, setYear] = React.useState(thisYear);
  const [adding, setAdding] = React.useState(false);
  const [nd, setNd] = React.useState("");
  const [nn, setNn] = React.useState("");

  const nameOf = (d) => custom[d] || holidayNameOf(d) || "";
  const isCustom = (d) => !!custom[d] || (!builtin.has(d) && !holidayNameOf(d));
  const next = dates.map(parse).find((d) => d && d >= today);
  const dday = next ? Math.round((next - today) / 86400000) : null;

  const remove = (d, ask) => {
    if (ask && !window.confirm(`${d} ${nameOf(d) || ""}\n공휴일 목록에서 뺄까요?\n(회사가 휴일 다이아를 안 도는 날일 때)`)) return;
    setHolidaysText(dates.filter((x) => x !== d).join("\n"));
    if (custom[d]) {
      const c = { ...custom };
      delete c[d];
      lsSet("holidayCustomNames", c);
    }
  };
  const add = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nd)) return;
    const c = { ...custom, [nd]: nn.trim() || "직접 추가한 휴일" };
    lsSet("holidayCustomNames", c);
    setHolidaysText([...new Set([...dates, nd])].sort().join("\n"));
    setYear(+nd.slice(0, 4));
    setAdding(false);
    setNd("");
    setNn("");
  };
  const toggle = () => {
    const v = !auto;
    setAuto(v);
    lsSet("holidayAuto", v ? "1" : "0");
  };
  const fmtAt = (t) => {
    if (!t) return "아직 없음";
    const d = new Date(t);
    const same = d.toDateString() === new Date().toDateString();
    const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return same ? `오늘 ${hm}` : `${d.getMonth() + 1}월 ${d.getDate()}일 ${hm}`;
  };

  const yearDates = dates.filter((d) => d.startsWith(`${year}-`));
  const byMonth = {};
  yearDates.forEach((d) => {
    const m = +d.slice(5, 7);
    (byMonth[m] = byMonth[m] || []).push(d);
  });

  return (
    <div className="sp-wrap">
      {next && (
        <div className="sp-hero hol">
          <div className="sp-sub">다음 공휴일</div>
          <div className="sp-hero-r">
            <b className="big">
              {next.getMonth() + 1}월 {next.getDate()}일 ({WK[next.getDay()]})
            </b>
            <span className="nm">{nameOf(dates.find((d) => parse(d)?.getTime() === next.getTime()))}</span>
            <span className="sp-flex" />
            <b className="dd">{dday === 0 ? "오늘" : `D-${dday}`}</b>
          </div>
        </div>
      )}
      <div className="sp-group">
        <div className="sp-row">
          <div className="sp-flex">
            <div className="sp-t">자동 등록</div>
            <div className="sp-note">정부 발표 공휴일·임시공휴일을 하루 한 번 확인해서 채워요</div>
          </div>
          <button type="button" className={"sp-tg" + (auto ? " on" : "")} onClick={toggle} aria-pressed={auto} aria-label="자동 등록" />
        </div>
        <div className="sp-row">
          <span className="sp-sub">마지막 확인</span>
          <span className="sp-flex" />
          <span style={{ fontWeight: 700, fontSize: 13.5 }}>
            {fmtAt(info?.at)}
            {info?.source ? (
              <>
                {" "}
                · <span style={{ color: info.source === "kasi" || info.source === "official" ? "#30d158" : "var(--text-sub)" }}>{SRC[info.source] || info.source}</span>
              </>
            ) : null}
          </span>
        </div>
      </div>
      {msg && <div className="sp-msg">{msg}</div>}
      <div className="ui-seg sp-yseg" style={{ "--i": years.indexOf(year), "--n": years.length }}>
        {years.map((y) => (
          <button key={y} type="button" aria-selected={y === year} onClick={() => setYear(y)}>
            {y}
          </button>
        ))}
      </div>
      {!yearDates.length && <div className="sp-empty">{year}년 공휴일이 없어요</div>}
      {Object.keys(byMonth)
        .map(Number)
        .sort((a, b) => a - b)
        .map((m) => (
          <React.Fragment key={m}>
            <div className="sp-lbl">{m}월</div>
            <div className="sp-group">
              {byMonth[m].map((d) => {
                const dt = parse(d);
                const past = dt < today;
                const nm = nameOf(d);
                const cu = isCustom(d);
                return (
                  <div key={d} className={"sp-row hol" + (past ? " past" : "")} onClick={() => !cu && remove(d, true)}>
                    <span className="sp-hd">
                      {dt.getMonth() + 1}월 {dt.getDate()}일 <i>{WK[dt.getDay()]}</i>
                    </span>
                    <span className="sp-flex sp-hn">
                      {nm || "공휴일"}
                      {/대체/.test(nm) && <em className="sp-bdg b">대체</em>}
                      {cu ? <em className="sp-bdg o">직접 추가</em> : autoAdded.has(d) && !builtin.has(d) ? <em className="sp-bdg g">자동 추가</em> : null}
                    </span>
                    {cu && (
                      <button
                        type="button"
                        className="sp-x"
                        aria-label="지우기"
                        onClick={(e) => {
                          e.stopPropagation();
                          remove(d, false);
                        }}
                      >
                        <X size={17} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </React.Fragment>
        ))}
      {adding ? (
        <div className="sp-group sp-add">
          <label className="sp-inp">
            <span>날짜</span>
            <input type="date" value={nd} onChange={(e) => setNd(e.target.value)} />
          </label>
          <label className="sp-inp">
            <span>이름</span>
            <input value={nn} placeholder="예: 회사 지정 휴일" onChange={(e) => setNn(e.target.value)} />
          </label>
          <div className="sp-btns">
            <button type="button" className="ui-btn ghost" onClick={() => setAdding(false)}>
              취소
            </button>
            <button type="button" className="ui-btn primary" disabled={!nd} onClick={add}>
              추가
            </button>
          </div>
        </div>
      ) : (
        <div className="sp-btns" style={{ marginTop: 12 }}>
          <button type="button" className="ui-btn" style={{ flex: 2, color: "var(--accent)" }} onClick={() => setAdding(true)}>
            <Plus size={17} /> 직접 추가
          </button>
          <button
            type="button"
            className="ui-btn"
            style={{ flex: 1 }}
            disabled={loading}
            onClick={async () => {
              await onCheckNow?.();
              bump((x) => x + 1);
            }}
          >
            <RefreshCw size={16} className={loading ? "sp-spin" : ""} /> 지금 확인
          </button>
        </div>
      )}
      <div className="sp-note" style={{ marginTop: 10, padding: "0 4px" }}>
        일요일은 넣지 않아도 휴일 다이아로 계산돼요. 공식 공휴일을 누르면 목록에서 뺄 수 있어요 (다시 자동으로 들어오지 않아요).
      </div>
      <button
        type="button"
        className="sp-reset"
        onClick={() => {
          if (window.confirm("공휴일 목록을 모두 지울까요?")) setHolidaysText("");
        }}
      >
        공휴일 목록 모두 지우기
      </button>
    </div>
  );
}

// ───────────────────────── 인원·전화번호 ─────────────────────────
export function PeoplePage({ rows, depot, onSave, onAutoFill, autoFillMsg }) {
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState("all");
  const [sort, setSort] = React.useState("seq");
  const [edit, setEdit] = React.useState(null); // { idx, name, phone }
  const list = React.useMemo(() => {
    let L = (rows || []).map((row, idx) => ({ row, idx, label: codeLabel(row?.dia) }));
    const qq = q.replace(/\s+/g, "").toLowerCase();
    if (qq) L = L.filter(({ row, label }) => String(row?.name || "").includes(qq) || label.toLowerCase().includes(qq) || String(row?.phone || "").replace(/\D/g, "").includes(qq));
    if (filter === "nophone") L = L.filter(({ row }) => String(row?.phone || "").replace(/\D/g, "").length < 7);
    if (sort === "name") L = [...L].sort((a, b) => String(a.row?.name || "").localeCompare(String(b.row?.name || ""), "ko"));
    return L;
  }, [rows, q, filter, sort]);
  const noPhone = (rows || []).filter((r) => String(r?.phone || "").replace(/\D/g, "").length < 7).length;
  return (
    <div className="sp-wrap">
      <label className="sp-search">
        <Search size={17} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름·교번·번호로 찾기" />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="지우기">
            <X size={16} />
          </button>
        )}
      </label>
      <div className="sp-chips">
        <button type="button" className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>
          전체 {(rows || []).length}
        </button>
        <button type="button" className={filter === "nophone" ? "on" : ""} onClick={() => setFilter("nophone")}>
          번호 없음 {noPhone}
        </button>
        <span className="sp-flex" />
        <button type="button" className={sort === "seq" ? "on2" : ""} onClick={() => setSort("seq")}>
          교번 순
        </button>
        <button type="button" className={sort === "name" ? "on2" : ""} onClick={() => setSort("name")}>
          이름 순
        </button>
      </div>
      <div className="sp-group">
        {list.map(({ row, idx, label }) => {
          const ph = String(row?.phone || "").trim();
          const num = ph.replace(/[^0-9+]/g, "");
          return (
            <div key={idx} className="sp-row pp" onClick={() => setEdit({ idx, name: row?.name || "", phone: ph })}>
              <b className={"sp-pc k-" + kindOfLabel(label)}>{label}</b>
              <div className="sp-flex" style={{ minWidth: 0 }}>
                <div className="sp-pn">{row?.name || "(이름 없음)"}</div>
                {num.length >= 7 ? <div className="sp-pp">{ph}</div> : <div className="sp-pp miss">번호 없음 · 추가</div>}
              </div>
              {num.length >= 7 && (
                <a className="sp-call" href={`tel:${num}`} onClick={(e) => e.stopPropagation()} aria-label={`${row?.name} 전화`}>
                  <Phone size={16} />
                </a>
              )}
              <ChevronRight size={17} className="sp-chev" />
            </div>
          );
        })}
        {!list.length && <div className="sp-empty">찾는 사람이 없어요</div>}
      </div>
      {depot === "안심" && (
        <>
          <div className="sp-btns" style={{ marginTop: 12 }}>
            <button type="button" className="ui-btn" style={{ flex: 1 }} onClick={() => onAutoFill?.(false)}>
              <Phone size={15} /> 명단으로 빈 번호 채우기
            </button>
          </div>
          {autoFillMsg && <div className="sp-msg">{autoFillMsg}</div>}
        </>
      )}
      <BottomSheet
        open={!!edit}
        onClose={() => setEdit(null)}
        label="사람 편집"
        head={
          <div>
            <div className="ui-sub">{depot} · 교번표 {edit ? edit.idx + 1 : ""}번째 자리</div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>이름·전화번호</div>
          </div>
        }
        foot={
          <div style={{ display: "flex", gap: 8 }}>
            <button className="ui-btn ghost" style={{ flex: 1 }} onClick={() => setEdit(null)}>
              취소
            </button>
            <button
              className="ui-btn primary"
              style={{ flex: 2 }}
              onClick={async () => {
                const e = edit;
                setEdit(null);
                await onSave?.(e.idx, e.name, e.phone);
              }}
            >
              저장
            </button>
          </div>
        }
      >
        {edit && (
          <>
            <label className="sp-inp big">
              <span>이름</span>
              <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </label>
            <label className="sp-inp big">
              <span>전화번호</span>
              <input inputMode="tel" value={edit.phone} placeholder="010-0000-0000" onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
            </label>
            <div className="sp-note" style={{ margin: "8px 2px" }}>
              이미 다른 자리에 있는 이름으로 바꾸면 두 사람 자리를 서로 바꿀지 물어봐요.
            </div>
          </>
        )}
      </BottomSheet>
    </div>
  );
}

// ───────────────────────── 사람별 강조 색 ─────────────────────────
export const HL_COLORS = ["#ff5a5f", "#ff9f0a", "#ffd60a", "#a3e635", "#30d158", "#5ac8b8", "#40c8e0", "#4b91f7", "#6366f1", "#a970ff", "#ff6ab0", "#c08457"];
export function HighlightPage({ highlightMap, setHighlightMap, nameList, myName, rows }) {
  const [open, setOpen] = React.useState(null);
  const [pending, setPending] = React.useState([]);
  const [adding, setAdding] = React.useState(false);
  const [q, setQ] = React.useState("");
  const map = highlightMap || {};
  const labelOf = (n) => codeLabel((rows || []).find((r) => r?.name === n)?.dia);
  const people = [...new Set([...Object.keys(map).filter((n) => n !== myName && (nameList || []).includes(n)), ...pending])];
  const setColor = (n, c) => {
    setHighlightMap((prev) => ({ ...(prev || {}), [n]: c }));
    setPending((p) => p.filter((x) => x !== n));
  };
  const remove = (n) => {
    setHighlightMap((prev) => {
      const next = { ...(prev || {}) };
      delete next[n];
      return next;
    });
    setPending((p) => p.filter((x) => x !== n));
    setOpen(null);
  };
  const usedBy = (c, me) => Object.entries(map).some(([n, v]) => n !== me && String(v).toLowerCase() === c.toLowerCase());
  const Pal = ({ n }) => {
    const cur = map[n];
    const isCustom = cur && !HL_COLORS.some((c) => c.toLowerCase() === String(cur).toLowerCase());
    return (
      <div className="hl-pal" onClick={(e) => e.stopPropagation()}>
        <div className="hl-sws">
          {HL_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={"hl-sw" + (String(cur).toLowerCase() === c.toLowerCase() ? " on" : "")}
              style={{ background: c }}
              onClick={() => setColor(n, c)}
              aria-label={c}
            >
              {usedBy(c, n) && <i />}
            </button>
          ))}
        </div>
        <label className="hl-custom">
          <span className={"hl-sw rb" + (isCustom ? " on" : "")} style={isCustom ? { background: cur } : undefined} />
          <b>직접 고르기</b>
          <input type="color" value={isCustom ? cur : "#ff5a5f"} onChange={(e) => setColor(n, e.target.value)} />
          <span className="sp-note">· 점 = 다른 사람이 쓰는 색</span>
        </label>
      </div>
    );
  };
  const preview = [...people.filter((n) => map[n]).slice(0, 3), myName].filter(Boolean).slice(0, 4);
  const cands = (nameList || [])
    .filter((n) => n !== myName && !people.includes(n))
    .filter((n) => !q || n.includes(q.replace(/\s+/g, "")))
    .sort((a, b) => a.localeCompare(b, "ko"))
    .slice(0, 40);
  return (
    <div className="sp-wrap">
      <div className="sp-card">
        <div className="sp-sub">전체 화면에서 이렇게 보여요</div>
        <div className="hl-prev">
          {preview.map((n) => {
            const me = n === myName;
            const col = map[n];
            const lab = labelOf(n);
            return (
              <div key={n} className={"ui-rchip" + (me ? " me" : "") + (col && !me ? " hl" : "")} style={col ? { "--hl": col } : undefined}>
                <span className={"c k-" + kindOfLabel(lab)}>{lab || "-"}</span>
                <span className="n">{n}</span>
              </div>
            );
          })}
        </div>
        <div className="sp-note" style={{ marginTop: 8 }}>
          강조한 사람은 테두리, 나는 칸 전체가 색으로 채워져요
        </div>
      </div>
      <div className="sp-lbl">강조한 사람 {people.length}명</div>
      <div className="sp-group">
        {people.map((n) => (
          <div key={n} className="sp-row hl" onClick={() => setOpen(open === n ? null : n)}>
            <div className="hl-top">
              <span className="hl-dot" style={{ background: map[n] || "transparent", borderColor: map[n] ? "transparent" : "var(--text-muted)" }} />
              <b>{n}</b>
              <span className="sp-sub">{labelOf(n)}</span>
              {map[n] && !HL_COLORS.some((c) => c.toLowerCase() === String(map[n]).toLowerCase()) && <em className="sp-bdg">직접 고른 색</em>}
              {!map[n] && <em className="sp-bdg o">색을 골라 주세요</em>}
              <span className="sp-flex" />
              {open === n ? (
                <button
                  type="button"
                  className="sp-mini"
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(n);
                  }}
                >
                  해제
                </button>
              ) : (
                <ChevronRight size={17} className="sp-chev" />
              )}
            </div>
            {open === n && <Pal n={n} />}
          </div>
        ))}
        {!people.length && <div className="sp-empty">아직 강조한 사람이 없어요</div>}
      </div>
      {adding ? (
        <div className="sp-group sp-add">
          <label className="sp-search" style={{ background: "var(--surface-2)" }}>
            <Search size={16} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름 찾기" />
          </label>
          <div className="sp-pick">
            {cands.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setPending((p) => [...p, n]);
                  setOpen(n);
                  setAdding(false);
                  setQ("");
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <button type="button" className="ui-btn ghost" style={{ width: "100%", marginTop: 8 }} onClick={() => setAdding(false)}>
            닫기
          </button>
        </div>
      ) : (
        <button type="button" className="sp-dash" onClick={() => setAdding(true)}>
          <Plus size={17} /> 사람 추가
        </button>
      )}
      {myName && (
        <>
          <div className="sp-lbl">내 칸 색</div>
          <div className="sp-group">
            <div className="sp-row hl" onClick={() => setOpen(open === myName ? null : myName)}>
              <div className="hl-top">
                <span className="hl-dot" style={{ background: map[myName] || "var(--accent)" }} />
                <b>{myName}</b>
                <span className="sp-sub">{map[myName] ? "직접 정한 색" : "기본: 테마 강조색"}</span>
                <span className="sp-flex" />
                {open === myName && map[myName] ? (
                  <button
                    type="button"
                    className="sp-mini"
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(myName);
                    }}
                  >
                    기본으로
                  </button>
                ) : (
                  <ChevronRight size={17} className="sp-chev" />
                )}
              </div>
              {open === myName && <Pal n={myName} />}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ───────────────────────── 행로표 배율 ─────────────────────────
export function ScalePage({ depot, value, onChange, onApplyAll, preview }) {
  const v = Number(value) || 1;
  const pct = Math.round(v * 100);
  const [all, setAll] = React.useState(false);
  const set = (x) => {
    const r = Math.round(x * 10) / 10;
    onChange(r);
    if (all) onApplyAll?.(r);
  };
  return (
    <div className="sp-wrap">
      {preview && <div className="sc-prev">{preview(v)}</div>}
      <div className="sp-card" style={{ marginTop: 12 }}>
        <div className="sp-hero-r">
          <span className="sp-sub">{depot} 행로표</span>
          <span className="sp-flex" />
          <b style={{ fontSize: 28, fontVariantNumeric: "tabular-nums" }}>{pct}%</b>
        </div>
        <input className="sc-range" type="range" min={1} max={2.5} step={0.1} value={v} onChange={(e) => set(Number(e.target.value))} style={{ "--p": `${((v - 1) / 1.5) * 100}%` }} />
        <div className="ui-seg" style={{ "--i": [1, 1.2, 1.5, 1.8, 2].indexOf(Math.round(v * 10) / 10), "--n": 5, marginTop: 10 }}>
          {[1, 1.2, 1.5, 1.8, 2].map((x) => (
            <button key={x} type="button" aria-selected={Math.round(v * 10) / 10 === x} onClick={() => set(x)}>
              {Math.round(x * 100)}%
            </button>
          ))}
        </div>
        <div className="sp-row" style={{ padding: "14px 0 0", border: 0 }}>
          <div className="sp-flex">
            <div className="sp-t">모든 소속에 똑같이</div>
            <div className="sp-note">끄면 {depot}만 바뀌어요</div>
          </div>
          <button
            type="button"
            className={"sp-tg" + (all ? " on" : "")}
            aria-pressed={all}
            aria-label="모든 소속에 똑같이"
            onClick={() => {
              const n = !all;
              setAll(n);
              if (n) onApplyAll?.(v);
            }}
          />
        </div>
      </div>
      <div className="sp-note" style={{ marginTop: 10, padding: "0 4px" }}>
        행로 화면에서 두 손가락으로 키우거나 − ＋ 를 눌러도 여기에 저장돼요
      </div>
    </div>
  );
}
