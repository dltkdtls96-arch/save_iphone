// src/SettingsView.jsx  (v4)
import React from "react";
import {
  Settings as SettingsIcon,
  Upload,
  Edit3,
  Download,
  Globe,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Flag,
  User as UserIcon,
  Wand2,
  CalendarDays,
  FileText,
  Users,
  Palette,
  Moon,
  Sun,
  Image as ImageIcon,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { saveHolidayNames } from "./holidays";
import PasswordSettings from "./lock/PasswordSettings";
import { randomPalette } from "./uiTheme";
import { FONT_SCALES, FONTS, FONT_CATS, THEMES_LIGHT, THEMES_DARK, useUiPrefs, setUiPrefs, preloadFonts } from "./uiPrefs";
import {
  saveCommonDataToDB,
  fetchKoreanHolidaysDetailed,
  DEPOT_TO_ZIP_KEY,
  diagnoseStorage,
} from "./dataEngine";

// 안심 기지 전화번호 매핑 (이름 → 전화번호)
// 출처: 안심_전번.xlsx
// 자동 매칭 버튼으로 한 번에 채울 수 있음
const ANSIM_PHONE_MAP = {
  이정식: "010-5027-1525",
  박종태: "010-5122-7225",
  임정재: "010-2443-3730",
  임민우: "010-2598-2958",
  류기철: "010-8865-3062",
  남태문: "010-4475-5118",
  전경구: "010-8573-6318",
  손홍석: "010-5611-2231",
  김관동: "010-5354-4501",
  김희준: "010-3803-2786",
  이원진: "010-3511-5184",
  김우년: "010-3824-2384",
  김병재: "010-2519-0526",
  김성규: "010-6255-3981",
  이근수: "010-3545-7880",
  박정식: "010-4533-6094",
  강유덕: "010-8892-8087",
  조덕헌: "010-8608-0538",
  구민혁: "010-2858-4343",
  정운규: "010-7482-1005",
  채준호: "010-2572-2496",
  임병길: "010-3549-6802",
  강원희: "010-4478-1268",
  송기중: "010-2577-6526",
  왕진섭: "010-7107-0143",
  김호열: "010-2539-8512",
  허준석: "010-2805-0211",
  이상훈: "010-4166-9608",
  정범철: "010-5112-2184",
  김재곤: "010-2878-5214",
  우진하: "010-3305-5302",
  이상헌: "010-3820-2081",
  박경섭: "010-7220-4439",
  이재문: "010-9944-5004",
  윤영준: "010-8363-7575",
  문경주: "010-9411-2105",
  김현우: "010-2817-1074",
  김병국: "010-3235-1768",
  박상현: "010-2533-9930",
  권정진: "010-3521-3178",
  신동훈: "010-4333-9188",
  이상원: "010-9985-4895",
  최병환: "010-3446-2081",
  이기환: "010-4813-1425",
  정호창: "010-4243-3923",
  김성열: "010-2504-3139",
  이성철: "010-3205-6437",
  임대기: "010-8703-0369",
  이재헌: "010-2338-9797",
  김치완: "010-8857-0055",
  강병웅: "010-2510-0292",
  오중구: "010-9390-0407",
  권기석: "010-4339-7959",
  김종훈: "010-2250-2670",
  권용록: "010-6825-3021",
  함일남: "010-2527-8827",
  김상수: "010-8346-5215",
  이희한: "010-8851-8887",
  한남권: "010-6597-5611",
  박종률: "010-6509-0157",
  조재훈: "010-4436-1192",
  김건희: "010-4578-5689",
  박재민: "010-7751-2711",
  홍성민: "010-9967-2569",
  유용우: "010-4932-2124",
  김경구: "010-8000-2461",
  강동우: "010-2329-5336",
  박문우: "010-9325-8016",
  우진우: "010-6365-4296",
  박형민: "010-8511-6297",
  이상욱: "010-8851-3021",
  김찬우: "010-6767-2073",
  최우용: "010-5669-3554",
  박도현: "010-2925-4780",
  최동현: "010-2551-7399",
  이성재: "010-3433-1298",
  황병두: "010-3036-8003",
  엄인철: "010-4170-3103",
  이동혁: "010-5737-6690",
  김선정: "010-3121-8762",
  김성탁: "010-3867-5423",
  이상신: "010-3347-3953",
  김종규: "010-5152-4322",
  진위동: "010-9278-3582",
  권혁기: "010-3555-7277",
  강근영: "010-4840-8496",
  이원준: "010-6397-1886",
  백상우: "010-2924-9202",
  강인구: "010-5950-5001",
  이동호: "010-2007-0858",
  이창민: "010-8844-6414",
};

export default function SettingsView(props) {
  const {
    selectedDepot,
    setSelectedDepot,
    myName,
    setMyNameForDepot,
    nameList,
    holidaysText,
    setHolidaysText,
    newHolidayDate,
    setNewHolidayDate,
    nightDiaByDepot,
    setNightDiaForDepot,
    routeScaleByDepot,
    setRouteScaleForDepot,
    highlightMap,
    setHighlightMap,
    currentTableText,
    setTablesByDepot,
    selectedDate,
    setSelectedDate,
    DEPOTS,
    DEFAULT_HOLIDAYS_25_26,
    onUpload,
    buildGyodaeTable,
    theme,
    setTheme,
    onOpenSetupWizard,
    onResetAll,
    commonMap,
    setCommonMap,
    peopleRows,
    onRenamePerson,
  } = props;

  const palette = [
    "#ef4444",
    "#f97316",
    "#eab308",
    "#22c55e",
    "#06b6d4",
    "#3b82f6",
    "#8b5cf6",
    "#ec4899",
    "#94a3b8",
  ];

  const [editModeOn, setEditModeOn] = React.useState(false);
  const [editingIdx, setEditingIdx] = React.useState(-1);
  const [editField, setEditField] = React.useState(null);
  const [editValue, setEditValue] = React.useState("");

  // 인원 편집 정렬 모드: "seq" | "dia" | "name"
  const [personSortMode, setPersonSortMode] = React.useState("seq");

  // 정렬된 인원 목록 — 원본 인덱스(origIdx)를 함께 보관해서
  // 편집/저장은 여전히 peopleRows 의 원본 순번 기준으로 동작하도록 함.
  const sortedPeople = React.useMemo(() => {
    const list = (peopleRows || []).map((row, origIdx) => ({ row, origIdx }));
    if (personSortMode === "name") {
      return list.sort((a, b) =>
        String(a.row?.name || "").localeCompare(String(b.row?.name || ""), "ko")
      );
    }
    if (personSortMode === "dia") {
      const rankOf = (dia) => {
        if (dia == null || dia === "") return [9999, 0, ""];
        if (typeof dia === "number") return [0, dia, ""];
        const s = String(dia).replace(/\s+/g, "");
        if (/^\d+$/.test(s)) return [0, Number(s), ""];
        if (/^대\d+$/.test(s)) return [1, Number(s.replace(/\D/g, "")), s];
        if (s === "주") return [2, 0, s];
        if (s === "야") return [2, 1, s];
        if (s.includes("비") || s.endsWith("~")) return [3, 0, s];
        if (s.startsWith("휴") || s === "휴가" || s === "교육")
          return [4, 0, s];
        return [5, 0, s];
      };
      return list.sort((a, b) => {
        const [ra, va, sa] = rankOf(a.row?.dia);
        const [rb, vb, sb] = rankOf(b.row?.dia);
        if (ra !== rb) return ra - rb;
        if (va !== vb) return va - vb;
        if (sa !== sb) return String(sa).localeCompare(String(sb));
        return String(a.row?.name || "").localeCompare(
          String(b.row?.name || ""),
          "ko"
        );
      });
    }
    return list;
  }, [peopleRows, personSortMode]);

  const [holidayLoading, setHolidayLoading] = React.useState(false);
  const [holidayMsg, setHolidayMsg] = React.useState("");
  const [, setHolidayStamp] = React.useState(0); // 출처 표시 갱신용

  const [tsvOpen, setTsvOpen] = React.useState(false);
  const [page, setPage] = React.useState("main");
  React.useEffect(() => {
    // 화면 높이 다시 맞추기 (탭바 바로 위까지)
    const t = setTimeout(() => window.dispatchEvent(new Event("resize")), 30);
    return () => clearTimeout(t);
  }, [page]);

  const normalizeHolidays = (text) => {
    const set = new Set(
      (text || "")
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    );
    return [...set].sort().join("\n");
  };

  const beginEdit = (idx, field, currentValue) => {
    setEditingIdx(idx);
    setEditField(field);
    setEditValue(currentValue || "");
  };

  const cancelEdit = () => {
    setEditingIdx(-1);
    setEditField(null);
    setEditValue("");
  };

  // ─────────────────────────────────────────
  //  안심 전화번호 자동 매칭
  // ─────────────────────────────────────────
  const [autoFillMsg, setAutoFillMsg] = React.useState("");

  const autoFillAnsimPhones = async (overwrite = false) => {
    if (selectedDepot !== "안심") {
      setAutoFillMsg("⚠️ 안심 기지에서만 사용 가능합니다.");
      return;
    }
    const key = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
    const common = commonMap?.[key];
    if (!common?.names?.length) {
      setAutoFillMsg("⚠️ 안심 데이터가 없습니다.");
      return;
    }

    const names = common.names;
    const oldPhones = Array.isArray(common.phones)
      ? [...common.phones]
      : new Array(names.length).fill("");
    while (oldPhones.length < names.length) oldPhones.push("");

    const newPhones = [...oldPhones];
    let matched = 0;
    let skipped = 0;
    let unmatched = [];

    names.forEach((name, i) => {
      const phoneFromMap = ANSIM_PHONE_MAP[String(name || "").trim()];
      if (phoneFromMap) {
        if (newPhones[i] && !overwrite) {
          skipped++;
        } else {
          newPhones[i] = phoneFromMap;
          matched++;
        }
      } else if (name) {
        unmatched.push(name);
      }
    });

    const nextMap = {
      ...commonMap,
      [key]: { ...common, phones: newPhones },
    };
    setCommonMap?.(nextMap);
    try {
      await saveCommonDataToDB(nextMap);
    } catch {}

    let msg = `✅ ${matched}명 전화번호 자동 등록 완료`;
    if (skipped > 0) msg += ` · 기존 유지 ${skipped}명`;
    if (unmatched.length > 0) {
      msg += ` · 명단에 없는 사람 ${unmatched.length}명 (수동 입력 필요)`;
    }
    setAutoFillMsg(msg);
    setTimeout(() => setAutoFillMsg(""), 8000);
  };

  // ─────────────────────────────────────────
  //  이름/전화번호 편집 커밋
  // ─────────────────────────────────────────
  const commitEdit = async () => {
    if (editingIdx < 0 || !editField) return;
    const newVal = editValue.trim();
    const oldRow = peopleRows?.[editingIdx];

    const norm = (s) =>
      String(s || "")
        .replace(/\s+/g, "")
        .toLowerCase();

    if (editField === "name") {
      const oldName = oldRow?.name || "";
      if (!newVal || newVal === oldName) {
        cancelEdit();
        return;
      }

      const key = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
      const common = commonMap?.[key];
      if (!common?.names?.length) {
        cancelEdit();
        return;
      }

      const newKey = norm(newVal);
      const oldKey = norm(oldName);

      if (newKey === oldKey) {
        const newNames = [...common.names];
        newNames[editingIdx] = newVal;
        const nextMap = { ...commonMap, [key]: { ...common, names: newNames } };
        setCommonMap?.(nextMap);
        try {
          await saveCommonDataToDB(nextMap);
        } catch {}
        try {
          const lines = (currentTableText || "").split(/\r?\n/);
          if (lines.length > editingIdx + 1) {
            const cols = lines[editingIdx + 1].split("\t");
            if (cols.length >= 2) {
              cols[1] = newVal;
              lines[editingIdx + 1] = cols.join("\t");
              setTablesByDepot?.((prev) => ({
                ...(prev || {}),
                [selectedDepot]: lines.join("\n"),
              }));
            }
          }
        } catch {}
        cancelEdit();
        return;
      }

      const swapCandidates = common.names
        .map((n, i) => ({ n, i }))
        .filter((x) => norm(x.n) === newKey && x.i !== editingIdx);

      if (swapCandidates.length > 1) {
        alert(
          `"${newVal}" 이름을 가진 사람이 여러 명 있습니다.\n자리 교환 대상을 특정할 수 없습니다.`
        );
        cancelEdit();
        return;
      }

      if (swapCandidates.length === 1) {
        const swapIdx = swapCandidates[0].i;
        const swapName = common.names[swapIdx];
        const ok = window.confirm(
          `"${newVal}" 은(는) 이미 다른 자리에 있는 사람입니다.\n\n` +
            `"${oldName}" ↔ "${swapName}" 두 사람의 자리를 서로 바꾸시겠습니까?\n\n` +
            `교번도 함께 바뀝니다.`
        );
        if (!ok) {
          cancelEdit();
          return;
        }

        const newNames = [...common.names];
        newNames[editingIdx] = swapName;
        newNames[swapIdx] = oldName;

        const oldPhones = common.phones || [];
        const newPhones = [...oldPhones];
        if (oldPhones.length === common.names.length) {
          newPhones[editingIdx] = oldPhones[swapIdx] || "";
          newPhones[swapIdx] = oldPhones[editingIdx] || "";
        }

        const nextMap = {
          ...commonMap,
          [key]: { ...common, names: newNames, phones: newPhones },
        };
        setCommonMap?.(nextMap);
        try {
          await saveCommonDataToDB(nextMap);
        } catch {}

        try {
          const lines = (currentTableText || "").split(/\r?\n/);
          const aLine = editingIdx + 1;
          const bLine = swapIdx + 1;
          if (lines.length > Math.max(aLine, bLine)) {
            const aCols = lines[aLine].split("\t");
            const bCols = lines[bLine].split("\t");
            if (aCols.length >= 2 && bCols.length >= 2) {
              const tmp = aCols[1];
              aCols[1] = bCols[1];
              bCols[1] = tmp;
              lines[aLine] = aCols.join("\t");
              lines[bLine] = bCols.join("\t");
              setTablesByDepot?.((prev) => ({
                ...(prev || {}),
                [selectedDepot]: lines.join("\n"),
              }));
            }
          }
        } catch {}

        cancelEdit();
        return;
      }

      // 단순 개명 — App 쪽 함수로 처리해서 일일 변경·강조색·그룹·내 이름까지
      // 함께 새 이름으로 옮긴다 (예전엔 이름만 바뀌고 일일 변경이 끊겼음)
      const sameOld = common.names.filter((n) => norm(n) === oldKey).length;
      if (onRenamePerson && oldName.trim() && sameOld === 1) {
        await onRenamePerson(oldName, newVal);
      } else {
        const newNames = [...common.names];
        newNames[editingIdx] = newVal;
        const nextMap = { ...commonMap, [key]: { ...common, names: newNames } };
        setCommonMap?.(nextMap);
        try {
          await saveCommonDataToDB(nextMap);
        } catch {}
        if (myName === oldName) setMyNameForDepot?.(selectedDepot, newVal);
      }
    }

    if (editField === "phone") {
      const oldPhone = oldRow?.phone || "";
      if (newVal === oldPhone) {
        cancelEdit();
        return;
      }

      const key = DEPOT_TO_ZIP_KEY[selectedDepot] || selectedDepot;
      if (commonMap?.[key]) {
        const len = commonMap[key].names?.length || 0;
        const newPhones = Array.isArray(commonMap[key].phones)
          ? [...commonMap[key].phones]
          : new Array(len).fill("");
        while (newPhones.length < len) newPhones.push("");
        newPhones[editingIdx] = newVal;
        const nextMap = {
          ...commonMap,
          [key]: { ...commonMap[key], phones: newPhones },
        };
        setCommonMap?.(nextMap);
        try {
          await saveCommonDataToDB(nextMap);
        } catch {}
      }
    }

    cancelEdit();
  };

  const autoLoadKoreanHolidays = async () => {
    setHolidayLoading(true);
    setHolidayMsg("");
    try {
      const thisYear = new Date().getFullYear();
      const existing = new Set(
        (holidaysText || "")
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      );
      const SRC = {
        kasi: "천문연 공식",
        official: "공식(CDN)",
        builtin: "앱 내장",
        nager: "임시(해외 API)",
        fixed: "고정일만",
      };
      const parts = [];
      const extras = [];
      let thisYearSource = "";
      let added = 0;
      for (let y = thisYear - 1; y <= thisYear + 2; y++) {
        const { dates, source, names } = await fetchKoreanHolidaysDetailed(y);
        if (names) saveHolidayNames(names);
        dates.forEach((d) => {
          if (!existing.has(d)) {
            existing.add(d);
            added++;
          }
        });
        parts.push(`${y} ${SRC[source] || source}`);
        if (y === thisYear) thisYearSource = source;
        // 공식 데이터가 있는 해: 공식에 없는 날짜는 알려주기만 (직접 넣은 회사 휴일일 수 있음)
        if (source === "kasi" || source === "official") {
          const off = new Set(dates);
          [...existing]
            .filter((d) => d.startsWith(`${y}-`) && !off.has(d))
            .forEach((d) => extras.push(d));
        }
      }
      setHolidaysText([...existing].sort().join("\n"));
      try {
        localStorage.setItem(
          "holidaySyncInfo",
          JSON.stringify({ source: thisYearSource, at: Date.now() })
        );
      } catch {}
      setHolidayStamp(Date.now());
      setHolidayMsg(
        `✅ ${added}개 추가 · ${parts.join(" / ")}` +
          (extras.length
            ? `\n⚠️ 공식 공휴일이 아닌 날짜 ${extras.length}개: ${extras.join(", ")} (직접 넣은 게 아니면 지우세요)`
            : "")
      );
    } catch (err) {
      setHolidayMsg(`⚠️ 가져오기 실패 — ${err.message || "오프라인?"}`);
    } finally {
      setHolidayLoading(false);
    }
  };

  const go = (p) => {
    setPage(p);
    try {
      document.querySelector(".ui-settings")?.scrollTo?.({ top: 0 });
    } catch {}
  };
  const TITLES = {
    people: "인원·전화번호 편집",
    holiday: "공휴일",
    look: "테마 색·글자",
    scale: "행로표 배율",
    highlight: "사람별 강조 색",
    tsv: "TSV 고급편집",
    diag: "저장소 진단",
  };
  const isTsvDepot = selectedDepot === "교대" || selectedDepot === "교대(외)";
  const Row = ({ color, icon, label, value, onClick, children, danger }) => (
    <button type="button" className={"ui-srowbtn" + (danger ? " danger" : "")} onClick={onClick}>
      {icon && (
        <span className="ic" style={{ background: color }}>
          {icon}
        </span>
      )}
      <span className="lb">{label}</span>
      {value != null && <span className="val">{value}</span>}
      {children}
      {onClick && <ChevronRight size={17} className="chev" />}
    </button>
  );

  return (
    <div className="ui-scroll ui-settings" aria-label="설정">
      {page === "main" ? (
        <>
          <h1 className="ui-h1" style={{ height: 40, display: "flex", alignItems: "center" }}>
            설정
          </h1>

          <div className="ui-glabel">내 정보</div>
          <div className="ui-group">
            <label className="ui-srowbtn">
              <span className="ic" style={{ background: "#3182f6" }}>
                <Flag size={16} />
              </span>
              <span className="lb">소속</span>
              <span className="val">{selectedDepot}</span>
              <ChevronDown size={16} className="chev" />
              <select className="ovl" value={selectedDepot} onChange={(e) => setSelectedDepot(e.target.value)}>
                {DEPOTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="ui-srowbtn">
              <span className="ic" style={{ background: "#3182f6" }}>
                <UserIcon size={16} />
              </span>
              <span className="lb">내 이름</span>
              <span className="val">{myName || "선택 안 함"}</span>
              <ChevronDown size={16} className="chev" />
              <select className="ovl" value={myName} onChange={(e) => setMyNameForDepot(selectedDepot, e.target.value)}>
                {["", ...[...new Set((nameList || []).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"))].map((n) => (
                  <option key={n || "_empty"} value={n}>
                    {n || "(미선택)"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="ui-glabel">교번 데이터</div>
          <div className="ui-group">
            <Row color="#00a878" icon={<Wand2 size={16} />} label="설정 마법사 다시 실행" onClick={() => onOpenSetupWizard?.()} />
            <Row color="#f04452" icon={<CalendarDays size={16} />} label="공휴일" value="자동 등록 · 직접 추가" onClick={() => go("holiday")} />
            {isTsvDepot && <Row color="#6b7684" icon={<FileText size={16} />} label="TSV 고급편집" onClick={() => go("tsv")} />}
          </div>

          <div className="ui-glabel">사람</div>
          <div className="ui-group">
            <Row color="#8a3ffc" icon={<Users size={16} />} label="인원·전화번호 편집" value={`${(nameList || []).length}명`} onClick={() => go("people")} />
            <Row color="#8a3ffc" icon={<Palette size={16} />} label="사람별 강조 색" onClick={() => go("highlight")} />
          </div>

          <div className="ui-glabel">화면</div>
          <div className="ui-group">
            {import.meta.env.VITE_FORCE_LIGHT !== "1" && (
            <div className="ui-srowbtn">
              <span className="ic" style={{ background: "#4e5968" }}>
                {theme === "dark" ? <Moon size={16} /> : <Sun size={16} />}
              </span>
              <span className="lb">테마</span>
              <div className="ui-seg" style={{ width: 150, "--i": theme === "dark" ? 1 : 0, "--n": 2 }}>
                <button type="button" aria-selected={theme !== "dark"} onClick={() => setTheme?.("light")}>
                  라이트
                </button>
                <button type="button" aria-selected={theme === "dark"} onClick={() => setTheme?.("dark")}>
                  다크
                </button>
              </div>
            </div>
            )}
            <Row color="#4e5968" icon={<Palette size={16} />} label="테마 색 · 글자 크기 · 글꼴" onClick={() => go("look")} />
            <Row color="#4e5968" icon={<ImageIcon size={16} />} label="행로표 배율" value={`${Math.round((routeScaleByDepot?.[selectedDepot] ?? 1) * 100)}%`} onClick={() => go("scale")} />
          </div>

          <div className="ui-glabel">도움</div>
          <div className="ui-group">
            <Row color="#0ea5a5" icon={<Stethoscope size={16} />} label="저장소 진단" onClick={() => go("diag")} />
          </div>

          <button type="button" className="ui-danger" onClick={() => onResetAll?.()}>
            <Trash2 size={17} />
            모든 데이터 초기화
          </button>
          <div className="ui-note">초기화하면 교번·인원·공휴일·변경 기록이 모두 지워지고 설정 마법사가 다시 열려요</div>
        </>
      ) : (
        <>
          <div className="ui-subhead">
            <button type="button" className="ui-back" onClick={() => go("main")}>
              <ChevronLeft size={20} />
              설정
            </button>
            <h1 className="ui-h1">{TITLES[page]}</h1>
          </div>
          <div className="ui-subbody">
            {page === "people" && (
              <>
            {/* ─── 인원 편집 ─── */}
            <div className="mt-5 p-4 rounded-2xl bg-gray-900/60 border border-gray-700/40">
              <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                <label className="text-sm font-semibold text-gray-200 flex items-center gap-1">
                  <Edit3 className="w-3.5 h-3.5" />
                  인원 편집 ({selectedDepot})
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-gray-400">
                    {peopleRows?.length || 0}명
                  </span>
                  <button
                    onClick={() => {
                      setPersonSortMode((m) =>
                        m === "seq" ? "dia" : m === "dia" ? "name" : "seq"
                      );
                      cancelEdit();
                    }}
                    className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition"
                    title="정렬 방식 변경"
                  >
                    {personSortMode === "seq"
                      ? "순번 ↓"
                      : personSortMode === "dia"
                      ? "DIA ↓"
                      : "이름 ↓"}
                  </button>
                  <button
                    onClick={() => {
                      setEditModeOn((v) => !v);
                      cancelEdit();
                    }}
                    className={
                      "px-3 py-1 rounded-lg text-[11px] font-semibold transition " +
                      (editModeOn
                        ? "bg-amber-500 hover:bg-amber-400 text-gray-900"
                        : "bg-indigo-600 hover:bg-indigo-500 text-white")
                    }
                  >
                    {editModeOn ? "✓ 수정 완료" : "✏️ 수정 모드"}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-gray-400 mb-2 leading-relaxed">
                {editModeOn ? (
                  <span className="text-amber-300">
                    🔧 수정 모드 — 이름/전화번호를 눌러 변경하세요. 입력 후{" "}
                    <b>Enter 또는 ✓</b> 로 저장. 이미 존재하는 이름이면{" "}
                    <b>자리 교환(스왑)</b>, 새 이름이면 <b>단순 개명</b>됩니다.
                  </span>
                ) : (
                  <>인사이동·오타 수정·전화번호 추가 시 "수정 모드"를 켜세요.</>
                )}
              </p>

              {/* 안심 전화번호 자동 매칭 */}
              {selectedDepot === "안심" && (
                <div className="mb-3 p-2.5 rounded-lg bg-emerald-900/30 border border-emerald-500/30">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[11px] text-emerald-200">
                      📞 안심 전화번호 일괄 등록
                      <span className="text-[10px] text-emerald-300/70 ml-1">
                        (내장 명단 91명)
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => autoFillAnsimPhones(false)}
                        className="px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                        title="비어있는 사람만 채우기"
                      >
                        빈 칸만 채우기
                      </button>
                      <button
                        type="button"
                        onClick={() => autoFillAnsimPhones(true)}
                        className="px-2.5 py-1 rounded text-[11px] font-semibold bg-amber-600 hover:bg-amber-500 text-white"
                        title="기존 번호도 모두 덮어쓰기"
                      >
                        전체 덮어쓰기
                      </button>
                    </div>
                  </div>
                  {autoFillMsg && (
                    <div className="mt-2 text-[11px] text-emerald-100 leading-relaxed">
                      {autoFillMsg}
                    </div>
                  )}
                  <div className="mt-1 text-[10px] text-emerald-400/70 leading-relaxed">
                    명단에 없는 사람은 수정 모드에서 직접 입력하세요.
                  </div>
                </div>
              )}

              {(peopleRows?.length || 0) > 0 && (
                <div className="grid grid-cols-[24px_42px_minmax(56px,1fr)_minmax(0,1.4fr)] gap-2 px-1.5 pb-1 text-[10px] text-gray-500 border-b border-gray-700/50">
                  <span className="text-right">#</span>
                  <span>교번</span>
                  <span>이름</span>
                  <span>전화번호</span>
                </div>
              )}

              <div className="max-h-[360px] overflow-y-auto pr-1 space-y-0.5 mt-1">
                {sortedPeople.map(({ row, origIdx }) => {
                  const i = origIdx;
                  const editingName =
                    editModeOn && editingIdx === i && editField === "name";
                  const editingPhone =
                    editModeOn && editingIdx === i && editField === "phone";
                  const anyEditing = editingName || editingPhone;

                  const diaLabel =
                    row?.dia == null
                      ? "-"
                      : typeof row.dia === "number"
                      ? String(row.dia)
                      : String(row.dia);

                  let diaColor = "text-gray-300";
                  const diaStr = String(row?.dia || "").replace(/\s/g, "");
                  if (typeof row?.dia === "string") {
                    if (diaStr.startsWith("휴") || diaStr.includes("비"))
                      diaColor = "text-gray-400";
                    else if (diaStr.endsWith("~")) diaColor = "text-gray-400";
                    else if (diaStr.startsWith("대")) {
                      const outEmpty = !row?.weekday?.out;
                      diaColor = outEmpty ? "text-sky-300" : "text-purple-300";
                    } else if (diaStr === "야") diaColor = "text-sky-300";
                    else if (diaStr === "주") diaColor = "text-yellow-300";
                  } else if (typeof row?.dia === "number") {
                    const outEmpty = !row?.weekday?.out;
                    const inEmpty = !row?.weekday?.in;
                    if (inEmpty && !outEmpty) diaColor = "text-gray-400";
                    else if (outEmpty) diaColor = "text-sky-300";
                    else diaColor = "text-yellow-300";
                  }

                  return (
                    <div
                      key={`${row.name}-${i}`}
                      className={
                        "grid grid-cols-[24px_42px_minmax(56px,1fr)_minmax(0,1.4fr)] gap-2 items-center p-2 rounded-md transition text-xs " +
                        (anyEditing
                          ? "bg-amber-900/30 ring-1 ring-amber-500/50"
                          : editModeOn
                          ? "bg-gray-800/60 hover:bg-gray-700/60"
                          : "bg-gray-800/60")
                      }
                    >
                      <span className="text-[10px] text-gray-500 text-right">
                        {i + 1}
                      </span>
                      <span className={`text-sm font-bold ${diaColor}`}>
                        {diaLabel}
                      </span>

                      {editingName ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            className="flex-1 min-w-0 bg-gray-700 rounded px-1.5 py-0.5 text-xs text-gray-100 outline-none focus:ring-1 focus:ring-amber-400"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (
                                e.key === "Enter" &&
                                !e.nativeEvent.isComposing
                              )
                                commitEdit();
                              if (e.key === "Escape") cancelEdit();
                            }}
                          />
                          <button
                            type="button"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={commitEdit}
                            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold"
                          >
                            ✓
                          </button>
                          <button
                            type="button"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={cancelEdit}
                            className="px-1.5 py-0.5 rounded bg-gray-600 text-gray-100 text-[10px]"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <span
                          className={
                            "truncate text-gray-100 " +
                            (editModeOn
                              ? "cursor-pointer hover:text-amber-300"
                              : "")
                          }
                          onClick={() => {
                            if (editModeOn) beginEdit(i, "name", row.name);
                          }}
                        >
                          {row.name || (
                            <span className="text-gray-500">(빈칸)</span>
                          )}
                        </span>
                      )}

                      {editingPhone ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            type="tel"
                            className="flex-1 min-w-0 bg-gray-700 rounded px-1.5 py-0.5 text-[11px] text-gray-100 outline-none focus:ring-1 focus:ring-amber-400"
                            placeholder="010-..."
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitEdit();
                              if (e.key === "Escape") cancelEdit();
                            }}
                          />
                          <button
                            type="button"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={commitEdit}
                            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold"
                          >
                            ✓
                          </button>
                          <button
                            type="button"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={cancelEdit}
                            className="px-1.5 py-0.5 rounded bg-gray-600 text-gray-100 text-[10px]"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <span
                          className={
                            "truncate text-[11px] " +
                            (row.phone ? "text-emerald-300" : "text-gray-500") +
                            (editModeOn
                              ? " cursor-pointer hover:text-amber-300"
                              : "")
                          }
                          onClick={() => {
                            if (editModeOn)
                              beginEdit(i, "phone", row.phone || "");
                          }}
                        >
                          {row.phone || (editModeOn ? "＋추가" : "—")}
                        </span>
                      )}
                    </div>
                  );
                })}
                {(peopleRows?.length || 0) === 0 && (
                  <div className="text-xs text-gray-500 py-4 text-center">
                    먼저 설정 마법사를 실행해 데이터를 등록하세요.
                  </div>
                )}
              </div>
            </div>

              </>
            )}
            {page === "holiday" && (
              <>
            {/* 공휴일 관리 */}
            <div className="mt-5 p-4 rounded-2xl bg-gray-900/60 shadow-inner border border-gray-700/40 text-sm">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <label className="font-semibold text-gray-200">
                  공휴일 관리
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={autoLoadKoreanHolidays}
                    disabled={holidayLoading}
                    className="px-2 py-1 rounded-lg bg-green-600 hover:bg-green-500 disabled:bg-gray-700 text-[11px] text-white flex items-center gap-1"
                  >
                    {holidayLoading ? (
                      <>
                        <div className="w-3 h-3 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
                        로딩중
                      </>
                    ) : (
                      <>
                        <Globe className="w-3 h-3" />
                        🇰🇷 자동 등록
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setHolidaysText("")}
                    className="px-2 py-1 rounded-lg bg-gray-700 hover:bg-gray-600 text-[11px] text-gray-100"
                  >
                    초기화
                  </button>
                </div>
              </div>

              {holidayMsg && (
                <div className="mb-3 p-2 rounded-lg bg-gray-800/80 text-[11px] text-gray-200 whitespace-pre-line">
                  {holidayMsg}
                </div>
              )}

              <div className="flex items-center gap-2 mb-3">
                <input
                  type="date"
                  className="flex-1 bg-gray-700 rounded-xl px-3 py-1.5 text-sm text-gray-100 focus:ring-2 focus:ring-cyan-500 outline-none"
                  value={newHolidayDate || ""}
                  onChange={(e) => setNewHolidayDate(e.target.value)}
                />
                <button
                  onClick={() => {
                    if (!newHolidayDate) return;
                    const merged = normalizeHolidays(
                      [holidaysText, newHolidayDate].filter(Boolean).join("\n")
                    );
                    setHolidaysText(merged);
                    setNewHolidayDate("");
                  }}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs text-white"
                >
                  수동추가
                </button>
              </div>
              <textarea
                className="w-full bg-gray-800 rounded-xl p-2 h-28 text-sm text-gray-100 font-mono leading-5 whitespace-pre resize-none"
                placeholder={"2025-01-01\n2025-02-10\n2025-03-01"}
                value={holidaysText}
                onChange={(e) => setHolidaysText(e.target.value)}
                onBlur={(e) =>
                  setHolidaysText(normalizeHolidays(e.target.value))
                }
              />
              <HolidaySourceInfo />
              <div className="text-xs text-gray-400 mt-2 leading-relaxed">
                • <span className="text-green-300">🇰🇷 자동 등록</span> → 한국
                공휴일(한국천문연구원 특일정보 기준, 설·추석·대체·임시공휴일 포함)을 가져와 병합. 앱을 열 때도 1주일마다 자동 확인
                <br />
                • 쉼표(,) 또는 줄바꿈으로 수동 입력 가능
                <br />• 일요일은 자동으로 '휴일' 처리됨
              </div>
            </div>
              </>
            )}
            {page === "look" && <TextPrefsCard theme={theme} />}
            {page === "scale" && (
              <>
            {/* 행로표 이미지 배율 */}
            <div className="p-3 rounded-2xl bg-gray-900/60 text-sm">
              <div className="font-semibold mb-2">
                행로표 배율 ({selectedDepot || "소속 미선택"})
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="range"
                  min={1}
                  max={2}
                  step={0.1}
                  value={routeScaleByDepot?.[selectedDepot] ?? 1}
                  onChange={(e) =>
                    setRouteScaleForDepot?.(
                      selectedDepot,
                      Math.min(2, Math.max(1, parseFloat(e.target.value) || 1))
                    )
                  }
                  className="flex-1 min-w-[120px]"
                />
                <span className="font-semibold tabular-nums w-12 text-right">
                  {(routeScaleByDepot?.[selectedDepot] ?? 1).toFixed(1)}x
                </span>
              </div>
              <div className="flex gap-1 mt-2 flex-wrap">
                {[1, 1.2, 1.5, 1.8, 2].map((v) => (
                  <button
                    key={v}
                    className="px-2 py-1 rounded bg-gray-700 hover:bg-gray-600 text-xs"
                    onClick={() => setRouteScaleForDepot?.(selectedDepot, v)}
                  >
                    {v}x
                  </button>
                ))}
                <button
                  className="px-2 py-1 rounded bg-gray-700 hover:bg-gray-600 text-xs ml-auto"
                  onClick={() => {
                    const val = routeScaleByDepot?.[selectedDepot] ?? 1;
                    for (const d of DEPOTS) setRouteScaleForDepot?.(d, val);
                  }}
                >
                  모든 소속에 적용
                </button>
              </div>
            </div>

              </>
            )}
            {page === "highlight" && (
              <>
            {/* 강조 색상 */}
            <div className="p-3 rounded-2xl bg-gray-900/60 text-sm">
              <div className="font-semibold mb-2">특정 사람 강조 색상</div>
              <div className="space-y-2 max-h-[360px] overflow-auto pr-1">
                {[...(nameList || [])]
                  .sort((a, b) => String(a).localeCompare(String(b), "ko"))
                  .map((n) => {
                    const current = highlightMap?.[n];
                    return (
                      <div
                        key={n}
                        className="p-2.5 rounded-xl bg-gray-800/60 border border-gray-700/40 transition-all hover:bg-gray-700/80"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-200 truncate w-20">
                              {n}
                            </span>
                            {current && (
                              <>
                                <span
                                  className="inline-block w-3 h-3 rounded-full ring-1 ring-gray-500"
                                  style={{ backgroundColor: current }}
                                />
                                <span className="text-[11px] text-gray-400">
                                  {current}
                                </span>
                              </>
                            )}
                          </div>
                          <button
                            onClick={() =>
                              setHighlightMap((prev) => {
                                const next = { ...(prev || {}) };
                                delete next[n];
                                return next;
                              })
                            }
                            className="px-2 h-6 rounded text-[11px] bg-gray-700 hover:bg-gray-600 transition-colors"
                          >
                            해제
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {palette.map((c) => (
                            <button
                              key={c}
                              onClick={() =>
                                setHighlightMap((prev) => ({
                                  ...(prev || {}),
                                  [n]: c,
                                }))
                              }
                              className={
                                "w-6 h-6 rounded-md ring-1 ring-gray-600 transition-transform hover:ring-white " +
                                (current === c
                                  ? "outline outline-2 outline-white scale-110"
                                  : "")
                              }
                              style={{ backgroundColor: c }}
                              title={c}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
              </>
            )}
            {page === "tsv" && (
              <>
        {/* TSV 고급편집 (교대·교대(외) 전용) */}
        {(selectedDepot === "교대" || selectedDepot === "교대(외)") && (
          <TsvEditorSection
            selectedDepot={selectedDepot}
            currentTableText={currentTableText}
            setTablesByDepot={setTablesByDepot}
            buildGyodaeTable={buildGyodaeTable}
            onUpload={onUpload}
            tsvOpen={tsvOpen}
            setTsvOpen={setTsvOpen}
          />
        )}
        {!(selectedDepot === "교대" || selectedDepot === "교대(외)") && (
          <section className="rounded-2xl bg-gray-900/60 border border-gray-700/40 px-4 py-3 text-[12px] text-gray-400">
            <span className="font-semibold text-gray-300">📄 TSV 고급편집</span>
            <span className="ml-2 text-[11px]">
              교대 / 교대(외) 에서만 사용 가능합니다.
            </span>
            <div className="mt-1 text-[11px] text-gray-500 leading-relaxed">
              ZIP 기지(안심/월배/경산/문양)는 위의 "인원 편집" 섹션에서 이름과
              전화번호를 수정하세요. 교번 자리 바꾸기는 전체 교번 화면의 수정
              모드(✏️)에서 셀을 눌러 진행합니다.
            </div>
          </section>
        )}

              </>
            )}
            {page === "diag" && (
              <>
        {/* ─── 저장소 진단 ─── */}
        <section className="rounded-2xl bg-slate-800/60 border border-slate-700 p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-semibold text-slate-200">
              🔍 저장소 진단
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
            행로표 이미지가 날아갔을 때 이 버튼을 눌러 결과를 그대로 공유해
            주세요. 복사 버튼을 누르면 클립보드에 담깁니다.
          </p>
          <button
            type="button"
            onClick={async () => {
              try {
                const report = await diagnoseStorage();
                const el = document.getElementById("storage-diag-output");
                if (el) el.textContent = report;
                try {
                  await navigator.clipboard?.writeText?.(report);
                } catch {}
              } catch (e) {
                const el = document.getElementById("storage-diag-output");
                if (el) el.textContent = "진단 실패: " + (e?.message || e);
              }
            }}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold transition"
          >
            🔍 진단 실행 + 결과 복사
          </button>
          <pre
            id="storage-diag-output"
            className="mt-3 whitespace-pre-wrap break-all text-[10px] text-slate-300 bg-black/40 rounded-lg p-2 max-h-80 overflow-auto"
          ></pre>
        </section>

              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function TsvEditorSection({
  selectedDepot,
  currentTableText,
  setTablesByDepot,
  buildGyodaeTable,
  onUpload,
  tsvOpen,
  setTsvOpen,
}) {
  const [draft, setDraft] = React.useState(currentTableText || "");
  const [dirty, setDirty] = React.useState(false);

  React.useEffect(() => {
    setDraft(currentTableText || "");
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDepot]);

  React.useEffect(() => {
    if (dirty) return;
    setDraft(currentTableText || "");
  }, [currentTableText, dirty]);

  const onDraftChange = (v) => {
    setDraft(v);
    if (v !== (currentTableText || "")) setDirty(true);
    else setDirty(false);
  };

  const apply = () => {
    setTablesByDepot((prev) => ({ ...(prev || {}), [selectedDepot]: draft }));
    setDirty(false);
  };

  const discard = () => {
    setDraft(currentTableText || "");
    setDirty(false);
  };

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      setDraft(text);
      setDirty(true);
    } catch {}
    e.target.value = "";
  };

  return (
    <section className="rounded-2xl bg-gray-900/60 border border-gray-700/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setTsvOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between text-sm hover:bg-gray-800/50 transition"
      >
        <span className="font-semibold text-gray-200">
          📄 TSV 고급편집 {tsvOpen ? "▼" : "▶"}
        </span>
        <span className="text-[11px] text-gray-500">
          {selectedDepot} 편집용 {dirty ? "· 미저장 변경 있음" : ""}
        </span>
      </button>
      {tsvOpen && (
        <div className="p-4 border-t border-gray-700/50">
          <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
            <div className="text-sm text-gray-300">다이아 표 (업로드/편집)</div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-700 hover:bg-gray-600 cursor-pointer text-xs">
                <Upload className="w-3.5 h-3.5" />
                CSV/TSV
                <input
                  type="file"
                  accept=".csv,.tsv,.txt"
                  className="hidden"
                  onChange={handleFile}
                />
              </label>
            </div>
          </div>

          {selectedDepot === "교대" && buildGyodaeTable && (
            <div className="mb-2">
              <button
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs text-white"
                onClick={() => {
                  setDraft(buildGyodaeTable());
                  setDirty(true);
                }}
              >
                교대 21일 순환표로 채우기
              </button>
            </div>
          )}

          <div className="text-xs text-gray-400 mb-1">
            헤더:
            순번,이름,dia,평일출근,평일퇴근,토요일출근,토요일퇴근,휴일출근,휴일퇴근
          </div>
          <textarea
            className={
              "w-full bg-gray-900 rounded-xl p-3 font-mono text-[10px] whitespace-pre overflow-x-auto resize-none outline-none " +
              (dirty
                ? "ring-2 ring-amber-500/60"
                : "ring-1 ring-gray-700/60 focus:ring-2 focus:ring-cyan-500")
            }
            rows={Math.max(10, (draft || "").split("\n").length + 2)}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            spellCheck={false}
          />

          <div className="mt-2 flex items-center justify-between flex-wrap gap-2">
            <div className="text-[11px] text-gray-400">
              {dirty ? (
                <span className="text-amber-300">
                  ⚠ 변경사항이 아직 반영되지 않았습니다 — 적용을 눌러주세요
                </span>
              ) : (
                <span>편집 후 "적용" 을 눌러야 캘린더/교번에 반영됩니다</span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!dirty}
                onClick={discard}
                className="px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-xs text-gray-100"
              >
                되돌리기
              </button>
              <button
                type="button"
                disabled={!dirty}
                onClick={apply}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs text-white font-semibold"
              >
                적용
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// 공휴일 데이터 출처·신뢰도 안내
const HOLIDAY_SOURCE_INFO = {
  kasi: {
    title: "한국천문연구원 특일정보 (공공데이터포털)",
    note: "정부 공식 데이터 · 매년 발표되는 월력요항 기준, 대체·임시공휴일·선거일까지 반영 · 신뢰도 가장 높음",
    tone: "text-emerald-300",
  },
  official: {
    title: "월력요항 정리본 (공개 데이터, 예비 경로)",
    note: "우주항공청 월력요항을 그대로 옮긴 공개 데이터 · 천문연 API 연결이 안 될 때 사용 · 신뢰도 높음",
    tone: "text-emerald-300",
  },
  builtin: {
    title: "앱 내장 목록",
    note: "앱에 넣어 둔 2025~2027 목록 · 인터넷 없이 동작 · 앱 업데이트 시점 기준",
    tone: "text-amber-300",
  },
  nager: {
    title: "해외 공휴일 API (임시)",
    note: "아직 정부 발표 전인 연도의 임시값 · 발표 후 자동으로 공식 데이터로 보완됨",
    tone: "text-amber-300",
  },
  fixed: {
    title: "양력 고정 공휴일만",
    note: "설·추석이 빠져 있을 수 있음 · 인터넷 연결 후 자동 등록을 눌러 주세요",
    tone: "text-rose-300",
  },
};

function HolidaySourceInfo() {
  let info = null;
  try {
    info = JSON.parse(localStorage.getItem("holidaySyncInfo") || "null");
  } catch {}
  const meta = HOLIDAY_SOURCE_INFO[info?.source] || {
    title: "앱 내장 목록",
    note: "아직 온라인 확인 전 · 앱을 열 때 1주일마다 자동 확인합니다",
    tone: "text-gray-300",
  };
  const when = info?.at
    ? new Date(info.at).toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
    : "";
  return (
    <div className="mt-2 p-2 rounded-lg bg-gray-800/70 text-[11px] leading-relaxed">
      <div className={meta.tone}>
        출처: <b>{meta.title}</b>
        {when ? <span className="text-gray-400"> · 마지막 확인 {when}</span> : null}
      </div>
      <div className="text-gray-400">{meta.note}</div>
    </div>
  );
}


// 설정 › 화면: 글자 크기 · 글꼴 (바로 적용, 이 폰에만 저장)
function TextPrefsCard({ theme }) {
  const p = useUiPrefs();
  React.useEffect(() => {
    preloadFonts();
  }, []);
  const dark = theme === "dark";
  const btn = (on) => "ui-optbtn flex-1 min-w-0 px-1 py-2 rounded-xl text-xs font-semibold whitespace-nowrap" + (on ? " on" : "");
  return (
    <div className="p-3 rounded-2xl bg-gray-900/60 text-sm">
      {[
        { key: "pl", title: "밝은 배경 색 (라이트 모드)", list: THEMES_LIGHT, mode: "light" },
        { key: "pd", title: "어두운 배경 색 (다크 모드)", list: THEMES_DARK, mode: "dark" },
      ]
        .filter((g) => g.mode === "light" || import.meta.env.VITE_FORCE_LIGHT !== "1")
        .map((g) => (
        <div key={g.key} className="mb-3">
          <div className="font-semibold mb-2 flex items-center gap-2">
            {g.title}
            {(dark ? "dark" : "light") === g.mode && <span className="ui-badge">지금 사용 중</span>}
          </div>
          <div className="ui-swatches">
            {g.list.map((o) => (
              <button
                key={o.v}
                type="button"
                className="ui-swatch"
                aria-pressed={(p[g.key] || "blue") === o.v}
                onClick={() => setUiPrefs({ [g.key]: o.v })}
              >
                <span className="bgchip" style={{ background: o.bg }}>
                  <i style={{ background: o.c[0] }} />
                  <i style={{ background: o.c[1] }} />
                  <i style={{ background: o.c[2] }} />
                  <i style={{ background: o.c[3] }} />
                </span>
                {o.label}
              </button>
            ))}
            {(() => {
              const ck = g.mode === "dark" ? "cd" : "cl";
              const cu = p[ck] || (g.mode === "dark" ? { bg: "#1b1f2a", accent: "#6aa8ff" } : { bg: "#eef1f5", accent: "#2f6feb" });
              return (
                <button
                  type="button"
                  className="ui-swatch"
                  aria-pressed={p[g.key] === "custom"}
                  onClick={() => setUiPrefs({ [g.key]: "custom", [ck]: cu })}
                >
                  <span className="bgchip custom" style={{ background: cu.bg }}>
                    <i style={{ background: cu.accent }} />
                    <em>+</em>
                  </span>
                  직접 만들기
                </button>
              );
            })()}
          </div>
          {p[g.key] === "custom" && (() => {
            const ck = g.mode === "dark" ? "cd" : "cl";
            const cu = p[ck] || (g.mode === "dark" ? { bg: "#1b1f2a", accent: "#6aa8ff" } : { bg: "#eef1f5", accent: "#2f6feb" });
            const set = (patch) => setUiPrefs({ [ck]: { ...cu, ...patch } });
            const auto = g.mode === "dark" ? { day: "#ffc342", night: "#5bc0ff", dae: "#c69cff" } : { day: "#d97706", night: "#2563eb", dae: "#7c3aed" };
            const Pick = ({ k, label, opt }) => (
              <label className={"ui-cpick" + (opt && !cu[k] ? " auto" : "")}>
                <input type="color" value={cu[k] || (k === "card" ? cu.bg : auto[k]) || "#888888"} onChange={(e) => set({ [k]: e.target.value })} />
                <span>{label}</span>
                {opt &&
                  (cu[k] ? (
                    <button type="button" className="ui-cauto" onClick={(e) => (e.preventDefault(), set({ [k]: null }))}>
                      자동으로
                    </button>
                  ) : (
                    <small>자동</small>
                  ))}
              </label>
            );
            return (
              <div className="ui-custom">
                <Pick k="bg" label="배경" />
                <Pick k="accent" label="강조" />
                <Pick k="card" label="카드" opt />
                <Pick k="day" label="주간" opt />
                <Pick k="night" label="야간" opt />
                <Pick k="dae" label="대기" opt />
                <label className="ui-cdepth">
                  <span>
                    카드 떠 보임 <b>{Math.round((cu.depth ?? 0.5) * 100)}</b>
                  </span>
                  <input type="range" min={0} max={1} step={0.05} value={cu.depth ?? 0.5} onChange={(e) => set({ depth: Number(e.target.value) })} />
                </label>
                <button type="button" className="ui-crandom" onClick={() => setUiPrefs({ [ck]: randomPalette(g.mode === "dark") })}>
                  🎲 무작위 추천
                </button>
                <small>배경·강조만 골라도 나머지(카드·칸·글씨·테두리·주간/야간/대기)는 잘 보이게 자동으로 맞춰져요 · '자동'인 색은 눌러서 직접 바꿀 수 있어요</small>
              </div>
            );
          })()}
        </div>
      ))}
      <div className="-mt-1 mb-3 text-[11px] text-gray-400">라이트·다크 각각 골라 두면 모드를 바꿀 때 자동으로 바뀌어요 · 큰 점 = 강조 색, 작은 점 = 주간·야간·대기</div>
      <div className="font-semibold mb-2">글자 크기</div>
      <div className="flex gap-1.5">
        {FONT_SCALES.map((o) => (
          <button key={o.v} type="button" className={btn(Math.abs(Number(p.fs) - o.v) < 0.001)} onClick={() => setUiPrefs({ fs: o.v })}>
            <span style={{ fontSize: `${13 * o.v}px` }}>{o.label}</span>
          </button>
        ))}
      </div>
      <div className="ui-fsrow">
        <button type="button" aria-label="글자 작게" onClick={() => setUiPrefs({ fs: Math.max(0.7, Math.round(((Number(p.fs) || 1) - 0.05) * 100) / 100) })}>
          −
        </button>
        <input
          type="range"
          min={0.7}
          max={1.5}
          step={0.01}
          value={Number(p.fs) || 1}
          aria-label="글자 크기"
          onChange={(e) => setUiPrefs({ fs: Number(e.target.value) })}
        />
        <button type="button" aria-label="글자 크게" onClick={() => setUiPrefs({ fs: Math.min(1.5, Math.round(((Number(p.fs) || 1) + 0.05) * 100) / 100) })}>
          +
        </button>
        <label className="ui-fsnum">
          <input
            type="number"
            inputMode="numeric"
            min={70}
            max={150}
            value={Math.round((Number(p.fs) || 1) * 100)}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (n >= 70 && n <= 150) setUiPrefs({ fs: n / 100 });
            }}
          />
          %
        </label>
      </div>
      <div className="font-semibold mt-3 mb-2">글꼴</div>
      {FONT_CATS.map((cat) => (
      <div key={cat.k} className="mb-2">
      <div className="ui-fontcat">{cat.label}</div>
      <div className="grid grid-cols-3 gap-1.5">
        {FONTS.filter((o) => o.cat === cat.k).map((o) => (
          <button
            key={o.v}
            type="button"
            className={btn(p.font === o.v)}
            data-fp=""
            style={{ "--fp": o.family || "system-ui, -apple-system, sans-serif", fontFamily: o.family || undefined }}
            onClick={() => setUiPrefs({ font: o.v })}
          >
            {o.label}
          </button>
        ))}
      </div>
      </div>
      ))}
      <div className="mt-3 p-2.5 rounded-xl bg-gray-800 text-gray-300" style={{ lineHeight: 1.5 }}>
        <span style={{ fontSize: "calc(15px * var(--ui-fs, 1))", fontWeight: 800, color: "var(--dia-day)" }}>10D</span>{" "}
        <span style={{ fontSize: "calc(15px * var(--ui-fs, 1))", fontWeight: 800, color: "var(--dia-night)" }}>34D</span>{" "}
        <span style={{ fontSize: "calc(15px * var(--ui-fs, 1))", fontWeight: 800, color: "var(--dia-dae)" }}>대3</span>{" "}
        <span style={{ fontSize: "calc(14px * var(--ui-fs, 1))", fontWeight: 700 }}>출근 07:28 · 퇴근 17:31</span>
        <div style={{ fontSize: "calc(12px * var(--ui-fs, 1))" }}>미리보기 · 이 폰에만 저장돼요</div>
      </div>
      <div className="mt-2 text-[11px] text-gray-400">글꼴은 처음 한 번 인터넷으로 받아요 · 작게 보이는 손글씨체는 자동으로 조금 크게 보여줘요</div>
    </div>
  );
}
