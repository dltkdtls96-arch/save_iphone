// /src/utils/androidAlarm.js
// 교번 안드로이드 앱(APK) 안에서 실행될 때, 폰 시계앱에 실제 알람을 넣는다.
// 일반 브라우저에서는 window.GyobeonAndroid 가 없어서 아무 일도 안 함.

export const hasAndroidAlarm = () =>
  typeof window !== "undefined" &&
  !!window.GyobeonAndroid &&
  typeof window.GyobeonAndroid.setAlarms === "function";

/**
 * times: [{ iso, h, m, label }, ...]  (아이폰 단축어로 보내던 것과 같은 형식)
 * 안드로이드 시계앱 알람은 "시:분"만 받아서 다음에 오는 그 시각에 울림.
 * → 지금부터 24시간 안의 알람만 넣고, 나머지는 빼고 알려 준다.
 */
export function sendAndroidAlarms(times) {
  if (!hasAndroidAlarm()) return false;
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;

  const ok = [];
  let skipped = 0;
  for (const t of times || []) {
    const at = t?.iso ? Date.parse(t.iso) : NaN;
    if (Number.isFinite(at) && (at <= now || at - now > DAY)) {
      skipped += 1;
      continue;
    }
    ok.push({ h: Number(t.h), m: Number(t.m), label: String(t.label || "교번 알람") });
  }

  if (!ok.length) {
    alert(
      skipped
        ? "지금부터 24시간 안의 알람만 넣을 수 있어요.\n(안드로이드 시계앱은 날짜 없이 시:분만 받아요)"
        : "넣을 알람이 없습니다."
    );
    return true;
  }

  try {
    window.GyobeonAndroid.setAlarms(JSON.stringify(ok));
    if (skipped) {
      alert(
        `알람 ${ok.length}개를 넣었어요.\n24시간이 넘게 남았거나 이미 지난 ${skipped}개는 뺐어요.`
      );
    }
  } catch (e) {
    alert("알람을 넣지 못했어요: " + (e?.message || e));
  }
  return true;
}
