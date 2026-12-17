// 전체 교번 — 한 화면에 75명이 들어가는 작은 칸 그리드
//  entries: [{ name, shownName, label, kind, overridden, nameOv }]
//  grouped=true 면 주간/야간/교육·휴가/비번/휴무 로 묶어서 보여줌
import React from "react";

const GROUPS = [
  { key: "day", title: "주간", note: " · 대기 포함", color: "var(--dia-day)", kinds: ["day", "dae"] },
  { key: "night", title: "야간", color: "var(--dia-night)", kinds: ["night"] },
  { key: "etc", title: "교육·휴가 등", color: "var(--accent-orange)", kinds: ["etc"] },
  { key: "off", title: "비번", color: "var(--dia-off)", kinds: ["off"] },
  { key: "hol", title: "휴무", color: "var(--accent-red)", kinds: ["hol"] },
];

// 밝은 색이면 글씨를 어둡게
function isLight(col) {
  const m = String(col || "").trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return false;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

function Chip({ e, me, editMode, color, onTap }) {
  const cls =
    "ui-rchip" + (me ? " me" : "") + (editMode && !me ? " edit" : "") + (color ? (isLight(color) ? " colored lite" : " colored") : "");
  return (
    <button
      className={cls}
      style={color ? { background: color } : undefined}
      onClick={(ev) => onTap?.(e, ev)}
      aria-label={`${e.shownName} ${e.label}`}
    >
      {(e.overridden || e.nameOv) && <span className="dot" />}
      <span className={"c k-" + e.kind}>{e.label}</span>
      <span className="n">{e.shownName}</span>
    </button>
  );
}

export default function RosterBoard({ entries, grouped, bySurname, editMode, myName, highlightMap, onTap, swipe, short }) {
  // 이름순: 성(첫 글자)별로 묶어서 가나다순
  const surnameGroups = React.useMemo(() => {
    if (!bySurname) return null;
    const m = new Map();
    for (const e of entries) {
      const k = String(e.shownName || e.name || "").trim().charAt(0) || "?";
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "ko"));
  }, [bySurname, entries]);
  const body = surnameGroups ? (
    // 성씨 표시는 칸 하나로 끼워 넣어 촘촘하게 (줄을 따로 쓰지 않음)
    <div className="ui-rgrid" style={{ marginTop: 10 }}>
      {surnameGroups.map(([k, list]) => (
        <React.Fragment key={k}>
          <div className="ui-rlabel" aria-label={`${k}씨 ${list.length}명`}>
            <b>{k}</b>
            <small>{list.length}</small>
          </div>
          {list.map((e) => (
            <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} />
          ))}
        </React.Fragment>
      ))}
    </div>
  ) : grouped ? (
    GROUPS.map((g) => {
      let list = entries.filter((e) => g.kinds.includes(e.kind));
      if (g.key === "hol") {
        const n = (e) => +(String(e.label).match(/\d+/) || [999])[0];
        list = [...list].sort((a, b) => n(a) - n(b));
      }
      if (!list.length) return null;
      return (
        <section key={g.key}>
          <h2 className="ui-sec">
            <i style={{ background: g.color }} />
            {g.title}
            <span>
              {list.length}명{g.note || ""}
            </span>
          </h2>
          <div className="ui-rgrid">
            {list.map((e) => (
              <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} />
            ))}
          </div>
        </section>
      );
    })
  ) : (
    <div className="ui-rgrid" style={{ marginTop: 10 }}>
      {entries.map((e) => (
        <Chip key={e.name} e={e} me={e.name === myName} editMode={editMode} color={highlightMap?.[e.name]} onTap={onTap} />
      ))}
    </div>
  );
  return (
    <div
      className={short ? "ui-short" : ""}
      ref={swipe?.ref}
      onTouchStart={swipe?.onStart}
      onTouchMove={swipe?.onMove}
      onTouchEnd={swipe?.onEnd}
      style={swipe?.style}
    >
      {body}
    </div>
  );
}
