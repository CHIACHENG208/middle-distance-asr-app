# 明德田徑隊訓練與賽務管理系統

> 結合運動科學配速模型（MAS / MSS / ASR）、單一 sRPE 日曆日 EWMA 負荷監控、每日單一行動建議、Garmin 自動同步、比賽日出賽名單與零信任個資防護的田徑隊全端管理系統（PWA）。

- **正式站網址**：https://chiachengtrainingplan.netlify.app
- **測試預覽站（Staging）**：https://mdjh-staging.netlify.app（獨立 `mdjh-staging` 資料庫，僅含虛構示範資料，見 [supabase/staging/README.md](./supabase/staging/README.md)）
- **更新紀錄**：見 [CHANGELOG.md](./CHANGELOG.md)

---

## 核心功能

### 教練／防護員後台（`/coach/*`）
- **全隊總覽與每日單一建議（`overview`）**：即時掌握當日回報率、Hooper 疲勞紅黃燈、選手痛點警示、每位選手「每日單一行動建議」與資料信心度（置頂列直達）、組織特異性處方、RTP 五階段復歸閘門、段考週保護與教練收操回報 QR Code。
- **課表管理與積木編輯器（`workouts`）**：支援積木式主課表結構、多組別分配、1RM 換算表與個人化配速（%MAS / %MSS / %ASR / 目標成績）自動計算；短跑分段同步顯示秒數與 m/s，未測基準明確標示「待測」不出假配速。
- **週課表排程（`weekly`）**：拖拉與批次派發各組週課表、個別抽離調整、賽季週期對照與場邊紀錄表／LINE 通知（納入技術成績）。
- **體能測驗與技術訓練（`testing` / `technical`）**：批次建檔 MAS/MSS 測驗與跨欄、跳躍、投擲等專項技術課表；載入器與編輯器不再自動捏造身高、體重、靜息心率或 HRV 基準。
- **成績牆與批次匯入（`results`）**：對照 115 / 116 全中錦參賽標準、年度紀錄與隊史紀錄，支援台北盃成績單批次貼上解析（含接力與風速）。
- **比賽日與出賽名單（`raceday`）**：出賽名單總表、Excel 雙模式匯入與範本下載（`.xlsx`）、場次檢錄與熱身時間換算、預賽晉級決賽一鍵拉人、大會延誤全場順延、公假與 LINE 通知文案複製。
- **負荷分析與傷病監控（`analytics` / `monitor`）**：單一 sRPE 日曆日 EWMA 負荷趨勢（v4.2 已移除 Banister 模型）、Garmin Connect（經 Intervals.icu API）手動與每日排程同步、同步稽核抽屜、教練端傷病監控整合選手近 14 天自報痛點（含留意理由與三天惡化警示）與選手自建鞋款里程管理。
- **系統設定與人員分權（`settings` / `copy` / `athlete-copy`）**：總管（`super_admin`）、分組教練、運動防護員與自訂人員角色模板、紙本家長同意書管理、不可竄改稽核日誌、全站字體與選手端文案自訂。

### 選手手機端 PWA（`/athlete/*`）
- **今日狀態與個人比賽通知單（`today`）**：檢視當日課表、個人賽程與檢錄倒數（支援離線快取、熱身範本微調、裝備清單與複製給家長）、個人鞋款與里程追蹤。
- **本週課表（`plan`）**：個人化配速與區間一覽，支援完訓打勾。
- **20 秒快速回報（`checkin`）**：一鍵帶入當日課表時長、送出後即時回饋卡、Hooper 主觀疲勞評估、訓練 RPE、鞋款就地新增與逐筆痛點紀錄（部位、側別、痛感、NRS 0–10、時機；僅可撤回不可改寫），支援離線佇列與重送冪等保護。
- **賽事、紀錄與個人資料（`analytics` / `glossary`）**：支援「全部一覽／賽事與成績／訓練與負荷／個人資料」快速切換，檢視近期賽季目標賽事倒數、個人歷年官方參賽成績（依項目篩選、風速與達標狀態）、個人基本資料與 MAS/MSS/ASR 實測基準、PB 總覽、近期訓練紀錄與穿戴同步設定。

### 資安與法規合規（v4.0+）
- **零信任認證與 RLS**：`/login` 未登入僅透過 `get_login_roster()` 顯示遮罩姓名（如 `王○明`）；教練採帳號密碼（bcrypt + 防暴力破解鎖定）、選手採個人 4–6 碼 PIN 簽發原生 Supabase Auth JWT，全表啟用 `FORCE ROW LEVEL SECURITY`。
- **金鑰加密保險箱**：Intervals.icu API Key 以 AES-256-GCM 密文儲存，僅後端 Functions 解密呼叫。
- **台灣個資法與未成年保護**：內建 `/legal` 個人資料告知事項與可列印法定代理人同意書、30 分鐘閒置自動登出、畢業去識別化封存與硬刪除，以及非醫療轉介聲明。

---

## 技術架構

- **前端**：React 18、Vite 5、React Router 7、Tailwind CSS 3、Lucide Icons、`vite-plugin-pwa`、SheetJS（`xlsx`）、`qrcode`
- **後端函式**：Netlify Functions（Node.js 24 ESM，共 8 支端點與排程）
- **資料庫與認證**：Supabase（PostgreSQL + Auth + RLS + RPC）
- **測試框架**：Vitest（57 個測試檔 / 286+ 項自動化測試）

### 專案目錄

```text
├── netlify/functions/        # 後端 Serverless API 與排程函式
│   ├── _lib/                 # JWT 驗票 (verifyCaller) 與 AES-256-GCM 加解密 (cryptoBox)
│   ├── auth-coach.mjs        # 教練／防護員登入與密碼變更
│   ├── auth-athlete.mjs      # 選手首次設 PIN 與 PIN 登入
│   ├── manage-coaches.mjs    # 總管人員與自訂角色模板管理
│   ├── athlete-lifecycle.mjs # 家長同意書、資料匯出、去識別化封存與刪除
│   ├── athlete-secrets.mjs   # Intervals.icu API Key 驗證與加密存取
│   ├── sync-garmin.mjs       # 單人 Garmin / Intervals.icu 同步
│   ├── scheduled-garmin-sync.mjs # 每日排程同步（台北時間 07:00 / 21:00）
│   └── recalc-pmc.mjs        # PMC 負荷重算
├── src/
│   ├── contexts/             # AuthContext / ConfigContext / TeamDataContext / AppContext
│   ├── engine/               # 配速、生理基準、PMC、賽季週期與測試護欄
│   ├── features/             # 9 大業務模組（athlete-today, checkin, gear, pain, race-day, results, site-copy, technical, workouts）
│   ├── pages/                # 登入、法規、教練端與選手端頁面
│   ├── services/             # Supabase 客戶端與各領域 API 封裝
│   └── utils/                # 台北時區工具 (taipeiDate.js)、離線佇列、儲存與隱私遮罩
├── supabase/
│   ├── schema.sql            # 基礎資料表結構
│   ├── migration_v4_*.sql    # v4.0–v4.9 資安、比賽日、選手自助、自訂角色與生理快照遷移檔
│   ├── staging/              # mdjh-staging 獨立測試資料庫結構與說明（不含真實學生資料）
│   └── manual/               # 需教練人工核對後執行的維護腳本
└── netlify.toml              # 建置、SPA 路由、安全標頭與 Function 排程設定
```

---

## 本機開發與測試

### 1. 安裝相依套件與設定環境變數

```bash
npm install
```

在專案根目錄建立 `.env.local`（切勿提交至 Git）：

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

### 2. 常用指令

```bash
# 啟動本機開發伺服器
npm run dev

# 執行全部自動化測試（Vitest）
npm test

# 監聽模式執行測試
npm run test:watch

# 正式環境建置（含 PWA Service Worker）
npm run build

# 預覽建置成果
npm run preview
```

> **提示**：單純執行 `npm run dev` 時不會啟動 Netlify Functions；若需本機測試 `/api/*` 後端認證與 Garmin 同步，建議使用 `netlify dev` 並於本機環境或 Netlify 專案設定好後端密鑰。

---

## Netlify 環境變數設定

正式站於 Netlify **Site configuration → Environment variables** 需設定以下變數（標註 Secret 者請勾選為敏感變數）：

| 變數名稱 | 用途 |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Supabase 專案 URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase 公開 Anon Key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret**，供後端 Functions 存取認證表與簽發 JWT |
| `COACH_AUTH_PEPPER` | **Secret**，教練密碼／雜湊強化密鑰（64-hex） |
| `ATHLETE_AUTH_PEPPER` | **Secret**，選手 PIN 驗證強化密鑰（64-hex） |
| `SECRETS_ENCRYPTION_KEY_V1` | **Secret**，AES-256-GCM 穿戴金鑰加密主鑰（64-hex） |
| `AUDIT_IP_SALT` | **Secret**，稽核日誌 IP 雜湊鹽值（64-hex） |
| `VAPID_PUBLIC_KEY` | PWA Web Push 公鑰（由 `npx web-push generate-vapid-keys` 產生） |
| `VAPID_PRIVATE_KEY` | **Secret**，PWA Web Push 私鑰 |
| `VAPID_SUBJECT` | Web Push 聯絡識別（例如 `mailto:mdjh-track@chiachengtrainingplan.netlify.app`） |

---

## Supabase 資料庫遷移順序

所有 `migration_v4_*.sql` 皆採冪等寫法（可重複執行不破壞既有資料），新建環境或升級請依序於 **Supabase SQL Editor** 執行：

1. `supabase/schema.sql`（既有專案略過）
2. `supabase/migration_v3_all_in_one.sql`（若由 v2 升級）
3. `supabase/migration_v4_01_security_core.sql` — 教練帳號、同意書、防暴破與稽核日誌
4. `supabase/migration_v4_02_rls_lockdown.sql` — 全表 `FORCE ROW LEVEL SECURITY` 與 `anon` 鎖定
5. `supabase/migration_v4_05_race_day.sql` — 比賽日、場次與出賽名單資料表
6. `supabase/migration_v4_06_athlete_self_service.sql` — `athlete_pain_logs` 與 `athlete_gear`
7. `supabase/migration_v4_07_baseline_nullable.sql` — `mas_value` / `mss_value` 允許 `NULL`（移除假預設）
8. `supabase/migration_v4_08_staff_role_templates.sql` — `staff_role_templates` 自訂人員角色
9. `supabase/migration_v4_09_athlete_self_wellness.sql` — `athlete_update_self_wellness` 選手自助更新 HRV／靜息心率／睡眠安全 RPC
10. `supabase/migration_v4_10_web_push.sql` — `push_subscriptions` PWA 手機推播訂閱資料表（限 `service_role` 存取）
11. **手動核對腳本**（選用）：`supabase/manual/s6_review_default_baselines.sql` — 先備份與預覽，經教練確認名單後再清除歷史假基準。

---

## 部署、Staging 測試站與 CI 流程

本專案已串接 **GitHub Actions CI**、**獨立 Staging 測試環境** 與 **GitHub → Netlify Continuous Deployment**：
- **GitHub Actions CI**：每次推送或開立 Pull Request 至 `main`，`.github/workflows/ci.yml` 會自動執行 `npm test`（Vitest 全套測試與架構護欄）與 `npm run build`。
- **Staging 測試環境（`mdjh-staging`）**：
  - 獨立 Supabase 測試庫（`mdjh-staging`，僅含 6 位虛構選手與示範資料，與正式站金鑰與資料完全隔離）。
  - 對應 Netlify 測試站 `https://mdjh-staging.netlify.app`（受存取保護），供實驗性分支（如 `trial-v4.2`）驗證，詳見 [supabase/staging/README.md](./supabase/staging/README.md)。
- **正式站部署**：開立 Pull Request 時 Netlify 會建立 Deploy Preview；合併至 `main` 後自動建置並發布前端與 8 支 Functions 至正式站。

---

## 開發規範與自動化護欄

`npm test` 內建多項架構守門測試，提交 PR 前請確保全數通過：
- **台北時區統一**（`src/utils/__tests__/noUtcToday.test.js`）：`src/` 內禁止使用 `new Date().toISOString().slice(0, 10)` 取今日日期，一律使用 `todayTaipei()`。
- **雲端寫入錯誤不靜默吞掉**：雲端寫入失敗一律彙整上報 Toast 提醒，禁止靜默 `.catch(() => {})` 掩蓋寫入失敗。
- **田徑視覺規範**（`src/engine/__tests__/trackTheme.test.js`）：遵循田徑場紙本與跑道色彩 token，不使用漸層背景、毛玻璃或過度圓角。
- **資安與法規掃描**（`src/engine/__tests__/securityRls.test.js`）：驗證敏感端點無 Token 必回 `401`、金鑰密文不外洩、並靜態掃描排除醫療診斷字眼。
