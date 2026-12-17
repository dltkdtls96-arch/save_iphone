// 알람 탭 맨 위: 아이폰은 단축어를 먼저 받아야 알람이 만들어짐 → 크게 안내 (받았다고 하면 작게 접힘)
import React from "react";
import { Download, Check, ChevronDown } from "lucide-react";
import { hasAndroidAlarm } from "../../utils/androidAlarm";

export const SHORTCUT_URL = "https://www.icloud.com/shortcuts/f9a1d7ce2f8545768ee494b47bc40a15";
const KEY = "shortcutGot_v1";

export default function ShortcutCard() {
  const [got, setGot] = React.useState(() => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  const save = (v) => {
    setGot(v);
    try {
      localStorage.setItem(KEY, v ? "1" : "0");
    } catch {}
  };
  if (hasAndroidAlarm()) return null; // 안드로이드 교번 앱은 단축어 필요 없음
  if (got)
    return (
      <button type="button" className="ui-sc-mini" onClick={() => save(false)}>
        <Check size={14} /> 단축어 「교번-알람-만들기」 받음 · 다시 받기 <ChevronDown size={14} />
      </button>
    );
  return (
    <section className="ui-acard ui-sc">
      <div className="ui-sc-h">
        <span className="ui-sc-badge">처음이면 먼저</span>
        <b>아이폰 단축어 받기</b>
      </div>
      <ol className="ui-sc-steps">
        <li>
          아래 버튼으로 단축어 <b>「교번-알람-만들기」</b>를 받아서 <b>단축어 추가</b>
        </li>
        <li>이 화면으로 돌아와서 알람 만들기</li>
      </ol>
      <a className="ui-btn primary ui-sc-btn" href={SHORTCUT_URL} target="_blank" rel="noopener noreferrer">
        <Download size={18} />
        단축어 받기
      </a>
      <button type="button" className="ui-sc-done" onClick={() => save(true)}>
        이미 받았어요
      </button>
    </section>
  );
}
