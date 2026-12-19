/**
 * SetupWizard.jsx
 *
 * 앱 최초 진입 / 재설정 시 표시되는 초기설정 마법사
 *
 * 흐름:
 *   Step 1. 데이터 방식 선택  (내장 / ZIP / TSV)
 *   Step 2a. [ZIP]  ZIP 파일 등록
 *   Step 2b. [TSV]  행로표 ZIP 등록 (이미지용)  ← 선택사항
 *   Step 3. 소속 선택
 *   Step 4. 오늘 내 교번 선택
 *   Step 5. 완료
 */

import React, { useState, useRef } from "react";
import { BUNDLED_TABLES, currentBundled, upcomingBundled, bundledUrl, shortDate, setUsedKind } from "../tableManifest";
import {
  loadZipToCommonMap,
  saveCommonDataToDB,
  saveZipBlobToDB,
  ZIP_KEY_TO_DEPOT,
  displayCode,
  isNightCode,
  isOffCode,
  getCodeForDate,
  rebaseDepotToToday,
} from "../dataEngine";

// 소속 → ZIP key
const DEPOT_TO_KEY = {
  안심: "as",
  월배: "wb",
  경산: "ks",
  문양: "my",
};
const ALL_DEPOTS = ["안심", "월배", "경산", "문양"];

// ⭐ 내장 통합 교번 데이터 ZIP 경로 (public/data/gb_data.zip)
// Vite 가 public/ 폴더를 루트로 서빙하므로 "/data/gb_data.zip" 으로 접근됨
// 앱에 들어있는 교번 — tableManifest.js 에서 날짜로 골라 씀
//  다음 교번 시작 전: [지금 교번, 새 교번] 두 개 / 시작일 지나면: 지금 교번 하나
const CUR_TABLE = currentBundled();
const NEXT_TABLE = upcomingBundled();
// 최근(60일 안)에 시행된 새 교번 — 시행일이 지난 뒤 들어온 사람은 위에서 그걸 고르게 안내
const RECENT_TABLE = (() => {
  const t = CUR_TABLE;
  if (!t?.start) return null;
  const [y, m, d] = t.start.split("-").map(Number);
  return (Date.now() - new Date(y, m - 1, d).getTime()) / 86400000 <= 60 ? t : null;
})();
// 고를 수 있는 내장 교번 (기존 방식 그대로: 하나 골라서 시작)
const untilLabel = (start) => {
  const [y, m, d] = start.split("-").map(Number);
  const p = new Date(y, m - 1, d - 1);
  const last = new Date(p.getFullYear(), p.getMonth() + 1, 0).getDate() === p.getDate();
  return last ? `${p.getMonth() + 1}월까지` : `${p.getMonth() + 1}.${p.getDate()}까지`;
};
const BUNDLED_CHOICES = BUNDLED_TABLES.map((t, i) => {
  const nx = BUNDLED_TABLES[i + 1];
  return {
    key: t.key,
    title: t.start ? `🆕 ${shortDate(t.start)}부터` : nx?.start ? `📅 ${untilLabel(nx.start)}` : "📅 지금 교번",
    sub: t.start ? "새 교번" : "기존 교번",
  };
});


// 오늘 날짜 (로컬)
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

// 바이트 → KB/MB 변환
function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// 교번 코드 색상 클래스
function codeColorClass(depot, code) {
  if (isOffCode(code)) return "text-gray-400";
  if (isNightCode(depot, code)) return "text-sky-300";
  return "text-yellow-300";
}

export default function SetupWizard({
  onComplete,
  onCancel, // 설정에서 다시 열었을 때만 전달 → 닫기 버튼 표시
  existingTsvData,
  defaultDepot = "안심",
}) {
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState(null); // "tsv" | "zip"

  // ZIP 관련
  const [zipLoading, setZipLoading] = useState(false);
  const [zipError, setZipError] = useState("");
  const [commonMap, setCommonMap] = useState(null); // ZIP 파싱 결과
  const [zipFileName, setZipFileName] = useState("");

  // 내장 데이터 자동 로드 관련
  const [bundledLoading, setBundledLoading] = useState(false);
  const [bundledError, setBundledError] = useState("");
  // 내장 데이터 종류: 12월까지(old) / 2027.1.1부터(new) — 오늘 날짜로 기본값
  const [bundledKind, setBundledKind] = useState(CUR_TABLE.key); // 오늘 날짜로 기본값
  // "교번표가 바뀌는 시기인가요?" — 켜면 완료 뒤 교번표 추가(새 교번 예약)를 이어서 함
  const [alsoNext, setAlsoNext] = useState(false);
  const pickKind = (k) => {
    setBundledKind(k);
    // 새 교번을 직접 고르면 따로 추가할 필요 없음
    if (NEXT_TABLE && k === NEXT_TABLE.key) setAlsoNext(false);
  };
  // 어느 버튼으로 받는 중인지 (진행 표시 위치)
  const [loadingVia, setLoadingVia] = useState("main");
  const startBundled = (kind, withNext) => {
    setAlsoNext(withNext);
    setLoadingVia(withNext ? "next" : "main");
    handleLoadBundled(kind);
  };
  const topCardRef = useRef(null);
  const [pulseTop, setPulseTop] = useState(false);
  // 실제로 불러온 내장 데이터 종류 (ZIP 직접 올리면 null)
  const [loadedKind, setLoadedKind] = useState(null);
  const [bundledProgress, setBundledProgress] = useState({
    phase: "", // "downloading" | "parsing" | "saving" | "done"
    loaded: 0,
    total: 0,
  });

  // 행로표 전용 ZIP (TSV 모드)
  const [pathZipLoading, setPathZipLoading] = useState(false);
  const [pathZipDone, setPathZipDone] = useState(false);
  const [pathCommonMap, setPathCommonMap] = useState(null);
  const [pathZipFileName, setPathZipFileName] = useState("");

  // 소속 / 이름 / 교번
  const [depot, setDepot] = useState(defaultDepot);
  const [myName, setMyName] = useState("");
  const [myCode, setMyCode] = useState("");

  const zipInputRef = useRef(null);
  const pathZipInputRef = useRef(null);

  // ─────────────────────────────────────────
  //  내장 ZIP 자동 로드 (public/data/gb_data.zip)
  //  진행률 표시: 다운로드 → 파싱 → 저장
  // ─────────────────────────────────────────
  async function handleLoadBundled(kindArg) {
    const kind = typeof kindArg === "string" ? kindArg : bundledKind;
    setBundledLoading(true);
    setBundledError("");
    setZipError("");
    setBundledProgress({ phase: "downloading", loaded: 0, total: 0 });

    try {
      // ── 1) 스트리밍 다운로드 (진행률 추적) ──
      const res = await fetch(
        bundledUrl(BUNDLED_TABLES.find((t) => t.key === kind) || CUR_TABLE)
      );
      if (!res.ok)
        throw new Error(`파일을 불러올 수 없습니다 (${res.status})`);

      const contentLength = Number(res.headers.get("Content-Length")) || 0;

      let blob;
      if (res.body && contentLength > 0) {
        // ReadableStream 으로 chunk 단위 읽기 → 진행률 계산
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          setBundledProgress({
            phase: "downloading",
            loaded: received,
            total: contentLength,
          });
        }
        blob = new Blob(chunks, { type: "application/zip" });
      } else {
        // Content-Length 가 없으면 일반 .blob() — 무한 spinner
        blob = await res.blob();
        setBundledProgress({
          phase: "downloading",
          loaded: blob.size,
          total: blob.size,
        });
      }

      // ── 2) ZIP 파싱 ──
      setBundledProgress({ phase: "parsing", loaded: 0, total: 0 });
      const fileName = "gb_data.zip";
      const file = new File([blob], fileName, { type: "application/zip" });

      // loadZipToCommonMap 이 progress 콜백을 받는다면 활용
      const map = await loadZipToCommonMap(file, (p) => {
        setBundledProgress({
          phase: "parsing",
          loaded: p?.loaded || 0,
          total: p?.total || 0,
        });
      });

      if (!Object.keys(map).length)
        throw new Error("ZIP 안에 유효한 데이터가 없습니다.");

      // ── 3) 저장 ──
      setBundledProgress({ phase: "saving", loaded: 0, total: 0 });
      await saveZipBlobToDB(file, fileName);
      await saveCommonDataToDB(map);

      setBundledProgress({ phase: "done", loaded: 100, total: 100 });

      // ZIP 모드로 전환하고 Step 3 (소속 선택) 으로 이동
      setMode("zip");
      setCommonMap(map);
      setZipFileName(fileName);
      setLoadedKind(kind);
      setStep(3);
    } catch (err) {
      setBundledError(err.message || "내장 데이터를 불러올 수 없습니다.");
      setBundledProgress({ phase: "", loaded: 0, total: 0 });
    } finally {
      setBundledLoading(false);
    }
  }

  // ─────────────────────────────────────────
  //  Step 2a: ZIP 파일 등록
  // ─────────────────────────────────────────
  async function handleZipUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setZipLoading(true);
    setZipError("");
    try {
      const map = await loadZipToCommonMap(file);
      if (!Object.keys(map).length)
        throw new Error("ZIP 안에 유효한 데이터가 없습니다.");
      await saveZipBlobToDB(file, file.name);
      await saveCommonDataToDB(map);
      setCommonMap(map);
      setZipFileName(file.name);
      setLoadedKind(null);
      setStep(3);
    } catch (err) {
      setZipError(err.message || "ZIP 파일을 읽는 중 오류가 발생했습니다.");
    } finally {
      setZipLoading(false);
      e.target.value = "";
    }
  }

  // ─────────────────────────────────────────
  //  Step 2b: 행로표 ZIP 등록 (TSV 모드)
  // ─────────────────────────────────────────
  async function handlePathZipUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPathZipLoading(true);
    setZipError("");
    try {
      const map = await loadZipToCommonMap(file);
      await saveZipBlobToDB(file, file.name);
      // paths 만 추출해서 저장
      await saveCommonDataToDB({ ...existingTsvData, _pathsOnly: map });
      setPathCommonMap(map);
      setPathZipFileName(file.name);
      setPathZipDone(true);
    } catch (err) {
      setZipError(err.message || "ZIP 파일 오류");
    } finally {
      setPathZipLoading(false);
      e.target.value = "";
    }
  }

  // ─────────────────────────────────────────
  //  Step 3 → 4: 소속 선택 후 이름/교번 선택
  // ─────────────────────────────────────────
  const activeCommonMap =
    mode === "zip" ? commonMap : pathCommonMap || existingTsvData;
  const depotKey = DEPOT_TO_KEY[depot] || depot;
  const depotData = activeCommonMap?.[depotKey];

  const nameList = depotData?.names?.filter(Boolean) || [];
  const gyobunList = depotData?.gyobun || [];

  // 기준 날짜: 기존 교번 → 오늘 / 새 교번(아직 시작 전) → 새 교번 시작일
  //  새 교번은 시작일부터 쓰는 거라, 그날 몇 다이아인지로 맞춰야 정확함
  const refDate =
    mode === "zip" && NEXT_TABLE && loadedKind === NEXT_TABLE.key
      ? NEXT_TABLE.start
      : todayStr();
  const refIsToday = refDate === todayStr();
  const refLabel = (() => {
    const [y, m, d] = refDate.split("-").map(Number);
    const w = ["일", "월", "화", "수", "목", "금", "토"][new Date(y, m - 1, d).getDay()];
    return `${refIsToday ? "" : `${y}년 `}${m}월 ${d}일 (${w})`;
  })();

  const [autoCode, setAutoCode] = useState("");
  function handleNameSelect(name) {
    setMyName(name);
    if (mode === "zip" && depotData && nameList.includes(name)) {
      const code = getCodeForDate(depotData, name, refDate);
      setMyCode(code || "");
      setAutoCode(code || "");
    } else {
      setMyCode("");
      setAutoCode("");
    }
  }

  // ─────────────────────────────────────────
  //  완료
  // ─────────────────────────────────────────
  function handleComplete() {
    if (!myCode) return;
    const today = refDate; // 기존 교번은 오늘, 새 교번은 시작일 기준

    const key = DEPOT_TO_KEY[depot] || depot;
    let effectiveCommonMap = commonMap;

    if (mode === "zip" && commonMap) {
      const rebuilt = {};
      for (const [k, dv] of Object.entries(commonMap)) {
        if (!dv || typeof dv !== "object") {
          rebuilt[k] = dv;
          continue;
        }
        rebuilt[k] = rebaseDepotToToday(dv, today);
      }

      const myData = rebuilt[key];
      // 목록에 있는 이름인데 "오늘 교번" 을 계산값과 다르게 고른 경우
      //  → 내가 고른 교번이 맞다고 보고 그 자리의 사람과 자리 교환.
      //  (예전엔 이 선택을 무시해서, 기준 데이터가 오래돼 어긋난 경우
      //   직접 고쳐도 반영이 안 됐음)
      if (
        myName &&
        myData?.names?.length &&
        myData?.gyobun?.length &&
        myData.names.includes(myName)
      ) {
        const nameIdx = myData.names.indexOf(myName);
        const codeIdx = myData.gyobun.findIndex(
          (c) => c.trim().toLowerCase() === myCode.trim().toLowerCase()
        );
        if (codeIdx >= 0 && codeIdx !== nameIdx) {
          const newNames = [...myData.names];
          const newPhones = [...(myData.phones || [])];
          while (newPhones.length < newNames.length) newPhones.push("");
          [newNames[nameIdx], newNames[codeIdx]] = [newNames[codeIdx], newNames[nameIdx]];
          [newPhones[nameIdx], newPhones[codeIdx]] = [newPhones[codeIdx], newPhones[nameIdx]];
          const bci = myData.gyobun.findIndex(
            (c) =>
              String(c || "").trim().toLowerCase() ===
              String(myData.baseCode || "").trim().toLowerCase()
          );
          rebuilt[key] = {
            ...myData,
            names: newNames,
            phones: newPhones,
            baseName: bci >= 0 ? newNames[bci] : myData.baseName,
          };
        }
      } else if (
        myName &&
        myData?.names?.length &&
        myData?.gyobun?.length &&
        !myData.names.includes(myName)
      ) {
        const codeIdx = myData.gyobun.findIndex(
          (c) => c.trim().toLowerCase() === myCode.trim().toLowerCase()
        );
        if (codeIdx >= 0) {
          const newNames = [...myData.names];
          const newPhones = [...(myData.phones || [])];
          while (newPhones.length < newNames.length) newPhones.push("");
          newNames[codeIdx] = myName;
          newPhones[codeIdx] = "";

          const norm = (s) => String(s || "").replace(/\s+/g, "");
          const baseCodeIdx = myData.baseCode
            ? myData.gyobun.findIndex(
                (c) =>
                  String(c || "")
                    .trim()
                    .toLowerCase() ===
                  String(myData.baseCode || "")
                    .trim()
                    .toLowerCase()
              )
            : -1;
          const newBaseName =
            baseCodeIdx >= 0 && baseCodeIdx < newNames.length
              ? newNames[baseCodeIdx]
              : myData.baseName;

          rebuilt[key] = {
            ...myData,
            names: newNames,
            phones: newPhones,
            baseName: newBaseName,
          };
          void norm;
        }
      }

      effectiveCommonMap = rebuilt;

      const chk = rebuilt[key];
      if (chk?.gyobun && chk?.names) {
        console.log(
          "[Wizard] 샘플 (gyobun=namesToday):",
          chk.gyobun.slice(0, 12).map((c, i) => `${c}=${chk.names[i]}`)
        );
      }
    }

    const finalCommonMap =
      mode === "zip"
        ? effectiveCommonMap
        : { ...(existingTsvData || {}), _pathsOnly: pathCommonMap };

    if (mode === "zip") setUsedKind(loadedKind || "");
    // 새 교번 같이 받기 → 앱이 시작하면 교번표 추가와 같은 방식으로 자동 예약
    try {
      if (mode === "zip" && alsoNext) localStorage.setItem("gbAutoNext", "1");
      else localStorage.removeItem("gbAutoNext");
    } catch {}
    onComplete({
      mode,
      depot,
      myName,
      myCode,
      anchorDate: today,
      commonMap: finalCommonMap,
    });
  }

  const progressText = () =>
    bundledProgress.phase === "downloading"
      ? bundledProgress.total > 0
        ? `다운로드 ${Math.min(100, Math.round((bundledProgress.loaded / bundledProgress.total) * 100))}%`
        : "다운로드 중..."
      : bundledProgress.phase === "parsing"
      ? "파싱 중..."
      : bundledProgress.phase === "saving"
      ? "저장 중..."
      : bundledProgress.phase === "done"
      ? "완료!"
      : "불러오는 중...";

  // 진행률 퍼센트
  const bundledPct =
    bundledProgress.total > 0
      ? Math.min(
          100,
          Math.round((bundledProgress.loaded / bundledProgress.total) * 100)
        )
      : 0;

  // ─────────────────────────────────────────
  //  렌더
  // ─────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex items-start justify-center pt-10 px-4">
      <div className="w-full max-w-md bg-gray-800 rounded-2xl shadow-xl p-5">
        {onCancel && (
          <div className="flex justify-end -mt-1 mb-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1 rounded-lg bg-gray-700 text-gray-300 text-xs"
            >
              닫기 (변경 안 함)
            </button>
          </div>
        )}
        {/* 진행 표시 */}
        <div className="flex items-center gap-1 mb-5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                step >= n ? "bg-indigo-500" : "bg-gray-700"
              }`}
            />
          ))}
        </div>

        {/* ── Step 1: 방식 선택 ── */}
        {step === 1 && (
          <div>
            <h2 className="text-lg font-bold mb-1">교번 데이터 등록</h2>
            <p className="text-xs text-gray-400 mb-4">
              어떤 방식으로 교번 데이터를 사용할지 선택하세요.
            </p>

            {/* ⭐ 내장 데이터 원클릭 등록 — 최상단 항상 표시 */}
            <div
              ref={topCardRef}
              className={`mb-3 p-4 rounded-xl bg-emerald-600/20 border-2 shadow-lg shadow-emerald-900/30 transition ${
                pulseTop ? "border-amber-300 ring-4 ring-amber-300/40" : "border-emerald-400/60"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">⚡</span>
                <span className="text-sm font-bold text-emerald-100">
                  처음 사용하시나요?
                </span>
              </div>
              <p className="text-xs text-gray-300 mb-3 leading-relaxed">
                별도 파일 없이 앱에 내장된 통합 교번 데이터를
                <br />한 번에 등록할 수 있습니다.
              </p>

              {/* 받을 데이터 고르기 (기존 방식): 하나 골라서 시작 */}
              {BUNDLED_CHOICES.length > 1 && (
                <div className="grid grid-cols-2 gap-2 mb-2">
                  {BUNDLED_CHOICES.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      disabled={bundledLoading}
                      onClick={() => pickKind(c.key)}
                      className={`p-2.5 rounded-lg border-2 text-center transition ${
                        bundledKind === c.key
                          ? "bg-emerald-600/20 border-emerald-400 text-white"
                          : "bg-gray-800/60 border-gray-600 text-gray-300"
                      }`}
                    >
                      <div className="text-sm font-bold">{c.title}</div>
                      <div className="text-xs opacity-80">{c.sub}</div>
                    </button>
                  ))}
                </div>
              )}



              {bundledError && (
                <div className="mb-3 p-2.5 rounded-lg bg-red-900/50 text-red-300 text-xs">
                  ⚠️ {bundledError}
                </div>
              )}

              <button
                type="button"
                onClick={() => startBundled(bundledKind, false)}
                disabled={bundledLoading}
                className={`relative overflow-hidden inline-flex items-center justify-center gap-2 w-full px-4 py-3 rounded-lg text-white text-sm font-bold transition shadow-md
                  ${
                    bundledLoading
                      ? "bg-emerald-700 cursor-wait"
                      : "bg-emerald-500 hover:bg-emerald-400"
                  }`}
              >
                {/* 진행률 바 (확정값) */}
                {bundledLoading && loadingVia === "main" && bundledProgress.total > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-emerald-500/60 transition-all duration-200"
                    style={{ width: `${bundledPct}%` }}
                  />
                )}

                {/* 진행률 바 (불확정 — Content-Length 없을 때) */}
                {bundledLoading && loadingVia === "main" &&
                  bundledProgress.total === 0 &&
                  bundledProgress.phase && (
                    <div className="absolute inset-y-0 left-0 right-0 overflow-hidden">
                      <div className="h-full w-1/3 bg-emerald-500/50 animate-pulse" />
                    </div>
                  )}

                {/* 텍스트 (앞으로 보이도록 z-10) */}
                <div className="relative z-10 flex items-center justify-center gap-2">
                  {bundledLoading && loadingVia === "main" ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/70 border-t-transparent rounded-full animate-spin" />
                      <span>
                        {bundledProgress.phase === "downloading" &&
                          (bundledProgress.total > 0
                            ? `다운로드 ${bundledPct}% (${formatBytes(
                                bundledProgress.loaded
                              )} / ${formatBytes(bundledProgress.total)})`
                            : "다운로드 중...")}
                        {bundledProgress.phase === "parsing" &&
                          (bundledProgress.total > 0
                            ? `파싱 중 ${bundledProgress.loaded}/${bundledProgress.total}`
                            : "파싱 중...")}
                        {bundledProgress.phase === "saving" && "저장 중..."}
                        {bundledProgress.phase === "done" && "완료!"}
                        {!bundledProgress.phase && "불러오는 중..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>⚡</span>
                      <span>내장 데이터로 바로 시작</span>
                    </>
                  )}
                </div>
              </button>
              <p className="mt-2 text-[11px] text-gray-400 text-center">
                * 안심 / 월배 / 경산 / 문양 4개 소속 통합본 · 안심은 1/1부터 교번
                순서가 바뀌어요
              </p>
            </div>

            {/* 교번표가 곧 바뀌는 시기 (새 교번표 시행 전) — 따로 된 버튼 */}
            {NEXT_TABLE ? (
              <button
                type="button"
                disabled={bundledLoading}
                onClick={() => startBundled(CUR_TABLE.key, true)}
                className="w-full mb-5 p-4 rounded-xl bg-sky-600/15 border-2 border-sky-400/60 text-left transition hover:bg-sky-600/25"
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg">🔄</span>
                  <span className="text-sm font-bold text-sky-100 flex-1">곧 교번표가 바뀌나요?</span>
                  <span className="text-sky-300 text-lg">›</span>
                </div>
                <p className="text-xs text-gray-300 mt-1.5 leading-relaxed">
                  새 교번표 시행 전이라면 — 기존 교번표로 쓰다가 시행일에 새 교번표로 자동으로 바뀌게 해 둬요.
                </p>
                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-bold">
                  <span className="px-2 py-1 rounded-md bg-gray-700 text-gray-200">기존 교번표</span>
                  <span className="text-gray-400">→</span>
                  <span className="px-2 py-1 rounded-md bg-sky-500/25 text-sky-200">{shortDate(NEXT_TABLE.start)} 첫차</span>
                  <span className="text-gray-400">→</span>
                  <span className="px-2 py-1 rounded-md bg-sky-500 text-white">새 교번표</span>
                </div>
                {bundledLoading && loadingVia === "next" && (
                  <div className="mt-2.5 flex items-center gap-2 text-xs text-sky-200">
                    <div className="w-3.5 h-3.5 border-2 border-sky-200/70 border-t-transparent rounded-full animate-spin" />
                    {progressText()}
                  </div>
                )}
              </button>
            ) : RECENT_TABLE ? (
              <button
                type="button"
                onClick={() => {
                  setBundledKind(RECENT_TABLE.key);
                  topCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                  setPulseTop(true);
                  setTimeout(() => setPulseTop(false), 1600);
                }}
                className="w-full mb-5 p-4 rounded-xl bg-gray-800/60 border border-gray-600 text-left"
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg">🔄</span>
                  <span className="text-sm font-bold text-gray-100 flex-1">교번표가 바뀌었나요?</span>
                  <span className="text-gray-400 text-lg">↑</span>
                </div>
                <p className="text-xs text-gray-300 mt-1.5 leading-relaxed">
                  새 교번표는 {shortDate(RECENT_TABLE.start)}부터 이미 시행 중이에요. 위에서 <b>🆕 {shortDate(RECENT_TABLE.start)}부터</b>를 골라 시작하면 돼요.
                </p>
              </button>
            ) : null}

            {/* 구분선 */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex-1 h-px bg-gray-700" />
              <span className="text-[11px] text-gray-500">
                또는 직접 등록 ↓
              </span>
              <div className="flex-1 h-px bg-gray-700" />
            </div>

            <button
              className="w-full mb-3 p-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-left transition"
              onClick={() => {
                setMode("zip");
                setStep(2);
              }}
            >
              <div className="font-semibold text-base mb-1">
                📦 ZIP 파일 방식{" "}
                <span className="text-xs bg-indigo-400/30 px-1.5 py-0.5 rounded ml-1">
                  추천
                </span>
              </div>
              <div className="text-xs text-indigo-200">
                파일 한 번만 등록하면 끝.
                <br />
                교번·출퇴근시간·행로표 이미지 모두 자동 포함.
              </div>
            </button>

            <button
              className="w-full p-4 rounded-xl bg-gray-700 hover:bg-gray-600 text-left transition"
              onClick={() => {
                setMode("tsv");
                setStep(2);
              }}
            >
              <div className="font-semibold text-base mb-1">
                📄 TSV 방식 (기존)
              </div>
              <div className="text-xs text-gray-400">
                기존처럼 표 붙여넣기로 사용.
                <br />
                행로표 이미지는 ZIP으로 별도 등록 가능.
              </div>
            </button>
          </div>
        )}

        {/* ── Step 2a: ZIP 업로드 ── */}
        {step === 2 && mode === "zip" && (
          <div>
            <h2 className="text-lg font-bold mb-1">ZIP 파일 등록</h2>
            <p className="text-xs text-gray-400 mb-5">
              교번 데이터가 담긴 ZIP 파일을 선택하세요.
              <br />한 번만 등록하면 이후 자동으로 불러옵니다.
            </p>

            {zipError && (
              <div className="mb-3 p-3 rounded-xl bg-red-900/50 text-red-300 text-xs">
                {zipError}
              </div>
            )}

            {zipFileName && (
              <div className="mb-3 p-3 rounded-xl bg-green-900/40 text-green-300 text-xs">
                ✅ {zipFileName} 등록 완료
              </div>
            )}

            <label className="block w-full">
              <div
                className={`w-full p-4 rounded-xl border-2 border-dashed text-center cursor-pointer transition
                ${
                  zipLoading
                    ? "border-gray-600 text-gray-500"
                    : "border-indigo-500 hover:border-indigo-400 text-indigo-300"
                }`}
              >
                {zipLoading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                    파일 읽는 중...
                  </div>
                ) : (
                  <>
                    <div className="text-2xl mb-1">📦</div>
                    <div className="font-medium">ZIP 파일 선택</div>
                    <div className="text-xs text-gray-500 mt-1">.zip 파일</div>
                  </>
                )}
              </div>
              <input
                ref={zipInputRef}
                type="file"
                accept=".zip"
                className="hidden"
                onChange={handleZipUpload}
                disabled={zipLoading}
              />
            </label>

            <button
              className="mt-4 w-full py-2 rounded-xl bg-gray-700 text-gray-400 text-sm"
              onClick={() => setStep(1)}
            >
              ← 뒤로
            </button>
          </div>
        )}

        {/* ── Step 2b: TSV 모드 행로표 ZIP ── */}
        {step === 2 && mode === "tsv" && (
          <div>
            <h2 className="text-lg font-bold mb-1">행로표 이미지 등록</h2>
            <p className="text-xs text-gray-400 mb-5">
              행로표 이미지가 담긴 ZIP 파일을 등록하세요.
              <br />
              <span className="text-gray-500">
                건너뛰면 행로표 이미지가 표시되지 않습니다.
              </span>
            </p>

            {zipError && (
              <div className="mb-3 p-3 rounded-xl bg-red-900/50 text-red-300 text-xs">
                {zipError}
              </div>
            )}

            {pathZipDone && (
              <div className="mb-3 p-3 rounded-xl bg-green-900/40 text-green-300 text-xs">
                ✅ {pathZipFileName} 등록 완료
              </div>
            )}

            <label className="block w-full mb-3">
              <div
                className={`w-full p-4 rounded-xl border-2 border-dashed text-center cursor-pointer transition
                ${
                  pathZipLoading
                    ? "border-gray-600 text-gray-500"
                    : "border-cyan-500 hover:border-cyan-400 text-cyan-300"
                }`}
              >
                {pathZipLoading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                    파일 읽는 중...
                  </div>
                ) : (
                  <>
                    <div className="text-2xl mb-1">🗺️</div>
                    <div className="font-medium">행로표 ZIP 선택</div>
                    <div className="text-xs text-gray-500 mt-1">.zip 파일</div>
                  </>
                )}
              </div>
              <input
                ref={pathZipInputRef}
                type="file"
                accept=".zip"
                className="hidden"
                onChange={handlePathZipUpload}
                disabled={pathZipLoading}
              />
            </label>

            <button
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm transition"
              onClick={() => setStep(3)}
            >
              {pathZipDone ? "다음 →" : "건너뛰고 다음 →"}
            </button>

            <button
              className="mt-3 w-full py-2 rounded-xl bg-gray-700 text-gray-400 text-sm"
              onClick={() => setStep(1)}
            >
              ← 뒤로
            </button>
          </div>
        )}

        {/* ── Step 3: 소속 선택 ── */}
        {step === 3 && (
          <div>
            <h2 className="text-lg font-bold mb-1">내 소속 선택</h2>
            <p className="text-xs text-gray-400 mb-5">
              소속 차고지를 선택하세요.
            </p>

            <div className="grid grid-cols-2 gap-3">
              {ALL_DEPOTS.map((d) => {
                const key = DEPOT_TO_KEY[d];
                const available = !!(mode === "zip" ? commonMap?.[key] : true);
                return (
                  <button
                    key={d}
                    disabled={!available}
                    onClick={() => {
                      setDepot(d);
                      setMyName("");
                      setMyCode("");
                      setStep(4);
                    }}
                    className={`p-4 rounded-xl text-center font-semibold text-base transition
                      ${depot === d ? "ring-2 ring-indigo-400" : ""}
                      ${
                        available
                          ? "bg-gray-700 hover:bg-gray-600"
                          : "bg-gray-800 text-gray-600 cursor-not-allowed"
                      }`}
                  >
                    {d}
                    {!available && (
                      <div className="text-[10px] text-gray-600 mt-0.5">
                        데이터 없음
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              className="mt-5 w-full py-2 rounded-xl bg-gray-700 text-gray-400 text-sm"
              onClick={() => setStep(mode === "zip" ? 2 : 2)}
            >
              ← 뒤로
            </button>
          </div>
        )}

        {/* ── Step 4: 오늘 교번 선택 ── */}
        {step === 4 && (
          <div>
            <h2 className="text-lg font-bold mb-0.5">
              {refIsToday ? "오늘 내 교번" : "새 교번 첫날 내 교번"}
            </h2>
            <p className="text-xs text-gray-400 mb-4">
              {refIsToday
                ? `${todayStr()} 오늘 날짜 기준으로 내 교번을 선택하세요.`
                : `새 교번이 시작하는 ${refLabel} 기준으로 그날 내 교번을 선택하세요.`}
            </p>
            {!refIsToday && (
              <div className="mb-4 p-2.5 rounded-lg bg-sky-900/30 border border-sky-500/40 text-[11px] text-sky-200 leading-relaxed">
                📅 오늘 교번이 아니라 <b>{refLabel}</b> 새 교번표에 적힌 다이아예요. 이름을 고르면 계산된 다이아가 먼저 골라져요.
              </div>
            )}

            {/* ZIP 모드: 이름 먼저 선택 → 교번 자동 제안 */}
            {mode === "zip" && nameList.length > 0 && (
              <div className="mb-4">
                <label className="text-xs text-gray-400 mb-1 block">
                  내 이름
                  <span className="ml-2 text-[10px] text-gray-500">
                    (목록에서 선택하거나 직접 입력)
                  </span>
                </label>
                <input
                  list="wizard-namelist"
                  className="w-full bg-gray-700 rounded-xl px-3 py-2 text-sm"
                  placeholder="이름 입력..."
                  value={myName}
                  onChange={(e) => handleNameSelect(e.target.value)}
                />
                <datalist id="wizard-namelist">
                  {nameList.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
                {myName && !nameList.includes(myName) && (
                  <div className="mt-1.5 p-2 rounded-lg bg-emerald-900/30 border border-emerald-500/40 text-[11px] text-emerald-200">
                    💡 "<b>{myName}</b>"는 새 이름입니다. 목록에 있는 사람 중
                    누구의 자리를 대체할지 "오늘 교번"을 선택하면 자동
                    반영됩니다.
                  </div>
                )}
              </div>
            )}

            {/* 교번 그리드 선택 */}
            <label className="text-xs text-gray-400 mb-2 block">
              {refIsToday ? "오늘 교번 선택" : `${refLabel} 교번 선택`}
              {myCode && (
                <span className="ml-2 text-indigo-300 font-semibold">
                  현재: {displayCode(myCode)}
                </span>
              )}
            </label>

            <div
              className="grid gap-1.5 mb-4"
              style={{
                gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))",
              }}
            >
              {gyobunList.map((code, idx) => {
                const isSelected = myCode === code;
                const colorCls = codeColorClass(depot, code);
                return (
                  <button
                    key={`${code}-${idx}`}
                    onClick={() => setMyCode(code)}
                    className={`relative py-2 px-1 rounded-lg text-xs font-bold text-center transition-all duration-150
        ${
          isSelected
            ? "ring-2 ring-indigo-300 bg-indigo-600 scale-110 shadow-lg shadow-indigo-500/50 z-10 !text-white"
            : `bg-gray-700 hover:bg-gray-600 ${colorCls}`
        }`}
                  >
                    {displayCode(code)}
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-white rounded-full flex items-center justify-center text-indigo-600 text-[9px] font-black shadow">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-gray-500 mb-4">
              {refIsToday
                ? "💡 헷갈리면 오늘 근무표에서 교번 번호를 확인하세요."
                : `💡 헷갈리면 새 교번표에서 ${refLabel.replace(/^\d+년 /, "").replace(/ \(.\)$/, "")} 칸을 확인하세요.`}
              {mode === "zip" &&
                myName &&
                nameList.includes(myName) &&
                myCode &&
                autoCode &&
                myCode !== autoCode && (
                  <div className="mt-1 text-amber-300">
                    계산된 교번은 {displayCode(autoCode)} 입니다. 완료하면{" "}
                    {displayCode(myCode)} 자리 사람과 자리를 바꿉니다.
                  </div>
                )}
            </div>

            <button
              disabled={!myCode || (mode === "zip" && !myName)}
              onClick={handleComplete}
              className={`w-full py-3 rounded-xl font-semibold text-sm transition
                ${
                  myCode
                    ? "bg-indigo-600 hover:bg-indigo-500 text-white"
                    : "bg-gray-700 text-gray-500 cursor-not-allowed"
                }`}
            >
              완료 →
            </button>

            <button
              className="mt-3 w-full py-2 rounded-xl bg-gray-700 text-gray-400 text-sm"
              onClick={() => setStep(3)}
            >
              ← 뒤로
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
