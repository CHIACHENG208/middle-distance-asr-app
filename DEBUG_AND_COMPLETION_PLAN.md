# 明德田徑訓練課表管理系統 — 完整 Debug、功能補齊與未來展望計畫書（v3.1 → v4.0）

> 本文件為系統 v3.0（Phase 1–9）全面程式碼審計後之修復、功能補齊與田徑場視覺統一執行藍圖。
> 正式站網址：https://chiachengtrainingplan.netlify.app/
> 當前版本狀態：**v3.3 已全數完成並上線驗證**（P0 × 6、P1 × 8、P2 全站統一 Track Editorial 視覺、功能模組 A–E、技術訓練專區、賽季大週期／比賽日檢錄熱身／官方賽事與 PB 牆 Modules 5–7）。

---

## 第一部分：完整 Debug 修復計畫書（100% 已完成並納入回歸測試）

### 一、P0 阻斷型 Bug（Sprint D1 — ✅ 已完成）
- **BUG-P0-1** `[✅ 已完成]`：`TrackPrimitives.jsx` 的 `TrackMasthead` 同時支援 `eyebrow || kicker`、`subtitle` 渲染及 `actions || rightSlot`，並擴充 `mark = 'track' | 'jump' | 'sprint' | 'hurdle' | 'trophy'` 五種田徑技術線稿標章。
- **BUG-P0-2** `[✅ 已完成]`：`CoachWebSettingsPage.jsx` 改傳 `{ competitions: nextComps }`；`ConfigContext.jsx` 補上 `competitions`、`qualifying_standards`、`race_day_cues` 合併與雲端 `app_config` 雙寫。
- **BUG-P0-3** `[✅ 已完成]`：將 `redflags` 併入 `submitAthleteCheckin` 單次原子更新 `athletes` 與離線佇列，並同步寫入 Supabase `daily_redflag_logs`（未建表時安全降級）。
- **BUG-P0-4** `[✅ 已完成]`：`PmcLoadPanel.jsx` 改為呼叫 `TeamDataContext` 內同步操作 `training_logs` 之專用函式（新增走 `addTrainingLog`、CSV 走 `importAthleteCsvLogs`、刪除走 `softDeleteTrainingLogCloud` ＋ `addToTrash` ＋ `pushUndo`）。
- **BUG-P0-5** `[✅ 已完成]`：`DailyAttendanceCard.jsx` 傷病判斷改為 `ath.injuryStatus.some((i) => i.level === 'pain')` 搭配 `orchestratedReadiness.isHardOverride`（並獨立顯示緊繃人數）。
- **BUG-P0-6** `[✅ 已完成]`：`TracksidePaceSheetModal.jsx` 改讀 `rx.structureInfo?.display` 與 `rx.structureInfo?.restText || rx.recommendedRecovery || '--'`，並支援本週所有排入課表之頂部下拉切換。

### 二、P1 演算法銜接、資安與資料一致性缺陷（Sprint D2 — ✅ 已完成）
- **BUG-P1-1** `[✅ 已完成]`：五大紅旗硬覆寫接通儀表板（`computeFullAthleteAnalytics` 讓 `orchestratedReadiness.isHardOverride` 直接覆寫 `readinessEval.isAlert = true`、`verdictStatus = 'red'`、`suggestedReadiness = 'fatigued'`，卡片頂部置入磚紅硬覆寫警告與非醫療轉介警語）。
- **BUG-P1-2** `[✅ 已完成]`：統一 `calcHooperAndDivergence` 支援 `scaleMax = 5`（預設 5 分制：總分 >=14 高疲勞、<=9 低疲勞；傳入 `scaleMax = 7` 向下相容既有測試）。
- **BUG-P1-3** `[✅ 已完成]`：Garmin API Key 隔離完成：全站綁定判斷統一為 `Boolean(ath.hasGarminKey || ath.intervalsApiKey)`，`AthleteTodayPage` 自助綁定走 `saveAthleteGarminKeySecure`，雲端寫入成功後清空明文 `telemetry.intervalsApiKey`。
- **BUG-P1-4** `[✅ 已完成]`：未登入狀態（`/login`）`fetchAthletes` 僅拉取登入選單輕量欄位，不撈取全隊 `training_logs` 與完整 `telemetry`。
- **BUG-P1-5** `[✅ 已完成]`：`useUndoStack` 改用 `pastRef / futureRef` 避免 React 18 批次失效；`useWeeklySheets` Undo/Redo 同步呼叫雲端寫回。
- **BUG-P1-6** `[✅ 已完成]`：`recalc-pmc.mjs` 無心率自動降級採 `srpe_load / 4.0` 並回傳三軌 EWMA；`upsertTrainingLogsBatch` 補齊 `activity_type`、`max_hr`、`cadence_spm`、`power_w`、`rhr_bpm` 並加舊表容錯。
- **BUG-P1-7** `[✅ 已完成]`：`CoachWebSettingsPage` 監聽 `appConfig` 同步刷新表單初值；`ConfigContext` 使用 `toastTimerRef` 先 `clearTimeout`。
- **BUG-P1-8** `[✅ 已完成]`：`BatchTestingPage` 身高生長速率 GV 改依 `assessmentHistory` 真實間隔天數計算（首次量測顯示基線提示）。

### 三、P2 殘留硬編碼、100% 全站 Track Editorial 視覺統一與田徑元素深化（Sprint D3 + v3.3 — ✅ 已完成）
- **100% 清除新舊主題樣式衝突** `[✅ 已完成]`：全站 `src/` 徹底清零殘留之 v1/v2 SaaS 電光藍紫與大圓角（`bg-blue-*`、`bg-indigo-*`、`text-cyan-*`、`bg-violet-*`、`rounded-xl`、`rounded-2xl`、`rounded-3xl`、`Sparkles`、`backdrop-blur`、`bg-gradient-to-`），並由 `trackTheme.test.js` 自動化測試永久鎖定零違規。
- **新增專屬田徑場視覺識別元件** `[✅ 已完成]`：
  - `TrackEightLanesStrip`：標準 400m 磚紅跑道 8 道階梯起跑線橫幅。
  - `photo-finish-rule`：終點攝影（Photo-Finish）毫米計時刻度標尺線。
  - `AthleteBibBadge`：選手號碼布徽章 `[MD-01]`（含四角號碼布別針孔細節）。
  - `WindGaugeBadge`：世界田總（WA）風速計合法／超風速徽章（`+1.4 m/s` vs `+2.4w`）。
  - 五大田徑技術線稿 CAD 圖章：400m 跑道、跳遠沙坑助跑板、起跑器（Starting Blocks）、標準欄架（Hurdle）、終點計時鐘（Finish Timer）。
- **PWA 離線快取防舊版白屏** `[✅ 已完成]`：`src/main.jsx` 綁定 `vite:preloadError` 與 Service Worker `controllerchange` 自動無縫重載。

---

## 第二部分：核心功能補齊規格（Modules A–E + 技術訓練專區 + Modules 5–7 — ✅ 已完成）

- **模組 A（跳部 My Jump & 短跑專項）** `[✅ 已完成]`：Samozino F-V 爆發力平衡、DJ ODH、10/5 RJT、單腳 LSI、跳遠／三級跳／跳高轉換＋短跑 6 區間配速與場邊 `VL_rep` 停課計算器。
- **模組 B（三軌獨立 EWMA & 青少年 PHV 保護）** `[✅ 已完成]`：sRPE / 跳部 PVL / 短跑 SEL 三軌 EWMA 與 Circa-PHV `0.75×` 單日觸地上限自動調降。
- **模組 C（計畫 vs 實測合規率閉環）** `[✅ 已完成]`：`computeWeeklyCompliance` 串接全隊總覽、週分析頁與選手今日頁。
- **模組 D（教練工作室 v2）** `[✅ 已完成]`：`custom_labels` 文案字典即時覆寫＋`chart_presets` 圖表窗口與折線偏好儲存。
- **模組 E（後端函式與回歸測試防線）** `[✅ 已完成]`：`netlifyFunctions.test.js`、`bugfixRegression.test.js`、`appRenderSmoke.test.jsx`、`seasonEngine.test.js`。
- **技術訓練專區（`/coach/technical`）** `[✅ 已完成]`：欄架格數高度與 98%/96%/94% 步幅欄間距表、跳高 J 型助跑半徑／內傾角／步點換算、跳遠與三級跳遠 18 步（男／女）全程起跳板對照表，一鍵寫入選手手機端「個人技術步點卡」。
- **模組 5（年度大週期甘特圖與賽前 4 週減量導引）** `[✅ 已完成]`：`WeeklyPlannerPage` 頂部串接 `appConfig.competitions`，自動標示當前所處週期（鍛鍊期 GPP／強化期 SPP／比賽減量期 T-4..T-1／過渡期）、建議強度配比、**賽前 4 週減量導引條**（如 T-2 小量大強度 `60–65% 量 × 95–100% 強度`、T-1 `40–50% 量`），並附可展開點擊切換之 **16 週大週期橫向甘特時間軸**。
- **模組 6（「比賽日模式」檢錄倒推熱身時間軸）** `[✅ 已完成]`：`AthleteTodayPage` 內建「比賽日檢錄熱身倒推卡」，選手輸入出賽項目、起跑時間與檢錄提前分鐘數（15/20/30/40 分），自動精確倒推 `T-70m` 關節喚醒 → `T-50m` 慢跑馬克操 → `T-35m` 換釘鞋漸速／丈量步點 → `T-20m` 檢錄報到 → `T-5m` 起跑架專注 → `T-0` 鳴槍，支援點擊打勾與教練自訂 **3 條賽中執行提示**。
- **模組 7（官方賽事成績庫、達標門檻對照與隊內 PB 牆）** `[✅ 已完成]`：新增教練端側欄專頁 **「賽事與 PB 牆」**（`/coach/results`）、`competition_results` 資料表與雙寫快取服務，支援風速合法性檢定（`≤ +2.0 m/s` vs `> +2.0w`）、自動標記 `PB` / `SB` 並回寫選手最佳紀錄、自訂全中運／市中運達標標準，並於 `TeamOverviewPage` 與 `AthleteTodayPage` 即時顯示 **「距達標還差 X.XX 秒／XX cm」進度條** 與各項目 **隊內 PB 榮譽排行榜**。

---

## 第三部分：未來演進展望（v3.5 → v4.0）
1. **短期（v3.5）**：場邊多道次 Live 分段計時碼錶與即時停課語音／震動提醒、學年一鍵升遷（國一→國二→國三→畢業封存）與個人賽季成長報告 PDF 匯出、LINE Notify / Messaging API 21:30 自動未回報與紅旗摘要推播。
2. **中期（v4.0）**：Custom JWT + PostgreSQL RLS 資料庫層級嚴格權限隔離、瀏覽器內建 WebCodecs 240fps 影片逐格觸地／飛躍跑計時器、投擲（鉛球／鐵餅／標槍）與混合全能計分外掛。
3. **長期（v4.5+）**：歷史數據驅動下週課表自動草案與傷病風險歸因助理、多教練分組協作與國中→高中跨階段長期運動員發展（Multi-Tenant LTAD）無縫移交。
