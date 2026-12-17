// 이름 목록: 내 이름 맨 앞, 나머지는 성(첫 글자)별로 묶어서 가나다순
import React from "react";

export function groupBySurname(names, me) {
  const m = new Map();
  for (const n of names) {
    if (!n || n === me) continue;
    const k = String(n).trim().charAt(0) || "?";
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(n);
  }
  return [...m.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "ko"))
    .map(([k, list]) => [k, list.sort((a, b) => String(a).localeCompare(String(b), "ko"))]);
}

export default function NameGroups({ names, me, render, style }) {
  const groups = React.useMemo(() => groupBySurname(names, me), [names, me]);
  const hasMe = me && names.includes(me);
  return (
    <div className="ui-namelist" style={style}>
      {hasMe && render(me)}
      {groups.map(([k, list]) => (
        <React.Fragment key={k}>
          <span className="ui-namegrp-tag">{k}</span>
          {list.map((n) => render(n))}
        </React.Fragment>
      ))}
    </div>
  );
}
