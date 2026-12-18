// 행로 탭 위 상자 둘째 줄: 그 사람이 지금 어디 있는지 (오늘일 때만) + 다음 승계
import React from "react";
import { buildTimeline, stateAt, nextSeg, placeLabel, shortName, trainSpot, trainCands, dayTypeOf, hm } from "../crew/engine";

const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};

export function useRouteLive({ depot, name, row, date, computeInOut, holidaySet, crew }) {
  const [t, setT] = React.useState(nowMin);
  React.useEffect(() => {
    const id = setInterval(() => setT(nowMin()), 20000);
    return () => clearInterval(id);
  }, []);
  const segs = React.useMemo(() => {
    if (!row || !date) return null;
    try {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      const tm = new Date(d);
      tm.setDate(tm.getDate() + 1);
      return buildTimeline({ depot, row, inOut: computeInOut(row, d, holidaySet), date: d, holidaySet, nextDayType: dayTypeOf(tm, holidaySet) }).segs;
    } catch {
      return null;
    }
  }, [depot, row, date ? new Date(date).toDateString() : "", computeInOut, holidaySet]);
  return React.useMemo(() => {
    if (!segs || !segs.length) return null;
    // 출근 1시간 전 ~ 퇴근 30분 뒤만 (그 밖은 위치가 의미 없음)
    const first = segs[0].s,
      last = segs[segs.length - 1].e;
    if (t < first - 60 || t > last + 30) return null;
    const { cur } = stateAt(segs, t);
    const id = `${depot}::${name}`;
    let where;
    if (!cur) {
      const nx = nextSeg(segs, t);
      where = nx ? (t < segs[0].s ? "출근 전" : shortName(nx)) : "근무 끝";
    } else if (cur.type === "DRIVE") where = `${cur.leg.no} ${trainSpot(cur.leg, t)}`;
    else where = placeLabel(cur);
    // 다음에 받을 열차 (승계)
    let next = "";
    const nd = segs.find((s) => s.type === "DRIVE" && s.s > t && s !== cur && s.leg && !s.leg.take);
    if (nd) {
      const L = nd.leg;
      const g = trainCands(crew?.byTrain, L)
        .filter((x) => x.id !== id && x.leg.to === L.from && x.leg.arr <= L.dep + 1 && x.leg.arr >= L.dep - 30)
        .sort((a, b) => b.leg.arr - a.leg.arr)[0];
      next = `${hm(L.dep)} ${L.from} ${L.no} ${g ? `승계 ← ${g.dia} ${g.name}` : "출발"}`;
    }
    return { where, next, id, driving: cur?.type === "DRIVE" };
  }, [segs, t, crew, depot, name]);
}
