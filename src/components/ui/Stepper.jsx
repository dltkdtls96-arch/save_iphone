// − 10분 + 형태 조절기. 가운데 숫자를 누르면 목록에서 바로 고를 수도 있음
import React from "react";
import { Minus, Plus } from "lucide-react";

export default function Stepper({ value, options, onChange, format = (v) => `${v}분`, label = "" }) {
  let idx = options.indexOf(value);
  if (idx < 0) {
    idx = 0;
    let best = Infinity;
    options.forEach((o, i) => {
      const d = Math.abs(o - value);
      if (d < best) {
        best = d;
        idx = i;
      }
    });
  }
  return (
    <div className="ui-step">
      <button type="button" aria-label={`${label} 줄이기`} disabled={idx <= 0} onClick={() => onChange(options[idx - 1])}>
        <Minus size={16} strokeWidth={2.4} />
      </button>
      <label className="v">
        {format(value)}
        <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {options.map((o) => (
            <option key={o} value={o}>
              {format(o)}
            </option>
          ))}
        </select>
      </label>
      <button type="button" aria-label={`${label} 늘리기`} disabled={idx >= options.length - 1} onClick={() => onChange(options[idx + 1])}>
        <Plus size={16} strokeWidth={2.4} />
      </button>
    </div>
  );
}
