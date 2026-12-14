# 明德田徑訓練課表管理系統 v3.0 — 架構瘦身與升級開發規格書

> **文件用途**：本規格書為專案唯一真實來源（Single Source of Truth），供 AI 開發代理與工程團隊依序執行重構與新功能開發。
> **技術棧**：React 18 + Vite + Tailwind CSS + React Router + Supabase (PostgreSQL / RPC / RLS) + Netlify Functions + Vitest。
> **正式網址**：`https://chiachengtrainingplan.netlify.app/`

---

## 0. 最高執行守則（AI Agent Rules）

1. **嚴格分階段執行（One Sprint at a Time）**：禁止一次修改全部模組。每次對話僅執行指定的單一 Sprint，完成並通過 `npm test` 與 `npm run build` 後再進入下一階段。
2. **檔案體積紅線（瘦身原則）**：任何新建立或重構後的 `.js` / `.jsx` 檔案，原則上**不得超過 350 行**。若單一元件超過 350 行，必須拆分為子元件或獨立 Hook。
3. **零破壞與向下相容**：
   - 不可破壞既有 Vitest 測試檔（`physiology.test.js`, `metricsEngine.test.js`, `weeklyPlan.test.js`, `pwa.test.js`, `v2Upgrade.test.js`, `weeklySheets.test.js`）。
   - 所有資料庫變更必須採 `IF NOT EXISTS` / `ON CONFLICT` 冪等寫法，確保現有明德國中選手與真實紀錄零遺失。
4. **資安紅線**：
   - 嚴禁將選手 PIN 碼直接存於前端可 `SELECT` 的 `athletes` 表，必須透過受 RLS 保護的 `athlete_pins` 表與 Supabase RPC 驗證。
   - 嚴禁在程式碼內寫死任何 `SUPABASE_SERVICE_ROLE_KEY` 或個人 API Key。

---

## 已落地項目（v3.0-alpha：多對象複選週課表架構）

- [x] **`supabase/migration_v3.sql`**：建立 `weekly_plan_sheets`（週課表本體）與 `weekly_plan_assignments`（`PRIMARY KEY (athlete_id, week_start)` 強制每人每週唯一生效課表）＋ RLS / `GRANT` 政策；同步雙寫鏡像至 `app_config.weekly_plan_state` 確保未執行 SQL 前亦可跨裝置運作。
- [x] **`/coach/weekly` 四步操作動線與大檔瘦身**（原 1,294 行拆分至 `src/components/weekly/*`，單檔全數 <= 350 行）：
  1. **步驟 1 選週次與對象**：頂部常駐週次切換（上週／本週／下週）、本週狀態總覽條（已建立份數／已排人數／未排人數）、依組別一鍵全選、任意複選／單人專屬、每人即時狀態徽章（未排課 vs 已排課表名）。
  2. **步驟 2 編排 7 天課表**：支援從空白排、套用週期與跳部重訓範本（`GPP / SPP / Comp / 跳部範本`）、一鍵複製該批選手上週課表微調。
  3. **步驟 3 即時對照所選選手群**：只預覽本次勾選對象，支援個人分頁與並排比較表，同時換算中長跑 200m/400m 秒數與跳部／重訓 `%1RM` 目標公斤數。
  4. **步驟 4 發布防呆與週中單人拆出**：覆蓋衝突提醒彈窗、同份課表修改同步全員，以及點擊「拆出微調」獨立複製個人課表而不影響同組其他選手。
- [x] **下游連動**：
  - 選手端 `/athlete/today` 與 `/athlete/plan` 依個人 `athlete_id + week_start` 精準載入本週課表，未排課時顯示「本週課表尚未發布，請依教練現場指示訓練」。
  - `AnalyticsPage.jsx` 改以該選手歷週實際被指派之課表建構時間軸，並補齊傳入 `{ thresholds: appConfig.thresholds }`。
  - `CompactWorkoutTable.jsx` 快速排入週課表彈窗支援選擇既有課表或直接勾選對象建立新表。
- [x] **自動化測試**：新增 `src/engine/__tests__/weeklySheets.test.js`，全站 6 支測試檔 42 項測試全數通過。

---

## 後續分階段執行計畫（Remaining Sprints）

### Sprint 1（已完成）：架構瘦身、Bug 修補與外掛地基
- [x] **修補全部 3 個 Bug**：
  1. `netlify/functions/sync-garmin.mjs`：`dbRows` 補齊寫入 `activity_type`, `max_hr`, `cadence_spm`, `power_w`, `rhr_bpm`（並內建欄位降級相容防止未跑 SQL 前同步中斷）。
  2. `AnalyticsPage.jsx` 與 `MetricsGlossary.jsx`：呼叫 `computeFullAthleteAnalytics` 時確實傳入 `{ thresholds: appConfig.thresholds }`。
  3. `AthleteModal.jsx`：僅在 `groupId === 'distance'` 時驗證 `target800Sec` / `target1500Sec` 必填，並依 `disciplines/` 動態渲染專項基準與 1RM 欄位。
- [x] **拆分全部 4 支巨型檔案（含 AthleteModal）**：`AppContext.jsx`、`MetricsDashboard.jsx`、`WeeklyPlannerPage.jsx`、`AnalyticsPage.jsx` 與 `AthleteModal.jsx` 全面模組化拆分，所有新／重構檔均 `<= 350` 行。
- [x] **建立 `src/engine/disciplines/`**：抽離 `distance.js`、`jumps.js`、`sprint.js` 與 `index.js` 外掛註冊表，`paceCalculator.js` 改由外掛委派計算並保留 100% 向下相容。

### Sprint 2（已完成）：有無手錶平權引擎 ＋ 選手 4 碼 PIN 機制
- [x] 產出冪等升級腳本 `supabase/migration_v3.0.sql`（`training_logs` 補欄、`athletes.has_pin`、RLS 嚴格封鎖 `athlete_pins` 表與 3 支 `SECURITY DEFINER` RPC、`custom_labels` / `chart_presets`）。
- [x] 實作 `src/engine/loadEngine.js`（HR-TRIMP + sRPE-PMC 雙軌負荷 ＋ Hooper Index 準備度補全）並整合進 `metricsEngine.js` 與 Vitest 單元測試（`loadAndPin.test.js`）。
- [x] 升級 `AthleteQuickCheckinPage.jsx`（晨間 4 題 Hooper 微問卷＋免填心率）、`AthleteTodayPage.jsx`（拆分至 `src/components/athlete/*`＋無手錶自適應介面）、`TeamOverviewPage.jsx`（ACWR 旁 `⌚ 心率` / `📝 主觀` 來源徽章）與 `MetricsDashboard` 雙軌切換。
- [x] 實作 `AthletePinModal.jsx`、`athletePinService.js`、`LoginPage.jsx` 驗證分流、選手端設定引導條與 `AthleteModal.jsx` 教練一鍵重設 PIN 救援按鈕。

### Sprint 3（已完成）：跳部動作編輯器、組別分析視角與全隊 47 名學生建檔
- [x] 升級 `WorkoutEditorModal.jsx`（含子元件 `WorkoutExerciseListEditor.jsx`），支援 `RM / PLYO / CIRCUIT / TECH` 模式、多分段編輯與 `exercises[]` 動作清單動態增刪排序。
- [x] 升級 `analyticsEngine.js` 與 `src/components/analytics/`（`AnalyticsKpiRow`, `WeeklyVolumeTrendChart`, `IntensityBreakdownCard`），依選手組別自動切換顯示跑量（中長跑）或 sRPE 總負荷 / High CNS 日數 / 跳部 7 大訓練目標佔比（跳部、短跑）。
- [x] 於 Supabase 雲端完成明德國中七／八／九年級共 47 名學生正式建檔（5 名既有選手保留完整紀錄並正名補齊座號生日＋42 名新隊員批次建檔），並於 `TeamOverviewPage.jsx` 新增班級座號徽章、年級篩選與「列表一鍵分組」下拉選單。

### Sprint 4：教練端結構化高自由度（改字＋改圖）
- [ ] 實作 `useCustomLabel.js` 與 `EditableText.jsx`（文案編輯模式寫入 `app_config.custom_labels`）。
- [ ] 實作 `ChartConfigurator.jsx`（切換圖表型態、指標、配色、區間與目標線並寫入 `app_config.chart_presets`）。
- [ ] 更新根目錄 `README.md` 反映 v3.0 完整架構與 SQL 遷移步驟。
