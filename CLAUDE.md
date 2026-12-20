# 明德國中田徑隊訓練系統 — 給 Claude 的工作說明

## 這是什麼
- 中長跑／短跑／跳部教練與選手用的 PWA。教練端 `/coach/*`，選手端 `/athlete/*`。
- React 18 + Vite + Tailwind、Supabase（RLS）、Netlify Functions、Vitest。
- 使用者偏好**繁體中文**；畫面文字要白話，選手端避免專業縮寫。

## 常用指令
- 安裝：`npm ci`
- 只跑相關測試（優先）：`npx vitest run <檔名或關鍵字>`，例如 `npx vitest run weekly`
- 全部測試（約 90 秒，只在收尾時跑一次）：`npm test`
- 建置：`npm run build`

## 去哪裡找
- 週課表／自動排課：`src/components/WeeklyPlannerPage.jsx`、`src/features/weekly-board/`、`src/engine/seasonEngine.js`
- 負荷、PMC、手錶訊號：`src/engine/loadEngine.js`、`src/engine/metricsEngine.js`、`src/engine/core/`
- 比賽成績：`src/pages/coach/CompetitionResultsPage.jsx`、`src/features/results/`
- 資料存取：`src/services/`（`supabaseClient.js` 很大，先 grep 函式名再讀片段）
- 後端：`netlify/functions/`；資料庫 migration：`supabase/migration_v*.sql`（最新編號往後接）

## 省 token 規則
- **不要整份讀**：`CHANGELOG.md`（85 KB）、`package-lock.json`、`supabase/archive/`、`src/data/*`（大型資料表）、`dist/`。需要時用 `grep -n` 找行號再讀片段。
- 超過 350 行的檔案先 `grep -n` 定位，再用 offset/limit 讀需要的段落。
- 改一個功能只跑相關測試，不要每次都跑全部。
- CHANGELOG 只在發版時加一段簡短條目（≤10 行）。

## 慣例
- 新檔案單檔 ≤350 行；動到超標的大檔時，順手把相關段落拆出去。
- 原始碼與測試**不放真實學生姓名、號碼布、成績**；示範資料一律用「測試甲／乙」。
- 會影響選手的動作（發布課表、改組別、推播）要有確認步驟。
- 改程式／開 PR 前，若需求有多種解讀，先說明採用哪一種。
