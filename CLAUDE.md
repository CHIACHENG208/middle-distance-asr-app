# 明德國中田徑訓練系統：給 Claude 的專案地圖

記的是 v6.31.3（2026-12-30）的現況。檔案搬家時請一起改這份。

## 這是什麼
- 教練排課、選手看課表和回報的網站，可以裝到手機桌面（PWA）。教練端 `/coach/*`，選手端 `/athlete/*`。
- React 18、Vite、Tailwind、Supabase（資料庫和權限）、Netlify（網站和後端函式）、Vitest。
- 使用者讀繁體中文。畫面文字、註解、回報都用白話繁體中文。

## 指令
| 要做什麼 | 指令 |
| --- | --- |
| 開發 | `npm run dev` |
| 只跑相關測試（平常用這個） | `npx vitest run <檔名或資料夾關鍵字>` |
| 全部測試（收尾跑一次；CI 也會跑） | `npm test` |
| 打包 | `npm run build` |

沒設 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY` 時只用本機資料，不連雲端。

## 讀程式：先搜索引，再只讀那一段
使用者的規矩：不要整個專案讀，也不要一開始就整檔讀。照這個順序：
1. `npm run -s map -- find 週課表 發布 publish`：搜摘要，列出檔案、函式和行號。中文說法加上英文名稱一起搜最準。
2. `npm run -s map -- show 檔案`：只看大綱、誰引用它、相關測試。
3. `npm run -s map -- show 檔案#函式`（或 `檔案:行號`）：只印那一段，附上它用到的介面。
4. 動手改之前 `npm run -s map -- uses 檔案#函式`：找齊所有用到它的地方。「同名」那幾行也要看；有「換了名字傳出去」就用新名字再找一次。

- **測驗紀錄、訓練內容、負荷計算不可為了省 Token 少看**：`uses` 列出的每一處都要看過，再看下面「後端的另一套運算」。
- 搜不到不代表沒有：換個說法，或用 `git grep` 找畫面上的原文。索引看不懂動態組出來的名字（例如 `obj[key]`）和 `data-*` 這類標籤屬性。
- `npm run -s map -- tree 資料夾` 看資料夾裡有什麼。索引每次執行會自動更新，不用重建，也不進版本庫；摘要取自程式旁的註解，所以新函式上面要寫一句中文說明。
- 要先 `npm ci`。工具在 `scripts/code-map/`。

## 功能在哪裡
教練端分頁在 `src/layouts/coach/coachNav.js`。`src/App.jsx` 只負責把整站組起來，內容在 `src/app/`：
- `AppRoutes.jsx` 路由表；`lazyPages.js` 用到才下載的頁面和彈窗；`routes/` 把資料接給週課表、分析、監控等頁面。
- `AppModals.jsx` 每頁共用的彈窗；`AppToast.jsx` 短訊息；`AppErrorBoundary.jsx` 出錯時的畫面。
- 登入頁和選手的今天、週課表、回報、練前問卷直接載入，其他頁用到才下載。新增頁面放進 `lazyPages.js`。

| 功能 | 從這裡看起 |
| --- | --- |
| 教練首頁 | `src/pages/coach/TeamOverviewPage.jsx`、`src/pages/coach/today/`、`src/features/coach-home/`、`coach-todo/` |
| 選手首頁 | `src/pages/athlete/AthleteTodayPage.jsx`、`src/features/athlete-today/`、`athlete-progress/` |
| 週課表 | 教練 `src/components/WeeklyPlannerPage.jsx`、`src/components/weekly/`、`src/features/weekly-board/`（發布、單獨排、刪除在 `usePlanActions.js`，左側選單 `PlannerSide.jsx`，手機工具列 `PlannerBar.jsx`）；選手 `src/pages/athlete/AthleteWeeklyPlanPage.jsx`；計算 `src/utils/weeklySheetsEngine.js`；存取 `src/hooks/useWeeklySheets.js`、`src/services/weeklySheetStore.js` |
| 自動排課、週期 | `src/features/periodization/`（畫面接線 `usePeriodPlanner.js`）、`src/engine/core/periodization/`（規則） |
| 賽季行事曆、請假 | `src/pages/coach/CoachCalendarPage.jsx`、`src/features/calendar/`（月曆 `MonthGrid.jsx`、整季 `SeasonGantt.jsx`、當天 `DayAgenda.jsx`、新增刪除 `useCalendarActions.js`）、`src/services/leaveService.js` |
| 課表庫、編輯器 | `src/pages/coach/WorkoutManagerPage.jsx`、`src/components/CompactWorkoutTable.jsx`（清單的列、展開、排入週課表在 `workout-table/`）、`WorkoutEditorModal.jsx`、`WorkoutDetailModal.jsx`、`src/features/workouts/`（編輯器、圖、卡片）；課表的讀取、換算、預定趟數、LINE 文字在 `src/domain/workouts/`；內建課表 `src/data/` |
| 偏疲勞減量 | 減多少只寫在 `src/engine/core/fatigueReduction.js`；減量後的內容 `src/domain/workouts/tiredPlan.js`，以選手端看到的為準，教練端照它寫；J01–J16 照課表原本寫的建議減，內容在 `src/data/jumpTiredPlans.js`，由 `tiredVersion.js` 套用，教練改過動作的課不套用；部位不舒服的減量在 `tissueRules.js`，賽前減量在 `periodization/` |
| 練前、練後回報 | `src/pages/athlete/AthleteQuickCheckinPage.jsx`、`src/features/checkin/`、`pain/`、`src/hooks/useAthleteCheckins.js` |
| 回報追蹤、教練回覆 | `src/features/checkin-tracking/`、`src/services/checkinTrackService.js` |
| 日誌 | `src/features/journal/`、`src/services/journalService.js` |
| 比賽日、出賽名單 | `src/features/race-day/`（`coach/`、`athlete/`、`meet-board/`）、`race-mind/`、`src/pages/athlete/AthleteRacePage.jsx`、`src/services/raceDayService.js` |
| 賽季、比賽日、成績的計算 | `src/engine/seasonEngine.js`（只轉出，實作在 `season/`） |
| 成績、標準、紀錄 | `src/pages/coach/CompetitionResultsPage.jsx`、`src/features/results/`、`src/hooks/useCompetitionResults.js`、`src/services/competitionService.js`；合理範圍 `src/engine/season/markRange.js`，補傳 `src/hooks/usePendingResults.js` |
| 全能 | `src/features/combined/`（`live/` 是逐項登錄）、`src/engine/combinedEvents.js`、`combinedSession.js`、`src/services/combinedSessionService.js`；入口在技術分析頁 |
| 測驗 | `src/pages/coach/BatchTestingPage.jsx`、`src/components/testing/`（跳部詳細測驗的填寫區在 `specialty/`）、`src/features/testing/`（草稿 `useTestingDrafts.js`、一格換算 `evaluateInput.js`、存檔整理 `batchSave.js`、跳部詳細測驗 `specialtyTests.js`）、`src/services/assessmentService.js` |
| 技術分析 | `src/pages/coach/TechnicalTrainingPage.jsx`、`src/components/technical/`、`src/features/technical/`、`src/engine/technicalEngine.js`、`highJump*.js` |
| 選手狀態（監控） | `src/features/team-first/`（先看全隊）、`src/components/MetricsDashboard.jsx`、`monitor/`、`src/features/status-light/`、`src/engine/metricsEngine.js`（只轉出，實作在 `metrics/`）、`loadEngine.js`、`src/engine/core/` |
| 訓練紀錄（分析） | `src/components/AnalyticsPage.jsx`、`analytics/`、`src/engine/analyticsEngine.js`（只轉出，實作在 `analytics/`）；選手端 `src/features/athlete-records/` |
| 設定、人員權限 | `src/pages/coach/CoachWebSettingsPage.jsx`、`settings/`、`StaffManagementPanel.jsx`、`staff/`；可改的畫面文字 `src/features/site-copy/` |
| 搜尋 | `src/layouts/coach/QuickJumpModal.jsx`、`quickJumpModel.js`（排序）、`quickJumpTasks.js`（聽得懂的詞和去哪裡，加新功能時補一列）；過去之後停在哪裡 `useSpotlight.js`、頁面用 `src/hooks/useArrival.js` 收；課表的搜尋字 `src/domain/workouts/searchText.js` |
| 登入 | `src/pages/LoginPage.jsx`、`src/contexts/AuthContext.jsx`、`src/services/sessionPersistence.js`、`athletePinService.js` |
| 沒存到雲端 | 說法和判斷在 `src/services/saveErrors.js`（`cannotUpload`、`NOT_UPLOADED`）；等多久 `src/utils/deadline.js` |
| 離線佇列 | `src/utils/offlineQueue.js`；何時補送在 `src/contexts/team/useCloudSync.js`，每種怎麼寫在 `offlineHandlers.js` |
| 雲端存取 | 引用時從 `src/services/supabaseClient.js`（只轉出），實作在 `src/services/supabase/`：連線 `core.js`、選手 `athletesApi.js`、訓練紀錄 `trainingLogsApi.js`、問卷 `dailyChecksApi.js`、組別 `trainingGroupsApi.js`、登入名單 `loginRosterApi.js`、同意書 `consentsApi.js`、課表／週課表／設定 `workoutsSheetsApi.js`；資料庫欄位對照在 `athleteMapping.js`、`trainingLogMapping.js`。其他各表在 `src/services/` |
| 手錶同步 | `src/hooks/useGarminSync.js`、匯入檢查 `src/components/SyncAuditDrawer.jsx` 和 `sync-audit/`、`src/lib/garminSyncService.js`、`netlify/functions/sync-garmin.mjs` |
| 後端函式 | `netlify/functions/*.mjs`，共用在 `_lib/`；網址 `/api/<檔名>`；排程是 `scheduled-*.mjs`；`scheduled-garmin-sync.mjs` 會引用 `src/engine/core/morningReading.js` |
| 後端的另一套運算 | `netlify/functions/_engine/snapshotEngine.mjs`（體能、疲勞、負荷風險，門檻寫在它自己裡面）、`recalc-pmc.mjs`；改 `src/engine/` 的負荷計算時要一起看 |
| 資料庫 | `supabase/schema.sql`、`supabase/migration_v*.sql`（接著往後編號，要能重複執行）；`archive/` 是舊檔；測試站見 `staging/README.md` |

全站資料由 `src/contexts/` 提供，頁面用 `useApp()` 拿。`TeamDataContext.jsx` 是資料中心，實作拆在 `src/contexts/team/`：狀態 `useTeamState.js`、雲端同步 `useCloudSync.js`、本機備份 `useLocalAutosave.js`、離線補送 `offlineHandlers.js`、垃圾桶還原 `useTrashHandlers.js`、訓練紀錄 `useTrainingLogActions.js`、舊版週課表 `useWeeklyCloudState.js`、選手計算快取 `useAthleteSnapshots.js`、認領身分 `useAthleteIdentity.js`。要加一個給頁面用的名稱，放進 `TeamDataContext.jsx` 的 `value`。

## 資料流
- **正本在 Supabase**：開站或重新同步時，`refreshFromCloud` 讀雲端並換掉畫面上的資料。訓練紀錄先讀近 60 天，看個人頁才讀完整。
- **本機**：整包狀態存在 `localStorage` 的 `md_asr_coach_app_v1`，用來先顯示和離線時用。停手約 1.4 秒才寫，關頁或切到背景時補寫。引用時從 `src/utils/storage.js`（只轉出），實作在 `src/utils/storage/`：讀寫 `appState.js`、設定 `appConfigDefaults.js` 和 `appConfigNormalize.js`、備份 `backup.js`。登入、請假、比賽、成績、草稿、外觀另有自己的 key。
- **離線佇列**：存在 `mdjh_offline_mutation_queue_v1`，7 種：`checkin` 練後回報、`pain` 哪裡痛、`dailyCheck` 只有身體狀況沒存到、`wellness` HRV 心跳睡眠、`checkinMeta` 幾點填和留言、`precheck` 練前問卷、`completion` 完成勾選。每筆記著是誰填的（`owner`），登出不清掉，只在同一個人登入時顯示和補送。
  - 登入後開站、重新同步、恢復連線時逐筆補送；成功就移除，沒網路之類的失敗留著下次再送。
  - 重送也不會成功的，提示後移除，不再重送：身體警訊、練前問卷遇到 `42501`（沒有有效同意書），以及追蹤紀錄的最終錯誤（`checkinTrackService.js` 的 `isFinalTrackingError`；只有寫了留言才提示）。
  - 讀雲端後，會把還沒送出的練前、練後回報合併回畫面，不會被洗掉。
  - 成績、請假、出賽名單不進這個佇列，沒傳出去的留在各自的本機資料裡，標 `unsynced`（請假是 `local-lv-` 開頭的編號），連上網路自動補傳。
  - 其他教練端修改不排隊：沒存到就不改畫面，寫「還沒上傳」。`updateAppConfig`、`handleSaveAthlete`、`handleSaveWorkout`、`handleInlineUpdateAthlete` 回傳 `false` 就是沒存到，呼叫的地方不可以再說存好了。
  - 練後回報填到一半放 `sessionStorage`（`src/features/checkin/checkinDraft.js`）。
  - 週課表等教練端修改不進這個佇列。全能逐項成績有自己的補傳，在 `combinedSessionService.js`。
- **週課表只有一份正本**：`weekly_plan_sheets`，誰用哪一張在 `weekly_plan_assignments`。
  - 發布、刪除、復原、垃圾桶還原、單獨排都走 `useWeeklySheets.js` 的 `commitChange`，寫入在 `src/services/weeklySheetStore.js`。**存成功才改畫面**；沒存成功只提示「沒有存到，請再試一次」，草稿留著。新功能要改週課表也走這裡。一次只做一件；存到一半失敗會盡量改回原狀；還沒讀到雲端不准存；寫入每個請求最多等 15 秒（起始值）。
  - `app_config` 的 `weekly_plan_state` 是 v6.27 以前的備份，不再更新，也不可刪。資料庫沒有這兩張表時才讀寫它；有表就只看表，空的就是沒有課表。
  - 舊版單張課表 `weeklyPlan` 和歷史週 `weeklyHistory` 存在 `app_config` 的 `weekly_plan_legacy`，沒有才讀 `weekly_plan_state`（`src/utils/weeklyLegacy.js`）。
- **剛讀過的資料**：`src/services/readMemory.js` 只放記憶體，讓首頁、回報追蹤、日誌先顯示再重讀；登出或換帳號就清空。編輯中的資料、要匯出的資料不要用。

## 分層規則
- 下層 `src/domain`、`engine`、`utils`、`services`、`data`、`lib`、`theme`、`constants` 不可引用上層 `app`、`features`、`components`、`pages`、`contexts`、`hooks`、`layouts` 和 `App.jsx`。
- 新增 `src/` 第一層資料夾時，要在 `src/__tests__/architecture/rules.js` 決定它是上層還是下層，不然測試會失敗。
- 不可循環引用，不可多出從 `src/main.jsx` 走不到的檔案。
- 由 `src/__tests__/architecture/layers.test.js` 檢查。舊的違規列在同目錄 `known.js`，只能減少；修好一筆就刪一筆。

## 改哪裡，跑哪個測試
| 改了 | 跑 `npx vitest run` 加上 |
| --- | --- |
| 搬檔、改引用、加檔案 | `architecture appRenderSmoke` |
| 訓練計算（`src/engine/`） | `golden src/engine/__tests__ features/workouts statusScore`；`periodization` 很慢，改到排課才跑 |
| 週課表 | `weeklyPlan weeklySheets weeklySheetsSave weekly-board` |
| 自動排課、週期 | `periodization raceDose seasonEngine` |
| 課表庫、編輯器 | `features/workouts resistanceRules cscs` |
| 回報、離線佇列、沒存到 | `keepUnsent features/checkin dataTrust phase5And6SafetyScale wellnessWriteFailed offline teamBackupImport cloudWritePermission` |
| 雲端存取、本機存檔、登入 | `src/services src/utils dataTrust` |
| 比賽、成績 | `markRange keepUnsent race-day race-mind features/results` |
| 全能／日誌／測驗 | `combined`／`journal`／`features/testing components/testing` |
| 首頁、設定、選單 | `coach-home pages/coach layouts/coach` |
| 畫面文字 | `site-copy guide` |
| 顏色、外觀 | `src/theme trackTheme` |
| 程式索引、這份地圖的路徑 | `code-map` |
| 後端函式、資料庫 | `netlifyFunctions security roleModel consentTemplate` |

防護網測試在 `src/__tests__/golden/`：固定現在的計算結果。重構後數字變了，先當成改壞，不要改測試的答案。

## 外觀
- 照 `docs/design-guide.md` 做。原本的樣子在 `src/styles/`，依用途分 16 個檔，不動；`src/index.css` 只排順序，順序不可調換（後面的會蓋掉前面的）。新樣子只寫在 `src/look.css`，每條用 `html[data-look~='…']` 開頭，都要能換回原本的。
- 液態玻璃要保留：卡片 `.field-sheet`，主要分頁和手機分頁列 `.liquid-glass`。
- 配速顯示每 200m 幾秒。

## 部署
- 推上去的最後一筆 commit 訊息含 `[deploy]` 才會建置正式站（`netlify.toml` 的 `ignore`）。沒有要上線就不要寫這幾個字。
- **更新正式站、在正式資料庫跑 SQL 或改資料，都要先問使用者。**

## 資料規則
- 不可覆蓋教練已經排好的課表。
- 程式碼是公開的：不放真實學生的姓名、成績、個資，測試用「測試甲」。
- 訓練規則以 CSCS 為準（`src/engine/core/cscsRules.js`）；研究和它不同時照 CSCS。
- 沒有根據的數字，在註解寫「起始值」。
- 日期用台北時間：`src/utils/taipeiDate.js`，不要用 UTC 的今天。
