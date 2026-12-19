# 明德田徑訓練作業系統 v6.0（Closed-Loop Track & Field Training OS）

> 結合運動科學配速模型（MAS / MSS / ASR / PB%）、多高峰自訂週期區塊引擎、全隊賽季行事曆與請假閉環、單一 sRPE 日曆日 EWMA 負荷監控、15 秒每日單次離線回報、沉浸式體育場比賽日個人時間軸、Garmin 自動同步與零信任 RLS 資安架構的田徑隊全端管理平台（PWA）。

- **正式站網址**：https://chiachengtrainingplan.netlify.app
- **測試預覽站（Staging）**：https://mdjh-staging.netlify.app（獨立 `mdjh-staging` 資料庫，僅含虛構示範資料，見 [supabase/staging/README.md](./supabase/staging/README.md)）
- **更新紀錄**：見 [CHANGELOG.md](./CHANGELOG.md)

---

## 一、v6.0 全鏈路閉環架構（Closed-Loop Architecture）

v6.0 將所有訓練與賽務模組串接為單一資料來源的雙向閉環：
1. **賽季行事曆 ↔ 自訂週期引擎 ↔ 週課表排程**：於 `/coach/calendar` 標記「停練日／段考週／A・B 級賽事」或調整「年度自訂週期區塊」，週課表排程立即同步避開停練日、對齊「第 X／Y 週」與 3:1／2:1 波浪負荷、執行 B 級賽前 48–72 小時微週期避峰，以及兩場 A 級主賽間隔 ≤ 8 週不退回一般準備期（Issurin 2010）。
2. **請假系統 ↔ 行事曆 ↔ 點名 ↔ 推播 ↔ 歸隊漸進緩衝**：選手或教練登記請假（公假／課業假／事假／病假／傷休）後，自動同步至行事曆與今日名單、自動扣除週完成率分母（不誤判執行不足）、自動排除於每晚 20:00 未回報推播；連續病／傷休養 ≥ 4 天或 ≥ 7 天歸隊時，自動觸發漸進負荷緩衝警示（Mujika & Padilla 2000；Gabbett 2016）。
3. **每日一次極簡回報（15 秒）↔ 離線佇列 ↔ 教練 3 秒代填**：練前身心與練後 RPE 合併為每日單次入口（同日補改自動覆寫同一筆紀錄，不重複累加負荷），頂部常駐離線待同步狀態列，教練亦可在今日名單一鍵 3 秒代填。
4. **沉浸式體育場比賽日 ↔ 多項目個人時間軸 ↔ 成績庫與配速重算**：進入 `/athlete/race` 自動鎖定高對比夜場體育館主題（`stadium`），提供秒級即時倒數與 LIVE 指揮列、電子號碼布、30–120 分彈性檢錄、跨日多項目時間軸（含空窗 > 20 分保溫提示與兼項撞場警告，McGowan 2015），完賽一鍵登錄成績直連 PB、隊內實名排行榜與下週配速秒數。

---

## 二、核心功能總覽

### 教練／防護員後台（`/coach/*`）
- **今日名單與 3 秒代填（`overview`）**：即時掌握當日回報率（自動扣除請假人數）、Hooper 疲勞紅黃燈、痛點警示、傷病歸隊負荷緩衝、每日單一行動建議、教練 3 秒快速代填、收操回報 QR Code 與一鍵推播提醒未回報選手。
- **全隊賽季行事曆與 32 週甘特圖（`calendar`）**：支援「月曆總覽」與「32 週大週期戰情甘特圖」雙視圖切換、新增賽事／停練日／移地訓練／隊內測驗／段考週、登記與撤銷選手請假、一鍵直通任意週次課表排程，以及匯出 RFC 5545 `.ics` 行事曆（相容 iPhone / Google Calendar）。
- **多高峰自訂週期與週課表排程（`weekly`）**：支援「教練自訂週期區塊優先」（可從已完成的歷史週數無縫接續第 X/Y 週、組別獨立覆寫、一鍵雙高峰範本）與「目標賽事自動推導」雙軌模式，內建訓練比重滑桿、時段與高強度課上限檢核。
- **課表庫與積木編輯器（`workouts`）**：支援跑步（%MAS / %MSS / %ASR / %PB / 負重雪橇）、肌力（%1RM / 初學依年級自動降階）、增強式跳躍、專項技術與熱身收操積木。
- **體能測驗與技術分析（`testing` / `technical`）**：批次登錄 MAS / MSS / 30m 測驗、跨欄步點、跳遠 18 步與跳高 9/11 步弧線助跑丈量與節奏播放器、全能運動計分。
- **出賽名單與官方成績牆（`raceday` / `results`）**：Excel 雙模式匯入與範本下載、大會延誤全場順延、預賽拉人進決賽、115/116 全中錦達標差距分析與官方成績單批次貼上解析。
- **負荷分析、生理監控與系統設定（`analytics` / `monitor` / `settings`）**：單一 sRPE 日曆日 EWMA 負荷趨勢、Garmin / Intervals.icu 自動與手動同步、人員分權角色模板、家長同意書管理與全站文案／字級設定。

### 選手手機端 PWA（`/athlete/*`）
- **今天（`today`）**：單一今日回報狀態橫幅、今日請假或傷病歸隊緩衝提示、自動換算本人配速／趟休／配重之今日課表、個人技術步點與釘鞋／跑鞋里程追蹤。
- **週課表與月曆請假（`plan`）**：支援「本週課表」與「月曆＆請假」一鍵切換，清楚呈現每趟目標秒數、休息時間膠囊與動作清單，並可線上／離線自助送出請假單。
- **每日一次 15 秒回報（`checkin`）**：身心 4 題＋課表時長與 RPE＋身體不適三段極簡設計，同日可隨時補改不重複計分，支援完全離線暫存與自動補送。
- **沉浸式比賽日（`race`）**：自動切換夜場體育館高對比主題、8 道跑道 LED 秒級倒數計分板、LIVE 下一節點指揮列、電子檢錄號碼布（含全螢幕亮卡）、30–120 分彈性檢錄與跨日多項目個人時間軸、離線自排賽程與完賽一鍵登錄成績。
- **全隊實名排行榜（`team`）與我的紀錄（`analytics`）**：隊內登入成員實名顯示各項目最佳成績排行（未登入外部訪客完全封鎖），以及個人歷年賽事成績、訓練負荷與手錶同步／手機推播開關。

### 視覺無障礙、長效登入與資安防護
- **三套 WCAG AA/AAA 語意色彩系統（`light` / `dark` / `stadium`）**：採用底色（`--bg-*`）與前景色（`--fg-*`）分離之 RGB CSS 變數架構，並由 `contrastWcag.test.js` 自動化驗算所有前景 × 背景配對 100% 通過 W3C WCAG AA（主文字達 15:1+ AAA）。
- **14 天記憶裝置長效登入與操場離線保護**：個人手機／平板預設勾選「在此裝置保持登入 14 天」（滑動續期，除非手動登出或停權不強制踢出；公用電腦取消勾選則維持短效工作階段與 30 分鐘閒置登出），操場無網路時自動保留本機有效憑證不誤踢回登入頁。
- **零信任 RLS 與前端零真實個資**：未登入 `/login` 僅透過 `get_login_roster()` 顯示遮罩姓名；全表啟用 `FORCE ROW LEVEL SECURITY`；前端程式碼與示範資料 100% 去識別化（零真實未成年選手姓名或號碼布）；Intervals.icu 金鑰採 AES-256-GCM 加密保存。

---

## 三、技術架構與目錄

- **前端**：React 18、Vite 5（主入口拆包 `< 350 kB`）、React Router 7、Tailwind CSS 3（RGB CSS Custom Properties）、Lucide Icons、`vite-plugin-pwa`、SheetJS（`xlsx`）、`qrcode`
- **後端函式**：Netlify Functions（Node.js 24 ESM，含認證、人員管理、Garmin 同步與 Web Push 排程推播）
- **資料庫與認證**：Supabase（PostgreSQL + Auth + RLS + SECURITY DEFINER RPC）
- **自動化測試**：Vitest（涵蓋運動科學引擎、WCAG 對比度數學驗算、14 天長效認證、自訂週期與雙高峰、行事曆請假閉環、SSR 防白屏與資安 RLS 護欄）

```text
├── netlify/functions/               # 後端 Serverless API 與排程函式
│   ├── _lib/                        # JWT 驗票、AES-256-GCM 加解密與 Web Push 輔助
│   ├── auth-coach.mjs               # 教練／防護員登入與密碼變更
│   ├── auth-athlete.mjs             # 選手 PIN 開通與登入
│   ├── push-subscribe.mjs           # PWA Web Push 裝置訂閱管理
│   ├── push-send.mjs                # 教練推播提醒（自動排除當日請假選手）
│   ├── scheduled-checkin-reminder.mjs # 每日 20:00 未回報自動推播（排除請假）
│   ├── sync-garmin.mjs / scheduled-garmin-sync.mjs # Garmin / Intervals.icu 同步
│   └── manage-coaches.mjs / athlete-lifecycle.mjs / athlete-secrets.mjs
├── src/
│   ├── theme/                       # 三套 WCAG 高對比色票 (themePalettes.js) 與字級系統
│   ├── contexts/                    # AuthContext (14天記憶裝置) / ConfigContext / TeamDataContext
│   ├── engine/                      # 配速、生理基準、週期化規則、賽季大週期與測試護欄
│   ├── features/                    # 業務模組（calendar, checkin, periodization, race-day, team-bests, workouts...）
│   ├── pages/                       # 登入、法規、教練端 (/coach/*) 與選手端 (/athlete/*)
│   ├── services/                    # Supabase、離線佇列、長效 Session、請假與 Web Push 服務
│   └── utils/                       # 台北時區工具 (taipeiDate.js)、設定合併與隱私遮罩
└── supabase/                        # 冪等 SQL 遷移檔（v4.0 ~ v6.0）與獨立 staging 測試結構
```

---

## 四、本機開發與環境變數

```bash
npm install
npm run dev      # 啟動前端開發伺服器（如需連同 /api/* Functions 測試請用 netlify dev）
npm test         # 執行全套 Vitest 自動化測試與架構護欄
npm run build    # 正式環境建置（含 PWA Service Worker 與拆包驗證）
```

### Netlify 環境變數

| 變數名稱 | 用途 |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Supabase 專案 URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase 公開 Anon Key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret**，供後端 Functions 存取認證表與簽發 JWT |
| `COACH_AUTH_PEPPER` / `ATHLETE_AUTH_PEPPER` | **Secret**，教練密碼與選手 PIN 雜湊強化密鑰（64-hex） |
| `SECRETS_ENCRYPTION_KEY_V1` | **Secret**，AES-256-GCM 穿戴金鑰加密主鑰（64-hex） |
| `AUDIT_IP_SALT` | **Secret**，稽核日誌 IP 雜湊鹽值（64-hex） |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | PWA Web Push 公私鑰與聯絡識別 |

---

## 五、Supabase 資料庫遷移清單（冪等安全寫法）

既有正式站升級至 **v6.0**，請確認以下最新冪等 SQL 已於 **Supabase SQL Editor** 執行（可安全重複執行）：

1. 既有基礎與資安遷移：`migration_v4_01_security_core.sql` → `migration_v4_02_rls_lockdown.sql` → `migration_v4_05_race_day.sql` → `migration_v4_06_athlete_self_service.sql` → `migration_v4_07_baseline_nullable.sql` → `migration_v4_08_staff_role_templates.sql` → `migration_v4_09_athlete_self_wellness.sql` → `migration_v4_10_web_push.sql` → `migration_v4_10_lock_garmin_key_functions.sql` → `migration_v4_11_session_result.sql`
2. **v5.8 / v6.0 隊內實名排行榜 RPC**：`supabase/migration_v6_0_team_bests_real_name.sql`（已登入隊員與教練實名顯示全隊最佳成績，未登入 `anon` 維持 `REVOKE ALL` 零存取）
3. **v6.0 請假與出勤閉環資料表**：`supabase/migration_v6_0_calendar_leave.sql`（建立 `athlete_leave_logs` 表與完整教練／選手 RLS 規則）
