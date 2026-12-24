# 明德田徑訓練課表管理系統 — 更新日記 (CHANGELOG)

> 本文件記錄系統自 v3.0 升級起每一階段完成之架構重構、新功能、Bug 修補、測試與正式站部署紀錄。
> 正式站網址：https://chiachengtrainingplan.netlify.app/

---

## 2026-12-24｜v6.6.2 家長同意書可以在後台改

不用動資料庫結構。

- 「更多 → 系統設定 → 文字和同意書」可以改標題、聲明、同意條款、個人資料告知事項、附註；條款和段落可以加、刪、換順序。只有總管能改。
- 每次存檔都是新版本，舊版整份留著。「內容有變」換大號，簽過的要重簽；「只改錯字」換小號，不用重簽。
- 家長沒登入也看得到新版（`/api/consent-template`）。以前改了家長仍看到舊的。
- 線上簽署可以存了：以前寫入的類別資料庫不收，每次都會失敗。
- 家長打開後教練又改了內容，送出時會請他重看。
- 登記紙本時記現在的版本，也可以選紙本上印的舊版。
- 沒連上雲端或沒存到時會直接說，不再顯示存好了。

## 2026-12-24｜v6.6.1 手機版：不切字、不破圖，字級跟著螢幕寬度

不用動資料庫。

- 字級跟著手機寬度走：390px 寬是 100%，窄的最小約 91%，寬的最大約 109%，再乘上自己選的小／標準／大／特大。平板、電腦、手機橫放不變。範圍是起始值。
- 「⋯」、文字大小、配色選單會留在畫面裡，不再跑出左邊，也不被底下的按鈕列蓋住（`useMenuFit.js`）。
- 手機上放不下的字改成換行，不用「…」切掉；真的只能一行的地方加 `keep-line`。
- 分頁放不下就換行；可以左右滑的表格右邊有陰影。
- 練前四題、熱身步驟、重訓處方、月曆、換選手那一列，字放大也不會直排或超出畫面。
- 全螢幕視窗上方不再露出一條。

## 2026-12-24｜v6.6.0 每一頁都有教學，四題自己答，公里數照自己的速度

不用動資料庫。

每一頁都有「教學」
- 教練端每一頁、新增課表的視窗，和選手端每一頁，上方都有跟週課表一樣的「教學」按鈕。按了會一步一步框出畫面上的位置，只看不動，不會改到資料。
- 同一頁有分頁的，每個分頁講自己的內容；看全隊和看一位選手也分開講。現在畫面上沒有的東西會跳過，或說明什麼時候會出現。
- 說明卡不會蓋住正在講的地方；黏在上面的列、手機下面的分頁列都算進去。左右鍵換步，Esc 關掉，關掉後畫面回到原本的位置。
- 選手端的「?」換成「教學」，名詞說明移到頁面最下面。
- 改版面時要保留 `data-guide`；測試會檢查每一步要圈的東西還在、「」裡的按鈕名稱和畫面一樣。

練前快填：四題都由選手自己答
- 「可以練，沒有痛」「有點累」「有地方痛」都要答完睡眠、疲勞、痠痛、壓力，都不先選好，按鈕上寫還差幾題。選手按多少就存多少。
- 教練代填只記時間、強度和「正常／有點累／有地方痛」，四題留空，不顯示狀態分。選手自己答過的不會被代填蓋掉。
- 空白不再被當成有填，不會出現 0 分的總分。以前存的不動。

公里數照選手自己的速度算
- 用時間開的跑步，課表底部改成「時間 × 這位選手目標速度的中間值」，前面加「約」。以前不分選手一律用每公里 4 分 10 秒。
- 組間慢跑、助跑分開寫，例如「主課約 4.1 km＋組間慢跑 1.6 km」，加起來等於週跑量統計。兩邊共用 `src/engine/core/plannedDistance.js`。
- 沒有選手、或還沒有測驗成績時，只寫分鐘。編輯課表不寫公里數，預覽用正在看的那位選手算。
- 有氧恢復跑（#07）統一用 30 分鐘。減量的日子，分鐘和公里數一起減。

走過每一頁時順便修的
- 週課表（電腦）：左邊最下面的「發布」以前會掉到畫面外，現在一定看得到。
- 技術分析：從別頁點進來會停在同一位選手；換人時不會從重訓、全能跳走。重訓換算表在手機上不再擠成一字一行；三張黑底計分板改成兩欄。英文標題改成中文。
- 個人訓練紀錄：拿掉重複的選人下拉和重複的「去改課表」；看幾週直接點，不用先打開設定；用字改白話；圖的縱軸寫 km。
- 負荷的每一筆紀錄，刪除鈕不再單獨佔一行；參賽標準在手機上改一欄，項目名稱看得完整。

驗證：測試全部通過、eslint 沒有新問題、build 成功；教學在手機、小手機、橫放、電腦、深色主題逐步走過，每一步的框和說明卡位置都量過。

---

## 2026-12-24｜v6.5.0 彈力帶補強放進課表，成績頁縮緊

不用動資料庫。

平常的補強可以排進課表
- 動作庫多四類：基本操、拉力帶、環形短拉力帶、等長推牆，共 23 個動作（A Skip、B Skip、抗旋轉、踮腳半蹲推牆沿用原本的，不另外多開）。每一類都能新增自己的動作。
- 新增課表多一種內容「彈力帶補強／推牆」：上面點動作，下面改組數、量和帶子；帶子可以寫輕、中、重，也可以一次全部設定。輕重不先幫教練選。
- 課表庫多四份：B01 基本操、B02 拉力帶補強、B03 環形短拉力帶、B04 等長推牆。週課表加「輔助」時直接點就排進去。
- 選手端一個動作一個勾；用同一種帶子只寫一次；有帶子的課提醒先看有沒有裂痕。
- 單位多「秒/邊」。
- 補強不算跑量、不算重的課、不佔重量訓練的堂數；時間照動作算。躺著、站著做的補強，不會因為小腿痛停跑而被擋。
- 組數、次數、秒數都是起始值。J01–J16 和教練的課表沒有動。

成績與紀錄
- 每個項目直接列出前三名，第四名以後點「9 人」才展開，展開後看得到比賽名稱和風速。
- 隊史紀錄縮成項目下面一小行，點一下就能改。手機上一格從 191 縮到 131，但看得到的人從 1 個變 3 個。

其他
- 補強和熱身的編輯列在手機上縮短三分之一。
- 課表庫點開一份課，同樣的動作不再列兩次。
- 彈力帶的器材提示分開：綁在槓鈴上才講出力曲線，單獨拉帶子講檢查和固定。

驗證：測試全部通過、eslint 沒有新問題、build 成功；教練端和選手端用假資料在電腦和手機尺寸操作過。

---

## 2026-12-24｜v6.4.0 看得到自己的進步，回報更快填完

不用動資料庫。

看得到進步（只跟自己以前比，查得到才寫，沒有就不顯示）
- 「今天」頁：自己的最佳成績、比第一場進步多少、每一場的折線。沒有資料的格子不再放「還沒填」。
- 「今天」和「週課表」：這週練完幾堂，做完一堂亮一格；做完的那天打勾。
- 課表上寫「上次」什麼時候做同一堂、做幾趟、多累。
- 送出回報後第一句話是這次真的做到的，例如「同一堂課，上次累 7，這次 5」。有回報疼痛的那天不說。
- 「成績」頁每一項都有進步和折線；全隊榜在自己那列寫比第一場進步多少，下面多一塊「最近創下最佳的隊友」。

回報更快
- 按「練完了」下面就出現「填回報」；「照課表練完」一次填好時間和趟數。
- 送出按鈕會寫還差幾題，按了直接捲到沒填的那一題。
- 「多累」選了會顯示是什麼程度；身體四題改成白話。心率、鞋子收到「可以不填」。
- 練前問卷「有點累」「有地方痛」不再預先選好數字；三個選項一樣大、一樣顏色。

一致
- 所有「點一個」的按鈕共用同一種樣子，選到就是主題色；綠色只代表做完了。專業黑金主題以前選到的看不清楚。
- 數字和文字用同一套字；頂欄按鈕同一個形狀；倒數、離線提示、教練寫的話不再用警示色。
- 比賽倒數只放在「今天」，不再每頁一條。

修正
- 換頁後停在原本捲動的位置，按「填回報」會落在表單中間、送出後看不到結果。教練端也一樣，一起修好。
- 照常練的日子不再對選手顯示給教練看的原因（例如「本週訓練強度變化太少」）。

## 2026-12-24｜v6.3.0 上場前的準備

不用動資料庫。

- 比賽日頁拿掉系統寫好的三句話。教練預覽時可以直接在那裡打字，一組一段，空著就不顯示。
- 新增「上場前」：選手自己寫這場要做到的動作、對自己說的話、固定的順序，可以照著做一次。覺得很緊張先慢慢吐氣一分鐘，沒什麼勁先動起來，剛剛好就直接開始。
- 新增「做到過的」：最佳成績、最近四週練了幾天，加上選手自己寫的。練後回報完和填完成績後都可以加一件。
- 填完成績會跟自己以前比，有進步才寫；「下次先改一個動作」會變成下一場要做到的動作。
- 平常練習時，「今天」頁會顯示自己寫的那句話。
- 選手寫的內容只存在他的手機，不上傳，教練看不到。
- 修正：金色系主題下，教練預覽的選手選單字看不清楚。

## 2026-12-24｜v6.2.3 拿掉程式碼裡的學生資料

- 公開的程式碼裡還留著幾位學生的姓名、年級和測驗成績（`supabase/schema.sql` 的種子資料、舊的更新紀錄、一個測試檔），還有內建示範選手用真名拼音當代號。全部移除，示範選手改成虛構的整數資料。
- 新增測試：示範選手的代號只能是 `demo-` 開頭，`schema.sql` 不能再放選手資料。
- 登入頁讀取名單時不再先閃一下示範選手；組別不是中長跑、短跑、跳部的選手，會標「其他」並可以篩選。

## 2026-12-24｜v6.2.2 整個系統檢查與升級

**要先做的事**：正式庫執行 `supabase/migration_v6_2_race_day_plan.sql`（可重複執行）再部署。沒執行時其他功能照常，多天比賽安排只存在教練這台裝置，選手自己填的成績只存在手機。「系統設定 → 帳號和備份」會顯示有沒有跑過。

教練端
- 上方只剩一列，選手名單收在側欄、要用再打開；同一個功能不再出現兩次（選手監控小卡、版面調整裡的字體與門檻、設定頁的賽事行事曆與預覽按鈕都移除重複的那份）。
- 「今天」直接看得到每個人今天的課，點名字就看課表；沒回報的人可以複製名單。
- 選手個人頁第一個分頁就是課表，每天一句話，可以換週。
- 比賽頁重做：一場 2–5 天，每天每人分上午、下午（比賽、隨隊、上課、在校練、休息），自動倒推車次與集合時間，可複製通知單和公假名單；賽程延後 10／20／30 分一次調整。
- 成績頁重做：各項目隊上最高、今年最好、離標準多少；刪改成績時最佳成績會退回上一筆；超風不算達標。
- 行事曆月格直接顯示課表；測驗頁每個項目各自留著填到一半的數字，按 Enter 跳下一位。
- 代填回報不再預先選好「60 分、強度 6、正常」。
- 設定頁改成六個分頁，開關改了馬上存；用備份檔還原前會先確認。

選手端
- 「今天」去掉重複的 HRV 和負荷圖；比賽當天不顯示「照課表練」。
- 比賽日頁照使用者選的主題顯示，拿掉跑道線背景；當天最大的字是下一件事和還有多久。
- 「我的紀錄」改成訓練、成績、我的資料三頁；沒測過的項目只說還沒測，不再列一排「待測」。
- 週課表可以看上週；回報表單縮短，重複的說明拿掉。

課表與判斷
- 200m 操場每圈秒數、休息時間估算、快速輸入一行開課表、新的場地課表；疲勞分成神經、代謝、組織、心肺四種，耐力課也會算到疲勞。
- J 系列「○○版」是二選一，時間與跑量只算一種。

修正
- 會當機的兩處：課表庫缺少匯入、課表詳情視窗的 hook 順序。
- 深色主題下比賽日的「下一件事」字和底同色看不見。
- 技術頁換選手時，上一位的步點可能存給下一位。
- 選手自己填的成績以前進不了資料庫（只有教練能寫），新增資料庫函式：限本人、有同意書、60 天內、不會蓋掉教練記的。
- 回報送出失敗再按一次時，痛點不會重複存兩筆；練前回報的痛點沒存到會提醒選手當面說。
- 編輯選手資料時每打一個字就寫一次雲端，改成停 0.8 秒才寫。
- 欄架沒有存欄距時不再顯示 9.14 m。

## 2026-12-22｜跳高、跳遠、三級跳開課表

- 開課表多了跳高、跳遠、三級跳的入口（`JumpBlockEditor.jsx`、`jumpSession.js`）：點範本或動作就能開，每個動作可調組數次數、助跑步數、每次休息；跳高可設桿高（比最佳低幾公分、固定高度、每組升高）。
- 選手課表、LINE 文字和預覽都會顯示助跑、桿高、休息和起跳次數。桿高依選手的跳高最佳成績換算，沒有最佳成績就寫「比自己最佳低幾公分」。
- 新增三級跳：7 個動作、3 份課表（T01–T03）、課表庫可篩跳高／跳遠／三級跳。動作與休息時間取自隊上 J16，助跑步數參考公開教材；J16 沒寫的次數是起始值，教練可改。
- 助跑小圖：跳高畫弧線俯視圖，跳遠畫跑道與沙坑，三級跳畫單腳跳、跨步跳、跳躍的落腳。「全程」用選手存好的步數和距離；沒存就註明示意，不推估。
- 自動排週課表把三級跳和跳遠分開：三級跳選手排到三級跳技術課，比重表也多一列三級跳（沒單獨調過就沿用跳遠的比重）。已排好的舊課表不會改動。
- 修正：只有跳躍技術的自訂課表被歸到「最大攝氧量」；接近全程的跳躍課沒有隔 48 小時；疲勞日減量沒有套用到專項技術；跑姿動作和跳高排在一起時看不到個人步點；動作單位在編輯畫面顯示錯誤。

## 2026-12-22｜跳步圖與跑步圖改版

- 跳步圖改成大鞋印當主角，左右腳字寫在鞋印裡，一排是完整的一輪；節奏縮成下方小點和一顆播放鈕。
- 跑步圖統一成快、穩定、輕鬆三區的高度刻度，上方寫總量；短跑改成分段上色的速度曲線。

## 2026-12-22｜跑步小圖

- 教練與選手的跑步課表自動出圖，不用多填：間歇、金字塔、HIIT 畫節奏條；連續跑畫路線條；80m 以內的衝刺畫速度曲線；2 分鐘以上的趟加「能不能講話」。
- 圖只讀現有課表（`runVisual.js`），高低寬窄是相對大小、不照比例；In-and-Out 和標誌物維持原本的圖。

## 2026-12-22｜跳步左右腳圖

- 跳躍動作可以排左右腳：按鈕、內建組合，或直接打字（「左墊左右墊右×2」「正正正反反正」）。墊步（小跳）可同腳、可換腳。
- 教練與選手的課表直接顯示腳印圖，可播放節奏；LINE 文字多一行「腳步」。正反腳依選手起跳腳換成左右，起跳腳在選手基本資料填，沒填時用跳高步點存的，都沒有就維持正反。
- 資料存在動作的 `footPattern`，不用改資料庫；每組次數仍是觸地數與 PVL 的唯一依據。動作庫的跨步跳、墊步跳、立定五步跳自帶腳步。

## 2026-12-21｜v6.2.1 文獻全文核對

- 重新取得並讀完 ACSM 2009（Ratamess 等）與 NSCA 2009 青少年立場聲明（Faigenbaum 等）全文，和系統逐條對照。
- ACSM 2009：加重規則「多做 1–2 下、連續兩次、加 2–10%」與系統寫法一致，不用改。
- NSCA 2009：國中規範的 1–3 組、6–15 下、每週 2–3 次、加重 5–10% 與原文一致。新增：
  - 原文的肌力、爆發力分級建議表（初學 50–70%、中階 60–80%、進階 70–85% 1RM 等），放在「青少年」段落，只給教練參考、不自動套用。
  - 1RM 測驗的條件：先熟悉動作、每次都有合格教練在旁；沒有人看著不能自己測。
  - 生長板、舉重動作、監督的原文重點。
- 「%1RM 大約能做幾下」對照表改標為「尚未和課本逐列核對，請以課本為準」。
- Lloyd 2014 全文仍無法取得，改標為延伸閱讀，系統沒有用到其中的數字。

## 2026-12-20｜v6.2 重訓與體能規範（CSCS）、測驗日流程、重訓處方與 1RM

規範來源：教練依 NSCA《肌力與體能訓練》第四版整理的規範（以下稱 CSCS 規範）；和 ACSM 2026 研究不同時照 CSCS，研究的說法另外列出。畫面上每段都標出處。

**1. 規則**
- 新增 `src/engine/core/cscsRules.js`（cscs-1.0）：訓練目標表（最大肌力、爆發力單次／多次、肌肥大、肌耐力，照原表）、每週次數、2-for-2 加重（上肢 2.5–5%、下肢或進階 5–10%）、國中規範、增強式觸地上限、測驗七個順位、RSI、Karvonen 目標心率（有實測最大心率優先）、補水、停練說明。
- `resistanceRules.js` 升為 resistance-1.1：加重改照 CSCS；動作順序檢查改為爆發力 → 多關節 → 單關節（配對做不提醒）；選了訓練目標才檢查範圍；每則提醒標來源。
- %1RM 對應次數改用 CSCS 常用對照（100%=1 下 … 65%=15 下），每列標出屬於哪個訓練目標。

**2. 課表編輯（重訓段落）**
- 新增「訓練目標」選單，顯示範圍，按「套用到全部動作」帶入組數、次數、休息、%1RM；只提醒不擋存檔。
- 每個動作顯示安全標籤：要護槓、不要護槓（舉重動作）、姿勢；展開可看完整說明。展開區新增組間休息欄位。

**3. 技術分析：「1RM 與次數換算」改名為「重訓處方與 1RM」**
- 新增重訓處方規範：訓練目標表直接用基準 1RM 換算配重、加重計算、課的順序、每週次數、國中選手、動作安全、1RM 估算原則、出處與和研究不同的地方。

**4. 測驗日流程（批次測驗頁）**
- 勾選要測的項目，自動照七個順位排好、可列印；內建 21 項，教練可自訂項目並選擇順位（存在 app_config.test_day_items，全隊教練共用）；附 RSI 計算。

**5. 名詞說明：重訓與體能規範**
- 七個分頁：重訓、排序與時期、測驗、有氧／增強式／速度（含目標心率計算）、青少年與女生、疲勞與補水（含補水計算）、出處。

**6. 修正**
- 同意書文字（consent_template）和測驗日自訂項目原本沒有寫回雲端，換裝置或重新整理就不見；現在會同步。
- 部分課表說明改成白話。
- 壺鈴擺盪預設 3×10 改 3×8。

驗證：86 個測試檔、650 項測試全部通過，`npm run build` 成功；以瀏覽器檢查桌面與手機版畫面。

## 2026-12-20｜v6.1 臨床風控修補、後端資安強化、線上同意書、多主題配色與專案瘦身

**1. Web Push 推播全面重構與單人指定推播**
- 徹底移除會造成 Netlify Node 24 HTTP 502 的 `web-push` 套件，改由原生 `node:crypto` ＋ `fetch` 實作 RFC 8292（VAPID ES256）與 RFC 8291（`aes128gcm`）零依賴推播引擎（`netlify/functions/_lib/webPushHelper.mjs`）。
- 教練端「手機推播通知中心」新增 **「指定單一／多位選手」** 模式（可搜尋姓名，並自動將已開啟通知者排在前面），發送推播時預設 **「同時傳送一份到教練自己的裝置」** 確認送達。

**2. 介面層級修復與 7 套 WCAG 高對比配色主題**
- 新增 `ModalPortal.jsx` 將彈窗掛載至 `document.body`（`z-[80]`／`z-[90]`），根除週課表左側 `sticky` 欄開啟年度週期等彈窗時被背景進度條與頁首覆蓋的 CSS stacking context 問題。
- 完整保留原版 3 套主題（**紅土紀錄紙**、**夜跑暗色**、**體育場夜賽**），新增 4 款全新高對比主題（**奧運藍跑道**、**森林越野**、**晨操暖杏**、**午夜藍場館**），並於教練側欄與選手頂部列掛載 `ThemePicker.jsx` 即時切換與記憶；全數 7 套主題通過 `contrastWcag.test.js`（22 項 AA/AAA 數學對比護欄）。

**3. P0／P1 臨床風控、負荷演算法與運科流程閉環修補**
- **教練代填風控**：修正 `CoachQuickCheckinModal.jsx`「痠痛明顯」的 `doms: 6` 越界導致靜默判綠燈問題（改為合規 1–5 分並支援選擇痛點部位與紅旗，同步寫入 `athlete_pain_logs`）。
- **短跑高質衝刺量化**：修正 `ExternalLoadSection.jsx` 一鍵帶入今日課表參考值時誤塞進 `d60_79` 的錯誤，改為正確寫入 `d90_94`。
- **自報痛點即時觸發課表保護**：`tissueRules.js` 新增 `painLogsToTissueSites()` 並接入 `TissueAdjustmentNotice.jsx`，選手近 48 小時自報痛點（含骨骼壓力高風險部位）即時驅動限速與替代課表。
- **PMC 休養衰減與均心校正**：重寫 `recalc-pmc.mjs` 為日曆天彙整＋零負荷休息日指數衰減（初始 CTL/ATL 改為 0）；`scheduled-garmin-sync.mjs` 改用台北時區 `todayTaipeiServer()`；`ConsistencyHeatmap.jsx` 均心排除 0 值。
- **3 秒練前快篩＋Garmin 同日合併**：`PreCheckCard.jsx` 恢復一行 3 秒練前快篩（寫入 `timing: 'pre'`）；`CheckinForm.jsx` 於練前已答時正確顯示 `PreAnsweredSection`，並自動偵測今日 Garmin 紀錄將 CR-10 合併至同一筆，不重複計算負荷。
- **請假審核與資料誠實度**：學生請假預設改為 `pending` 待教練於行事曆一鍵核准／駁回；清理 `BiomechanicsPanel.jsx`、`AthleteModal.jsx`、`defaultAthletes.js` 殘留假預設；移除 `AthleteRacePage.jsx` 重複熱身卡並統一檢錄標準（徑賽 45 分／田賽 60 分）；`AppContext.jsx` 加上 `useMemo`。

**4. 家長同意書線上親簽與教練端文字編輯**
- 新增觸控／滑鼠手寫簽名板 `SignaturePad.jsx` 與後端簽署 API `netlify/functions/consent-sign.mjs`（`POST /api/consent-sign`），家長打開 `/legal` 或教練分享之專屬連結即可線上親簽並取得編號回執。
- `ConsentStatusModal.jsx` 新增 **「複製家長線上簽署連結」** 與 **「編輯同意書文字」**（可自訂標題、版本號、非醫療聲明、逐條條款與頁尾附註，存檔後線上與列印版即時同步）。

**5. 後端資安強化與防抄襲黑箱引擎基礎**
- `auth-athlete.mjs` 與 `auth-coach.mjs` 移除每次登入無條件呼叫 `auth.admin.updateUserById()`，改為簽入失敗才做一次懶修復重試；僅在 `manage-coaches.mjs` 變更角色時同步更新 `app_metadata`。
- 新增 `supabase/migration_v6_1_security_hardening.sql`：建立資料庫原子遞增速率限制 RPC `record_auth_rate_failure()`（消除併發猜 PIN 競態），並建立 `athlete_computed_snapshots` 預計算快照表（FORCE RLS）。
- 全數 Netlify Functions 統一升級為 v2 Web Standard（`export default async function handler(req)`），屏蔽原始資料庫錯誤訊息外洩；建立伺服器端黑箱運算基礎 `netlify/functions/_engine/snapshotEngine.mjs` 與 `compute-snapshot.mjs`。

**6. 專案垃圾空間清理與 PWA 瘦身**
- 刪除本機匯出暫存與快取（約 8.8 MB）：`project-bundle.md`、`bundle-core.md`、`bundle-pages.md`、`bundle-components.md`、`dev-dist/`、`.DS_Store`。
- 刪除過時文件（2 份）：`DEBUG_AND_COMPLETION_PLAN.md`、`NEXT_VERSION_SPEC.md`。
- 刪除未引用死碼（4 支）：`RaceDayWarmupCard.jsx`、`AthleteReadinessSummaryCard.jsx`、`WorkoutExerciseListEditor.jsx`、`PreCheckForm.jsx`。
- 移除未用套件：`npm uninstall web-push`（連帶移除 15 個相依套件）。
- 歸檔舊版 SQL（6 支移至 `supabase/archive/`）：`migration_v2.1.sql`、`migration_v2.2.sql`、`migration_v3.0.sql`、`migration_v3.sql`、`migration_v3_algo_and_safety.sql`、`migration_v3_all_in_one.sql`。
- PWA 瘦身：`vite.config.js` 將 `vendor-xlsx-*.js`（424 KB）移出預設 precache，選手手機預快取由 `2,890 KiB` 降至 `2,475 KiB`。
- 驗證結果：全站 **83 個測試檔、629 項測試全部通過**，`npm run build` 成功。

---

## 2026-12-19｜v6.0 全鏈路閉環訓練作業系統（正式上線版）
**1. 三套 WCAG AA/AAA 語意色彩系統與 14 天記憶裝置長效登入**
- 全面重構 `tailwind.config.js`、`src/index.css` 與 `themePalettes.js` 為 RGB CSS 變數架構（分離底色 `--bg-*` 與文字色 `--fg-*`），提供日間紀錄紙（`light`）、夜間暗色（`dark`）與比賽日體育館（`stadium`）三套主題，徹底消除暗色模式淺底白字與低對比問題，並新增 `contrastWcag.test.js` 自動驗算全配對符合 WCAG AA/AAA。
- 登入頁新增預設勾選「在此裝置保持登入 14 天」（滑動續期、操場離線保留憑證不誤踢回登入頁；公用電腦取消勾選則維持短效工作階段與 30 分鐘閒置自動登出）。

**2. 全隊賽季行事曆 × 請假系統閉環（`/coach/calendar` & 選手月曆）**
- 教練端新增「賽季行事曆（`/coach/calendar`）」，支援「月曆總覽」與「32 週大週期戰情甘特圖」切換、新增 A/B/C 級賽事／全隊停練日／移地訓練／隊內測驗／段考週、一鍵直通該週排課，以及匯出 RFC 5545 `.ics` 行事曆。
- 選手端「週課表」分頁新增「本週課表／月曆＆請假」切換，支援線上與離線自助請假。
- 新增 `migration_v6_0_calendar_leave.sql`（`athlete_leave_logs`）：請假自動顯示於教練今日名單、自動從週完成率分母扣除（不誤判執行不足）、自動排除於每晚 20:00 未回報推播；連續病／傷休養 4–6 天與 ≥ 7 天歸隊時，自動依據停練生理學觸發漸進回歸緩衝提醒。

**3. 教練完全掌控的多高峰自訂週期引擎與 B 級賽避峰**
- 新增 `PeriodBlockManagerModal` 與 `customPeriodBlocks.js`：教練可自由設定多段年度週期區塊（`GPP` / `SPP` / `COMP` / `TAPER` / `REC`、組別覆寫、3:1 或 2:1 波浪），支援「從目前已完成的歷史週數接續展開（直接顯示第 X/Y 週，不重設為第 1 週）」與「雙高峰賽季範本」。
- 升級賽季推導與微週期規則：兩場 A 級主賽間隔 ≤ 8–9 週時賽後僅休 1 週即進入專項再銳化（不退回一般準備期 GPP）；當週含 B 級熱身賽時不強制雙週大減量，但自動避開賽前 48–72 小時高強度與最大肌力課表，並同步避開行事曆「停練日」。

**4. 沉浸式「體育場比賽日」與跨日多項目個人時間軸**
- 進入 `/athlete/race` 自動鎖定 `data-theme="stadium"` 夜場體育館視覺，離開自動還原；內建 8 道跑道 LED 秒級倒數計分板、當日 `RACE DAY LIVE` 指揮列與電子檢錄號碼布（含全螢幕亮卡）。
- 新增 `personalRaceTimeline.js`：預設調長大型賽會檢錄提前量（徑賽／接力 45 分、田賽／全能 60 分），支援 20–120 分彈性檢錄快捷鍵、跨日多項目時間軸（含熱身至起賽空窗 > 20 分保溫提示、兼項間隔過短撞場警告與二次神經喚醒）、離線自排賽程，以及完賽一鍵登錄成績直連 PB 與配速重算。

**5. 每日一次 15 秒極簡回報、教練 3 秒代填與隊內實名排行榜**
- 練前／練後問卷合併為每日單次入口（`/athlete/checkin`），同日補改自動以 `daily-{athleteId}-{date}` 覆寫更新不重複累加負荷；頂部常駐 `OfflineSyncBar` 離線待同步狀態條；教練今日名單新增「3 秒代填」。
- 新增 `migration_v6_0_team_bests_real_name.sql`：已登入之隊內成員與教練檢視全隊最佳成績榜（`/athlete/team`）改為實名顯示，未登入外部訪客維持 `REVOKE ALL` 零存取。
- 徹底去識別化前端示範資料（編譯產物 `dist/` 零真實學生姓名與號碼布），並優化 Vite 拆包將主入口 `index.js` 壓降至 `344 kB`（`< 500 kB` 零警告）。

## 2026-12-18｜v5.8 選手端課表秒數／趟休重構、全隊榜與 Web Push ESM 修復
- 修復選手端週課表與今日課表未完整顯示每趟目標秒數、趟數、組休與主觀用力提示的問題（統一由 `AthletePlanBlock` 與 `V2BlockCardList` 渲染 `RestChip` 及缺 PB 引導）。
- 新增選手端「全隊榜（`/athlete/team`）」與「比賽日（`/athlete/race`）」分頁導覽；修復 Netlify Functions `web-push` CommonJS/ESM 相容性導致的 502 錯誤。

## 2026-12-17｜v5.7 熱身課表、負重訓練
**熱身與收操**
- 每份課表可以標「用在哪一段」：熱身、主課、輔助、收操。舊課表沒有標的依內容推，不改存檔。
- 週課表的熱身那一格可以直接選熱身課表；選課畫面依段落分頁，常用的在前。按新增存好後直接放回那一格。
- 內建 5 份熱身、1 份收操。寫過的熱身文字可以一鍵存成課表，原本的文字不變。
- 新的內容類型「熱身／活動動作」：一行一個動作，單位有下、公尺、秒、分；選手手機可以一項一項打勾。
- 計算：熱身跑的距離算進跑量；熱身不再被當成技術課或跳躍課，也不影響前後課的間隔。
**負重與阻力**
- 跑步可以加拉雪橇、推雪橇、負重背心、扛沙袋、阻力傘、彈力繩、上坡。重量用公斤或體重百分比，選手看到自己的公斤數；沒有體重資料就只顯示百分比。
- 複合課每一段可以各自負重，例如雪橇接空手衝刺。
- 重量訓練多了「公尺」和「% 體重」。動作庫新增負重移動 10 個、熱身與活動度 19 個動作。
- 負重跑不再換算平地秒數；短的負重衝刺算高強度課。跟腱、小腿前側、膝蓋、腳踝不適時會提醒。

## 2026-12-17｜v5.6 助跑距離與角度、跳高起跳
**跳高助跑更自動**
- 打開選手就直接顯示助跑距離和角度，用檔案的身高、性別計算；身高更新後自動重算並提醒。
- 三種量法：距離＋角度、兩條皮尺（不用量角器）、直角。
- 可再填一個數字「直線跑 9（11）步的總長」，改用他自己的步長。
- 新增跳高選手一覽，一次看到每個人的距離和角度。
**跳高起跳**
- 技術分析新增「起跳訓練」：四個階段、六個重點、8 個動作、錯誤對照、不同時期、測驗、參考資料。
- 動作庫新增走步放腳、墊步提膝定格、3 步直線起跳、低箱彈跳；課表庫新增 H10、H11、H12。J01–J16 和教練改過的課表不變。

## 2026-12-17｜v5.5 跳高 9 步、11 步的標記與節奏
- 「助跑丈量」改成「步點與節奏」：選 9 或 11 步、填身高（會自動帶入），直接給入彎點和起跑點，不用量每一步。跑完照落點用加減鍵微調，標記自動重算。
- 新增節奏播放：有聲音、畫面同步亮起第幾步，慢／中／快三種；最後三步「噠—噠噠」。選手手機首頁也能聽。
- 原本用腳印細算的工具收到最下面的「進階」，已存的數字保留。
- 訓練步驟改成配合 9／11 步：5 步 → 7 步 → 9 步 → 11 步；新增六個重點、不同時期的安排、起跳腳方向提醒。
- 動作庫新增 1-3-5 步節奏起跳、7 步助跑過桿、低重心弓步慢走、弧線快跑；課表庫新增 H09。

## 2026-12-17｜v5.4 跳高助跑：丈量計算、訓練步驟
**技術分析 → 跳高弧線助跑**
- 新增「助跑丈量」：填選手自己的腳印，算出入彎點、起跑點、方向標記，附俯視圖，左右腳起跳都可以。公式參考澳洲田協助跑計算機，從近端立柱量。缺資料只提示缺什麼，不代填。
- 顯示量錯會差多少、可用速度核對半徑；試跑 5 趟可記錄落點與秒數，判斷有沒有過關。
- 新增「訓練步驟」：四個階段與過關標準、7 個動作的做法、口令、常見錯誤、退階、錯誤對照、參考資料。
- 原本依目標高度查的表移到「高度參考表」，內容不變，加註沒有出處。
**修正**
- 跳高示意圖方向畫錯：直線助跑應該垂直橫桿，「外」平行橫桿、「後」垂直橫桿。
**動作與課表**
- 動作庫新增三步節奏跑跳、蛇形跑、直線轉弧線、5 步弧線跑過、5 步弧線輕跳；課表庫新增 H07、H08。J01–J16 和教練改過的課表不變。

## 2026-12-17｜v5.3 先看全隊，點一位選手才進個人
- 課表庫一打開就是全部課表，上面用組別分頁切換；分類、階段收進「更多篩選」。要看某個人的秒數，再選「換算成誰的秒數」。
- 選手監控、訓練分析先顯示全隊或一組，點名字才進個人頁；個人頁可以換上一位、下一位，按返回就回到全隊。
- 左側選手清單、找選手、今日名單點名字，都會打開那位選手的個人頁。
- 沒有在看某一位選手時，最上面改顯示頁名，不再固定顯示一位選手。
- 從全部課表指派時，不會預先勾選任何人，要自己選課表或選手才能送出。

## 2026-12-17｜v5.2.1 課表分頁寫對象、側欄依功能分線
- 週課表分頁改顯示名字（3 人以內）或組別；同組有兩份時補上項目。原本的課表名稱不變，在下面的名稱欄。
- 左側功能選單維持一排兩個，依「今天、排課、選手與測驗、賽事與資料、系統」分線並標名稱。
- 週課表標題字放大。

## 2026-12-17｜v5.2 課表編輯視窗重做、開課進度、操作教學
- 課表編輯視窗改成和週課表同一套：左側固定選單（加內容、設定、預覽），右側一段一行，點開才編輯；手機用底部工具列。右下不再有大片空白。
- 欄位改成固定、好點的大小；組數、趟數、休息、強度不再忽寬忽窄。
- 全站數字欄位：清空重打時前面不會再多一個 0，點進去會自動全選。
- 選手面板：組別、項目改成可多選的下拉選單，一次看得到更多人。左側功能選單改兩欄、篩選改下拉，選手清單不用一直滑。
- 週課表上方新增「開課進度」：各組已發布人數、這份課表走到第幾步、每天主課分鐘數、往後三週。
- 週課表旁新增「教學」，一步一步圈出畫面位置。
- 名稱可以不填，會用內容當名稱；還沒選主課的時段不再顯示成收操。

## 2026-12-17｜v5.1 排課頁重新設計、可以直接按的建議
**修正**
- 按「建立新課表」後週期化選單收合、建議欄消失：改版後選單固定在旁邊，不會因為換課表而消失。
- 換課表、換週、離開頁面時，還沒發布的修改會不見：現在自動留在這台裝置，回來可以繼續。只存選手代號，不存姓名。
- 已發布的舊課表沒有週期設定時，改用它當時標的階段來判斷。

**排課頁**
- 一週七天一次看完，點一堂就在原地換課、改內容、移到別天。
- 電腦左側固定選單（選手、週期、建議），「自動排」和「發布」一直看得到；手機改成底部工具列。
- 新增復原；可依項目勾選手；一份課表混了不同項目時，可以一鍵只留主要項目。
- 週課表頁不再顯示單一選手的狀態列。

**建議（period-1.1）**
- 提醒直接附解法，按「照這樣改」就會套用；先換時間，再換內容，最後才拿掉。
- 「接下來可以排」：看空著的時段和還差的能力，一堂一堂建議。
- 換課時也比對課表庫裡的課；缺 PB 的選手會列出來。
- 重訓分初學與有基礎，預設依年級。

設定存在 app_config 的 period_settings，不需要資料庫遷移，已存的課表不會改動。

## 2026-12-16｜v5.0.1 用語改白話
- 內建課表的「練什麼、怎麼做、容易犯的錯」和部分課名改寫；指標手冊、各頁標題與提示、分析建議一併改白話，英文標頭改中文。
- 只在顯示時替換：雲端文字與出廠內容完全相同才換，教練改過或自建的課表照原文顯示。組數、距離、強度、休息、動作都不變，資料庫沒有寫入。
- 課表編輯器不再自動填入空泛的說明；沒寫說明就不顯示。

## 2026-12-16｜v5.0 週期化排課、動作庫、短跑與跳部課表
**週期化排課（period-1.0）**
- 週課表新增「週期化排課」：依賽程判斷階段，給各項目的訓練比重，選好時段後產生整週初版。
- 教練改過的時段自動固定，重排時保留。左側（手機在底部）即時顯示本週進度、要注意的事，以及每個時段最多三種替代內容。
- 比重表、預設時段、每週硬課上限都可以在系統內調整並存成預設。
- 下一週會參考前幾週課表與練後回報：沒排到的補上、完成率低時不加量、跨週也檢查間隔。
- 賽前減量由 4 週改為 2 週（中長跑約 1 週），比賽週不排肌力與跳躍。

**動作庫**
- J01–J13 裡成組的肌力、核心、跳躍內容拆成單一動作，可自由組合，也能新增自己的動作。原課表不變，拆解版以「（單一動作版）」另外新增。
- 週課表項目新增「自由組合」：跑步、肌力、跳躍、技術可放在同一堂，並能存成課表。

**新課表 32 份**：短跑、200m、400m、跳遠、跳高、基礎肌力與跳躍，附文獻出處。已有的課表不會被覆蓋；「同步跳部課表」也改成只補缺少的。

設定存在 app_config 的 period_settings，不需要資料庫遷移。

## 2026-12-16｜v4.7 上一堂反應開始計分（試行）
- 狀態分的「上一堂反應」接上練後回報：完成率與強度落差，取 4 天內最近一堂。配分不變（readiness-1.2）。

## 2026-12-16｜v4.6 今日狀態分 readiness-1.2（試行）
- 以練前狀態為主：練前 80 分（疲勞 24、痠痛 22、睡眠 21、壓力 13），上一堂反應 20 分（強度落差 10、完成率 8、後段變慢 2），合計 100。
- 上一堂不理想時只提醒教練，不再另外壓低分數上限。
- 手錶（HRV、安靜心率）移出分數，在分數下方單獨顯示「低於／高於平常」或「在平常範圍」；HRV 異常升高也會標示。
- 只有練前問卷時，填滿 14 天信心可到「中」；「高」仍需要上一堂資料。

## 2026-12-16｜v4.5 練前問卷與今日狀態分 readiness-1.1（試行）
**練前問卷**
- 選手首頁新增「先填練前問卷」：疲勞、痠痛、睡眠、壓力四題、疼痛題與昨晚睡眠時數，熱身前約 30 秒。練後回報不再重問這四題。
- 同一天練前、練後合併成一列：四題以練前為準，任一次勾選的身體警訊都會保留。沒網路時暫存並自動補送。
- 教練名單分開顯示「練前」「練後」是否已填。

**今日狀態分（試行，只給教練對照，不影響建議與課表）**
- 只用練前問卷計分；個人平常值也只看練前問卷，從 0 天重新累積。
- 近 7 天負荷不再計分，只在名單顯示。
- 小腿前側、足踝、腳跟、前掌、髖、骨盆、下背疼痛不論幾分都不給分，先由教練或防護員確認。
- 某一題差 1 級就會改變是否減量時，標示「臨界，請確認」。只有問卷、沒有上一堂資料時，不直接建議減量。
- 教練端「名詞說明」有完整評分標準，並列出哪些有研究依據、哪些沒有。選手端不顯示。

不需要資料庫遷移。測試增為 409 項。

## 2026-12-16｜複合課表判讀與各項目參考指標（session-1.1）
- **複合／變速／金字塔**：改成逐段設定長度（公尺、秒、分）、強度與休息；可用文字建立，例如「3×(300m+200m) 休60秒 組休5分」。看不懂的文字不猜。
- **判讀看整組結構**：每段各自判讀並合計總量，列出主要與次要內容；段間休息 45 秒以內或慢跑視為連續一趟。教練自己設定休息時，也用實際休息判斷（同配速，長休練速度、短休練耐受）。
- **多區塊課表**：跑步加重訓、跳躍時列出全部內容，恢復時間取最長，並提醒順序與間隔。
- **各項目參考指標**：100m 到 5000m、跨欄、跳部各有重點課與該看的數據；課表編輯會顯示這堂課對哪些項目是重點。
- **計算修正**：分鐘制課表（如 4×4 分）在積木畫面不再變成 400m；多區塊課表的跑量與時間逐段相加，不只算第一段；疲勞日減量在 LINE、課表與預定趟數使用同一算法；改過內容後不再沿用舊的結構摘要。
- 分段課的每段目標秒數會顯示在週課表、選手端、場邊總表與 LINE。只有文字描述的舊複合課不顯示目標，重新轉成分段即可。
- 以文獻典型課表 14 份與內建課表 21 份驗算判讀。不需要新的資料庫遷移。

## 2026-12-16｜課表自動判讀、恢復建議與預定趟數（session-1.0）
- **自動判讀**：依距離、強度、趟數判斷在練什麼（起跑加速、乳酸生成、最大攝氧量等 11 類），帶入趟休、組休、預期強度、負荷等級與下次高強度課間隔。教練改過的欄位以教練為準，可改回自動。
- **跑的距離可以和 PB 不同**：例如 200m 用 400m PB 的 95%，會顯示約是 200m 最佳的幾 %；比選手自己的最佳還快時列出名字。
- **週課表自訂文字**：可設定跑步配速，含 PB 百分比；秒數帶到選手端、LINE 與場邊總表。
- **預定趟數與預期強度**：自動取自課表，週課表可改。選手練後選填完成趟數與原因，存為當下快照。
- **短跑**：新課表預設用 PB；80m 以內不以平均速度換算秒數，改看「比當天最快慢 3% 就停」；週課表與文字改顯示單趟與速度，不顯示每公里配速。
- **週課表提醒**：依每堂課建議的時數檢查間隔，不只看連續兩天。
- 名詞說明（教練端）新增完整規則與文獻。
- 需要資料庫遷移：`migration_v4_11_session_result.sql`（新增一個可為空的欄位；未執行時回報仍可送出，只是不存趟數）。

## 2026-12-16｜課表強度可用 PB 百分比
- 課表編輯的「強度基準」新增 100m 到 5000m 的 PB，以及「各自主項 PB」。
- 百分比指速度：目標秒數 = PB 換算到單趟距離 ÷ 百分比。目標會帶到週課表、場邊總表、LINE 文字與選手端。
- 沒有 PB 或格式有誤時顯示原因，不用其他距離推估；編輯時會列出缺 PB 的選手。
- 100m、200m PB 九成以上視為高速衝刺，沿用原有的腿後肌與釘鞋保護規則。

## 2026-12-16｜v4.4 資料可信度與疼痛提醒修正
**資料修正**
- **未知就是未知（U1）**：沒回報的強度、痠痛不再補 4 分與 1 分；手錶同步與 CSV 匯入不再用心率推估強度。空值寫回資料庫時不再變成 0。重新同步手錶不會洗掉選手填過的強度。
- **強度涵蓋率（U2）**：近 28 天有回報強度的課次不到 70%，負荷變化顯示「—」並說明缺幾堂。只有手錶同步不再算「已回報」。
- **同一堂課只算一次（U3）**：同一天的手錶紀錄與選手回報在計算時合併（含手錶分段記錄）；資料庫保留兩筆原始紀錄。
- **完成紀錄加週次（U5）**：上週完成不會再顯示成本週完成。
- **離線佇列（U6）**：補送期間新增的回報不會遺失；同一筆不會送兩次；身體警訊送失敗會保留重試。
- **身體警訊送到教練端**：選手勾選的警訊（夜間痛、單點骨痛等）原本只寫入 `daily_redflag_logs`，教練端沒有讀取；現在會顯示「停止跑跳，轉介防護員」，保留到下一次沒有警訊的回報，最長 7 天。
- 沒有近期資料的選手，舊準備度不再顯示 100，改顯示「—」，也不列入全隊平均。
- 預設讀取範圍由 30 天改為 60 天，個人基線才湊得滿 28 個回報日。

**疼痛併入今日建議**
- 選手回報的痛點原本不影響教練名單的「今日建議」。現在：小腿前側、足踝、髖、骨盆、下背等骨骼壓力傷害可能發生的部位，不論幾分都顯示「先暫停跑跳，請確認骨痛」；其他部位 4 分以上改替代課表，1–3 分留意。部位清單為保守起始值，待教練與防護員審核。

不需要資料庫遷移。測試由 339 項增為 364 項。

## 2026-12-15｜v4.3 全能計分與「技術分析」
- 「步點計算」改名為 **技術分析**，新增第 5 個分頁 **全能計分換算**：國男五項、國女五項、高女七項、高男十項。
- 項目順序、兩日分配、器材與欄高依 113 年全中運田徑技術手冊；分數依 World Athletics 全能計分表（17 個項目以官方 1000 分成績驗算）。
- 三種模式：成績計分（兩日小計、總分、與目標差距、進步一單位約多幾分、最划算的進步項目、LINE 戰報）、目標配分反推（平均分配或依目前強弱項分配，算出每項最低需要的成績）、分數換算表（可下載 CSV，含每 1 分完整表）。
- 支援手計時（未滿 400m +0.24 秒、400m +0.14 秒）；可一鍵帶入選手個人最佳；輸入會記在這台裝置。
- 安全：正式資料庫 Garmin 金鑰設定／清除函式改為只允許後端呼叫（migration v4_10）。

## 2026-12-15｜v4.2 運動科學修正與 20 秒回報（先於測試站 mdjh-staging 試用後上線）
依〈運動科學批判審查〉與兩份外部回饋完成：
- **HRV（A5）**：改用 ln(rMSSD) 的 7 日平均對比個人範圍；個人基線需 ≥ 14 筆、近 7 天需 ≥ 3 筆，否則顯示「建立中／資料不足」，不再用 70／10 ms 的預設基線。
- **RHR（A3）**：沒有實測基線時，用近 14 筆晨測中位數（需 ≥ 7 筆），不再拿 52／54 bpm 預設值比較。
- **負荷模型（A3）**：PMC 從 0 起算並改為逐日衰減（休息日也會衰減）；未滿 28 天標示「建立期」，不判讀負荷變化與 TSB。
- **ACWR 用語（A1）**：改稱「近期負荷變化」，移除「高受傷風險」等字眼。
- **Hooper（B1）**：缺題不再補 2 分或 1 分，依已填題目換算並標示；全空顯示「未填」。
- **生長發育（C3）**：生長速率需間隔 ≥ 90 天；成熟偏移顯示 ±0.5 年誤差，區間涵蓋高峰期時保守處理。
- **寫入失敗提示（F2）**：賽事成績新增／匯入／刪除寫入雲端失敗時明確提示。
- **數位分身（飛躍一，架設但關閉）**：`src/engine/twin/`，含 MAS 貝氏連續估計（含間歇課閉環與異常值排除）、個人化疲勞與適應模型擬合與課表試算；開關 `app_config.feature_flags.digital_twin` 預設關閉，未接任何畫面。
- 含先前保留的 PR #6（登入逾時後名單只剩快取）。

**第二輪（依兩份外部回饋與 20 項查證）**
- 刪除 Banister 劑量反應模型，數位分身降級為「輕量 MAS 建議」（D1，仍關閉）。
- **寫入失敗全面提示（F2／#20）**：約 45 處 `.catch(() => {})` 改為彙整提示；紅旗、黃旗、未簽同意書被拒都會告知；新增測試禁止再出現未註明原因的靜默吞錯。
- **單一負荷真相（A2／A4）**：sRPE 為主軌；「近期負荷變化」統一採日曆天 EWMA 7/28（原本只算有紀錄的日子）。
- **每天一個行動建議（E1／B3）**：轉介／改替代課表／減量／留意／請先回報／照課表，附 1–2 個主因與資料可信度；用在教練名單、頂欄與選手首頁。
- **規則版閉環處方（#11／G2／D2）**：依部位調整（腿後肌封頂 85% 極速、脛骨改水中跑或腳踏車等）、傷後回歸 5 階段閘門、考試週總量 -30%（系統設定可登錄段考／會考）。
- **20 秒回報（G1）**：「照課表完成」一鍵帶入時間（需選手主動按）、送出後即時回饋卡、教練端收操回報 QR code。
- **短跑（#5）**：≤300m 區段顯示單趟秒數與 m/s；**技術步點（#13）**帶入場邊總表與 LINE 文字。

---

## 2026-12-15｜v4.1.1 複查修正（過期登入、錯誤提示、拆檔）
- **過期選手登入**：本機留有選手編號但雲端登入憑證已失效時，自動清除舊編號並回到登入頁，不再顯示「permission denied for table athlete_gear」。
- **鞋款卡片**：讀取失敗時改顯示中文提示，不再把資料庫原始錯誤給選手看。
- **選手自填 HRV／心跳／睡眠**：寫入失敗時明確提示（原本會靜默失敗）。
- **拆檔**：`useCompetitionResults.js` 由 382 行降至 323 行，PB 與去重邏輯移到 `features/results/competitionRecordModel.js` 並補測試。
- **CI**：Node 版本改為 24，與 Netlify 一致。

---

## 2026-12-15｜v4.1 系統設定第 1–2 輪（S7 / S7b）＋ 登入跳轉修正 ＋ CI 與專案文件
- **系統設定第 1 輪（PR #3）**：全站統一台北時間顯示、資安稽核日誌顯示選手姓名、全站字體大小切換。
- **系統設定第 2 輪（PR #4）**：新增自訂人員角色模板（`staff_role_templates`、`supabase/migration_v4_08_staff_role_templates.sql`）與選手端文字編輯頁（`/coach/athlete-copy`）。
- **登入跳轉競態修正**：修正 `AuthContext` 於 `onAuthStateChange` 期間因 RPC 鎖競爭誤清 Session 及 `LoginPage` 阻塞跳轉之問題；新增已登入自動導向守衛。
- **教練端傷病監控整合痛點與鞋款**：[GearInjuryPanel.jsx](src/components/monitor/GearInjuryPanel.jsx) 與 [AthletePainHistoryCard.jsx](src/components/monitor/AthletePainHistoryCard.jsx) 正式串接選手近 14 天 `athlete_pain_logs`（顯示留意理由與三天惡化警示）及 `athlete_gear`（自動由訓練紀錄加總里程，支援教練端退役／復用／刪除）。
- **選手端生理快照與穿戴開關安全寫入**：新增 `supabase/migration_v4_09_athlete_self_wellness.sql`（`athlete_update_self_wellness` 限權 `SECURITY DEFINER` RPC），讓選手回報之 HRV／靜息心率／睡眠可安全落庫；`useTeamCrud` 依角色避免選手端對 `athletes` 表發出無效 `upsert`。
- **大型模組拆分與工程清理**：將 `useAthleteCheckins.js` 拆出純函式 `checkinPayloadBuilder.js`（降至 206 行），將 `TeamDataContext.jsx` 賽事成績模組抽離至 `useCompetitionResults.js`（縮減近 380 行）；撰寫完整 `README.md`、新增 GitHub Actions CI（`.github/workflows/ci.yml`）、移出 `project-bundle.md` 追蹤並清理過時本機分支。

---

## 2026-12-15｜v4.1 Sprint 5 選手自助補充（痛點紀錄・個人鞋款）＋ 回報寫入路徑修正
- **痛點紀錄改為逐筆記錄**：回報「有不適」後，可選部位（下肢 14 處、軀幹與上肢 6 處）、哪一側、痛的感覺（可複選）、痛到幾分（0–10）、什麼時候痛（活動中／活動後／隔天早上／夜間／休息時）；一天最多 12 筆，可撤回。
- **部位可自行新增**：選「其他（自行輸入）」即可輸入任何部位名稱，不必等教練。
- **鞋款可就地新增**：回報頁的鞋款選單與首頁「我的鞋款」卡都能直接新增（名稱、種類、建議壽命），新增後自動選取。
- **鞋款里程改由訓練紀錄加總**，不再存一個可能失真的計數器。
- **新資料表 `athlete_pain_logs`、`athlete_gear`**（`supabase/migration_v4_06_athlete_self_service.sql`）：冪等寫法；沿用既有 RLS 規則（選手需已登錄同意書）；痛點只能撤回、不能改寫內容。
- **修正回報寫入路徑**：選手身分不再 upsert `athletes` 列（RLS 會擋下，且會造成訓練紀錄重複寫入）；回報 external_id 以回報 id 作為唯一鍵，離線重送不再多寫一筆。痛點寫入失敗時，整份回報不送出，避免「回報成功、痛點消失」。
- **今天頁納入痛點**：痛點符合教練留意條件（痛感 7 分以上；中等以上的刺痛、麻或灼熱；中等以上的夜間痛或隔天早上仍痛）時列入「需要留意」，KPI 與名單數字一致。門檻為訓練調整用的經驗值，待專業人員審核。
- **已知未處理**：`athletes` 列上的 HRV、睡眠、穿戴開關等欄位，選手身分仍無法寫入（見評估文件）；教練端「傷病監控」面板尚未顯示選手自建的鞋款與痛點；`TeamDataContext.jsx`、`useAthleteCheckins.js` 仍超過 350 行，待另開 Sprint 拆分。

---

## 2026-12-15｜v4.1 S6 資料正確性：移除假基準、台北日期、Hooper 不補值、文字還原
- **生理基準不再補假值**：未測的 MAS／MSS 不再以 3000m 12:00（720 秒）與 30m 飛躍 3.8／4.2 秒代替；MSS 低於 MAS 時不再靜默改寫為 MAS+0.5，改標「需重測」。新增 [baselineStatus.js](src/engine/core/baselineStatus.js)。
- **未測不出配速**：每種配速模式只檢查自己需要的基準（%MAS 需要 MAS；%MSS 需要 MSS；%ASR 兩者都要；800／1500 目標配速需要目標成績或 MAS）。缺少時所有秒數與配速顯示「待測」，週跑量估算標記 `volumePending`，不再出現 NaN。
- **資料庫讀寫**：讀取不再把 NULL 補成 720／3.8／4.2；寫入時未測欄位不送出。新增 [migration_v4_07_baseline_nullable.sql](supabase/migration_v4_07_baseline_nullable.sql)（允許 NULL、移除預設值，不改資料）與手動檢查腳本 [s6_review_default_baselines.sql](supabase/manual/s6_review_default_baselines.sql)（備份、預覽、教練確認後才清除）。
- **台北日期**：修正週合規率在台北時區少算週日（[analyticsEngine.js](src/engine/analyticsEngine.js)）、賽季週期在週一 00:00–08:00 取到上週（[seasonEngine.js](src/engine/seasonEngine.js)）、全隊紀錄回溯起點（[supabaseClient.js](src/services/supabaseClient.js)）。新增 `addDaysToDateKey`。熱力圖與完訓查詢原本就以 UTC 一致運算，維持不變。
- **Hooper 不補值**：回報的黃燈判定只看當次完整填寫的四題，不再以 2 或前一次的答案補缺項（[checkinTriage.js](src/features/checkin/checkinTriage.js)）。
- **`custom_labels` 還原預設真的清空**：合併邏輯抽出為 [appConfigMerge.js](src/utils/appConfigMerge.js)，`custom_labels` 改為整份取代。
- **測試**：40 個檔案、190 項測試全部通過（原 36／168）；日期測試在舊程式上會失敗（已驗證）。

---

## 2026-12-14｜116 全中錦標準與年度／隊史紀錄牆 ＋ 台北盃批次成績匯入
- **116 全中錦參賽標準與紀錄牆升級**：更新 116 全中錦標準，將 PB 牆升級為年度最佳與隊史紀錄牆。
- **台北盃成績單批次貼上匯入**：支援直接貼上大會成績文字批次解析（含接力與風速欄位），自動歸類組別並入庫。

---

## 2026-12-14｜v4.6 積木式課表編輯器與 1RM 換算表 ＋ Garmin / 登入修復
- **v4.6 模組化積木課表**：升級主課表為積木段落編輯器，並內建肌力 1RM 換算表。
- **認證與 Garmin 同步修復**：修正 `auth-coach` / `auth-athlete` / `manage-coaches` 改用 Node 端 `bcryptjs` 驗證、`sync-garmin` PostgREST 例外與側邊欄重疊。

---

## 2026-12-14｜v4.5 比賽日與出賽名單管理模組
- **教練端出賽名單與賽務工具**：出賽總表、Excel 雙模式匯入與範本下載（`.xlsx`）、場次檢錄與熱身設定、預賽拉人進決賽、大會延誤一鍵順延、全隊時間軸、公假與 LINE 通知複製（`supabase/migration_v4_05_race_day.sql`）。
- **選手端個人比賽通知單**：接回 `AthleteTodayPage`，支援檢錄自動換算微調、自由排熱身與慣用範本、裝備打勾清單、複製給家長與離線快取。

---

## 2026-12-14｜v4.0.2 修正本機開發預覽（`npm run dev`）無法登入問題
- **根因修正**：本機執行 `npm run dev`（Vite 開發伺服器）時不會同時啟動 Netlify Functions，導致前端呼叫 `/api/auth-coach` 與 `/api/auth-athlete` 收到 `404` 或 SPA `text/html` 回應，原先僅對 `503` 降級的邏輯未觸發而判定登入失敗。
- **更新 [supabaseClient.js](src/services/supabaseClient.js) 與 [athletePinService.js](src/services/athletePinService.js)**：
  - 偵測到 `/api/*` 回傳 `404` 或非 JSON 回應時，自動改走雲端 Supabase RPC（`verify_coach_login` / `verify_athlete_pin` / `set_athlete_pin`）驗證。
  - 若於 `localhost` / `127.0.0.1` 開發模式（`import.meta.env.DEV`）且後端與舊 RPC 皆不可用，提供本機預覽登入通道（教練預設 `mdjh / mdjh`、選手直接點選預覽），且正式建置（`npm run build`）會透過 Dead-Code Elimination 自動完全移除此開發分支，不影響正式站零信任防護。

---

## 2026-12-11｜v4.0.1 選手首次免開通碼直設 PIN ＋ 全站過多英文裝飾標語中文化精簡
- **移除「6 碼一次性開通碼」，改由選手首次登入直接自訂個人 PIN 碼**：
  - 更新 `netlify/functions/auth-athlete.mjs`、`src/services/athletePinService.js`、`src/contexts/AuthContext.jsx` 與 `src/pages/LoginPage.jsx`：未設定 PIN 的選手首次點選自己名字後，不需先向教練領取 6 碼開通碼，可直接設定並確認 4～6 位數字 PIN 碼即完成登入與原生 JWT 簽發（已設過 PIN 者仍受後端保護不可覆寫，忘記時可由教練於後台清除重設）。
  - 精簡 `src/components/ConsentStatusModal.jsx`、`src/components/AthleteModal.jsx`、`src/layouts/CoachLayout.jsx` 與 `src/pages/coach/StaffManagementPanel.jsx`，移除開通碼產生區塊，保留「清除舊 PIN 並強制踢出所有連線」功能。
- **清除全站不知所云的英文裝飾標語，全面改為自然清楚的繁體中文**：
  - 移除登入頁 `ZERO-TRUST v4.0`、`400M STANDARD TRACK // SELECT LANE & IDENTITY`、`STAGGER START`、`FIRST-TIME CLAIM // 24H TOKEN` 等裝飾字樣，改為「明德田徑隊訓練系統」、「雲端資料庫已連線」、「首次登入設定個人 PIN」。
  - 同步整理全站 14 個頁面與共用元件（`TrackPrimitives.jsx`、`AthleteQuickCheckinPage.jsx`、`AthleteTodayPage.jsx`、`CoachWebSettingsPage.jsx`、`TeamOverviewPage.jsx`、`WorkoutManagerPage.jsx`、`BatchTestingPage.jsx`、`TechnicalTrainingPage.jsx`、`CompetitionResultsPage.jsx`、`MetricsDashboard.jsx`、`MetricsGlossary.jsx`、`LegalPage.jsx`、`ConsentStatusModal.jsx`、`CoachLayout.jsx`、`StaffManagementPanel.jsx`、`App.jsx`）之頁首副標與標籤。

---

## 2026-12-09｜v4.0 零信任資安與台灣法規合規全面升級（MDJH-SEC-DEV-v4.0）
- **1. 教練與防護員分權管理（保留 `mdjh` 最高總管模式）**：
  - 建立 `coach_accounts` 資料表（`super_admin` / `coach` / `physio`、`allowed_group_ids` 組別邊界、5 項細部權限 `permissions` JSONB 與 `must_change_password` 首次強制改密旗標），徹底淘汰舊版 `app_config.coach_auth` 與前端 `FALLBACK_CRED_DIGEST`。
  - 新增後端端點 `netlify/functions/auth-coach.mjs`（bcrypt 雜湊驗證、雙桶防暴破鎖定 15 分鐘、影子帳號簽發原生 Supabase Auth JWT、強制 `>=10` 碼英數混合強密碼規則）與 `netlify/functions/manage-coaches.mjs`（新增帳號配發 10 碼臨時密碼、權限／組別調整、停權即刻 `signOut(..., 'global')` 踢出、重設密碼與解鎖）。
  - 新增 `src/pages/coach/StaffManagementPanel.jsx` 並掛載於設定頁，供 `mdjh` 總管一站管理分組教練與運動防護員，並即時查閱最近 100 筆不可竄改資安稽核日誌。
- **2. 選手低摩擦真認證、脫敏登入名單與 6 碼一次性開通碼**：
  - 未登入 `/login` 頁全面改由 `get_login_roster()` RPC 供應脫敏名單（僅回傳遮罩姓名如 `王○明`、組別、`has_pin`、`has_consent`），杜絕未授權 `anon` 直接 `SELECT` 全隊個資與訓練日誌。
  - 新增 `netlify/functions/auth-athlete.mjs` 與升級 `src/pages/LoginPage.jsx`：未開通選手須輸入教練配發之 24 小時有效 **6 碼一次性開通碼**（`athlete_claim_tokens` SHA-256 雜湊比對）並自訂 4～6 碼 PIN，驗證通過後簽發原生 Supabase Auth JWT（`app_metadata: { app_role: 'athlete', athlete_id }`）。
- **3. PostgreSQL `FORCE ROW LEVEL SECURITY` 兩階段零停機遷移腳本**：
  - 新增 `supabase/migration_v4_01_security_core.sql`（建立 `coach_accounts`、`consent_logs`、`athlete_claim_tokens`、`auth_rate_limits`、Append-Only `security_audit_logs` 防竄改 Trigger、加密欄位與內部驗證 RPC）與 `supabase/migration_v4_02_rls_lockdown.sql`（撤銷 `anon` 全表權限、刪除舊版無保護 RPC、全表 20 張業務表啟用 `FORCE ROW LEVEL SECURITY` 與總管／分組教練／防護員／選手本人／家長同意書閘門策略）。
- **4. 後端 API 統一驗票與 AES-256-GCM 金鑰加密保險箱**：
  - 新增 `netlify/functions/_lib/verifyCaller.mjs` 與 `netlify/functions/_lib/cryptoBox.mjs`（Node 原生 `aes-256-gcm` 加解密與 HMAC-SHA256 衍生）及一次性舊金鑰遷移工具 `scripts/encrypt-legacy-secrets.mjs`。
  - 新增 `netlify/functions/athlete-secrets.mjs`，並強化 `sync-garmin.mjs`、`recalc-pmc.mjs`、`scheduled-garmin-sync.mjs`：所有敏感 API 未帶有效 Bearer JWT 一律回傳 `HTTP 401`；穿戴金鑰全面以 AES-256-GCM 密文落庫並自動清除 `telemetry.intervalsApiKey` 明文，且強制雙重檢核家長同意書 `allow_wearable_sync` 與選手主動 Opt-in `wearable_sync_enabled`。
- **5. 台灣個資法／民法未成年同意權／非醫療界線合規與離隊處置**：
  - 新增 `src/constants/legalTexts.js` 與公開免登入法規頁 `src/pages/LegalPage.jsx`（`/legal`，含〈個人資料蒐集告知事項 2026.12-v1〉與可直接 A4 列印之〈紙本法定代理人同意書〉）；全站掃描清零醫療診斷／骨折／OSD-Sever's／處方／病歷字眼，並於雙端頁尾與紅旗卡附上固定非醫療轉介聲明。
  - 新增 `src/components/ConsentStatusModal.jsx` 與 `netlify/functions/athlete-lifecycle.mjs`：支援教練登錄／撤回紙本家長同意書（未登錄者於 `AthleteQuickCheckinPage.jsx` 與資料庫 RLS 自動鎖定生理回報寫入）、配發 6 碼開通碼、重設 PIN 並踢出舊連線、當事人完整 JSON 可攜匯出、畢業去識別化統計封存（`anonymize`）與完整硬刪除（`hard_delete`）。
- **6. 傳輸安全標頭、30 分鐘閒置登出與 PWA 填表防遺失**：
  - 更新 `netlify.toml` 部署 HSTS、嚴格 CSP、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy` 與 `Permissions-Policy`。
  - 新增 `src/hooks/useIdleLogout.js`（教練／防護員閒置 30 分鐘自動登出並完整清理 JWT Session、`localStorage`、`sessionStorage`、離線佇列與應用快取）；升級 `src/main.jsx` 於表單編輯期間（`__MDJH_FORM_DIRTY__`）暫緩 SW 自動重整並顯示安全更新提示條。
- **7. 自動化資安測試與正式站部署**：
  - 新增 `src/engine/__tests__/securityRls.test.js`（覆蓋 AES-256-GCM 加解密與竄改攔截、強密碼規則、全敏感端點無 Token `401` 攔截、總管／分組教練／防護員／選手本人權限隔離、法規字眼與機密變數零洩漏靜態掃描）；全站 **22 支測試檔／111 項測試 100% 通過**，`npm audit --omit=dev` **0 漏洞**。
  - 已於 Netlify 自動寫入 `COACH_AUTH_PEPPER`、`ATHLETE_AUTH_PEPPER`、`SECRETS_ENCRYPTION_KEY_V1`、`AUDIT_IP_SALT` 四組 64-hex 後端密鑰並正式部署至 https://chiachengtrainingplan.netlify.app/（Deploy ID：`6b18f26a222e5a50b4e1ea79`）。

---

## 2026-12-09｜v3.3.1 iOS 全螢幕 PWA 上下介面遮蔽修正（狀態列安全區下推・選手 5 分頁頂置・底部浮水印緩衝）
- **共用底層安全區與動態視窗高度（`index.html`、`src/index.css`）**：
  - 確認 `index.html` 開通 `viewport-fit=cover`、`theme-color="#111110"`、`apple-mobile-web-app-capable="yes"` 與 `apple-mobile-web-app-status-bar-style="black-translucent"`。
  - `src/index.css` 實作三大安全區公用樣式：`.safe-top`（`calc(env(safe-area-inset-top, 0px) + 0.625rem)`，深色底直達上緣、文字與按鈕避開時間／電量狀態列）、`.safe-bottom`（`calc(env(safe-area-inset-bottom, 0px) + 0.625rem)`，避開底部 Home Indicator 黑條）、`.safe-main-pb`（`calc(6rem + env(safe-area-inset-bottom, 0px))`，主內容捲動到底預留充足緩衝以閃開右下角 `Powered by Netlify` 標籤），桌機瀏覽器自動退回 `0px` 不增加多餘空白。
  - 全站外層容器（`CoachLayout.jsx`、`AthleteLayout.jsx`、`LoginPage.jsx`）統一由 `100vh` 升級為 `100dvh`，解決 iOS 工具列伸縮裁切。
- **選手端導覽重構（`src/layouts/AthleteLayout.jsx`）**：
  - 拆除原先被底部黑條與右下角 Netlify 標籤遮擋的 `fixed bottom-0` 導覽列，改將 **5 個主分頁（今日狀態／本週課表／快速回報／訓練分析／指標手冊）** 移至深色頂欄正下方，與 `.safe-top` 深色頂欄共同包覆於 `sticky top-0 z-40` 容器內，單行 5 等分且文字不折行。
  - 右上角登出按鈕改為 `min-h-[36px]` 圖文並茂的 **「切換」** 按鈕，避開右上角訊號／電量區且不誤觸系統控制中心；賽事倒數與教練公告條移出 `sticky` 容器隨捲動自然收起；`<main>` 套用 `.safe-main-pb`。
- **教練端工具列、手機側邊欄與全站滑出抽屜安全區（`CoachLayout.jsx` 與各抽屜）**：
  - `CoachLayout.jsx` 頂部深色工具列套用 `.safe-top pb-2.5`；手機版上下兩排固定 `gap-2`、組別膠囊與 4 顆操作鈕補齊 `shrink-0` 與 `min-h-[34px]`（`lg:` 桌機維持原單排緊湊排版不變）；手機展開側欄頂部補 `.safe-top`、底部工具列補 `.safe-bottom`；`<main>` 套用 `.safe-main-pb`。
  - 全站滑出抽屜與全高彈窗（`LayoutStudioDrawer.jsx`、`SyncAuditDrawer.jsx`、`WorkoutDetailModal.jsx`、`CompactWorkoutTable.jsx` 詳情抽屜、`TrashDrawer.jsx`、`SpecialtyAssessmentDrawer.jsx`、`UndoToast.jsx`）統一補齊 `.safe-top` 與 `.safe-bottom` / `.safe-main-pb`，確保右上角 `X` 關閉鈕與底部操作鈕皆不撞到系統狀態列或黑條。
- **測試與正式站部署驗證**：
  - 擴充 `src/engine/__tests__/pwa.test.js` 納入 iOS 安全區與頂置 5 分頁回歸檢查；全站 **21 支測試檔／105 項測試 100% 通過**，`vite build` 零錯誤產出。
  - 正式部署至 https://chiachengtrainingplan.netlify.app/（Deploy ID：`6b18a0cee842c21c9b188a6c`）。

---

## 2026-12-09｜v3.3 全站 Track Editorial 視覺 100% 統一 ＋ 專屬田徑場視覺元素 ＋ 賽季大週期・比賽日檢錄熱身・官方賽事成績與 PB 牆（Modules 5–7）
- **100% 消除新舊樣式衝突與田徑場視覺元素深化**：
  - 全面盤點並清零全站 `src/` 殘留之 v1/v2 SaaS 電光藍紫與大圓角（`bg-blue-*`、`bg-indigo-*`、`text-cyan-*`、`bg-violet-*`、`rounded-xl`、`rounded-2xl`、`rounded-3xl`、`bg-slate-800/900`），統一對齊 Track Editorial 暖白紀錄紙（`#F6F3EC`）、純白規格表（`#FFFFFF`）、炭黑油墨（`#111110`）、Mondo 跑道磚紅（`#C83E2B`）、內場草地綠（`#1E6B45`）、跳遠沙坑赭（`#B45309`）與琥珀讀秒（`#F59E0B`），並將零舊版樣式寫入 `src/engine/__tests__/trackTheme.test.js` 永久防回歸。
  - 擴充 `src/components/ui/TrackPrimitives.jsx` 與 `src/index.css`：新增 **標準 8 道磚紅跑道階梯起跑線橫幅（`TrackEightLanesStrip`）**、**終點攝影毫米刻度標尺（`.photo-finish-rule`）**、**四角別針號碼布徽章（`AthleteBibBadge` `[MD-XX]`）**、**世界田總風速計合法／超風速徽章（`WindGaugeBadge`）**，以及 **起跑器（`StartingBlockCadMark`）、欄架（`HurdleCadMark`）、終點計時鐘（`FinishTimerCadMark`）** 極細 CAD 技術線稿。
- **模組 5｜年度／學期大週期甘特圖與賽前 4 週減量導引（`SeasonMacrocycleBanner.jsx`）**：
  - 新增 `src/engine/seasonEngine.js` 之 `getCurrentWeekMacroPhase()` 與 `buildSeasonMacrocycle()`，串接 `appConfig.competitions` 至 `WeeklyPlannerPage.jsx` 頂部。
  - 自動標示當前週次所處大週期（鍛鍊期 GPP／強化期 SPP／賽前 4 週減量 T-4..T-1／賽後過渡期）與建議課表配比；進入目標大賽前 4 週時自動亮起 **「賽前 4 週減量導引條」**（如 T-2 小量大強度 `60–65% 量 × 95–100% 強度`、T-1 小量中上強度 `40–50% 量`），並附可展開點擊跳轉之 **16 週橫向大週期甘特時間軸**。
- **模組 6｜選手端「比賽日模式」檢錄倒推個人化熱身時間軸（`RaceDayWarmupCard.jsx`）**：
  - 於選手手機首頁 `AthleteTodayPage.jsx` 新增一鍵展開之「比賽日檢錄熱身倒推卡」。
  - 學生輸入出賽項目、起跑時間與檢錄提前分鐘數（15/20/30/40 分），自動精確倒推 6 大熱身節點（`T-70m` 進場關節喚醒 → `T-50m` 慢跑＋馬克操 → `T-35m` 換釘鞋漸速／丈量步點 → `T-20m` 檢錄處報到 → `T-5m` 進場定錨 → `T-0` 起賽），支援點擊打勾追蹤進度與教練自訂 **3 條賽中技術提示**。
- **模組 7｜官方賽事成績庫、參賽達標門檻對照與隊內 PB 榮譽牆（`/coach/results`）**：
  - 新增教練端側欄專頁 `src/pages/coach/CompetitionResultsPage.jsx`、雲端／本機雙寫服務 `src/services/competitionService.js` 及 `supabase/migration_v3_all_in_one.sql` 之 `competition_results` 資料表（支援垃圾桶與 8 秒 Undo 復原）。
  - 內建田徑徑賽分秒／秒數與田賽公尺解析、世界田總風速合法性判定（`≤ +2.0 m/s` 合規 vs `> +2.0w` 超風速不計合法 PB）、自動標記生涯 `PB` 與當季 `SB`（創 PB 時自動同步選手檔案 `personalBests`）、自訂全中運／市中運達標標準，並於 `TeamOverviewPage.jsx` 與 `AthleteTodayPage.jsx` 即時顯示 **「距達標還差 X.XX 秒／XX cm」進度條** 與各項目 **隊內 PB 榮譽排行榜**。
- **測試與正式站部署驗證**：
  - 新增 `src/engine/__tests__/seasonEngine.test.js` 並擴充 `trackTheme.test.js` 與 `appRenderSmoke.test.jsx`；全站 **21 支測試檔／104 項測試 100% 通過**，`vite build` 零錯誤產出。
  - 正式部署至 https://chiachengtrainingplan.netlify.app/（Deploy ID：`6b189819e8de4018f40ab5da`）。

---

## 2026-12-08｜v3.2 專項技術訓練與場邊丈量計算專區（欄架・跳高・跳遠／三級跳）＋ PWA 零殘留自動刷新
- **全新技術換算資料表與純函式引擎**：
  - 新增 `src/data/technicalConversionTables.js`：完整收錄欄架 5 格精確高度表（含修正值第 2 格 `83.8 cm`、第 4 格 `99.1 cm`）、110m 欄標準間距 `9.14 m`、`96% / 94%` 比賽速度練習欄間距雙維度矩陣（`98%` 明確標註缺漏待補）、跳高 `4/6/8/10` 步 8 級距弧線表（含 10 步 `1.96–2.05m` `Out = 3.8m` 修正）、起跳點中線偏移（女 `0.65m` / 男 `0.85m`）、跳高 4 大標記點／3 級程度／4 大失誤檢核、跳遠／三級跳 10 組 18 步逐一步長模型（即時逐歩加總使 `8.20–8.34m` 精確對齊第 14 步 `29.67m`、全長 `38.83m`、`COACHES CHECK = 9.16m`），以及 12 級距 `Fly 10m` 速度潛力表。
  - 新增 `src/engine/technicalEngine.js`：實作英吋↔公分換算、`lookupHurdleSpacing`、`getHighJumpApproach`（含超界防呆夾限）、`getLongJumpApproachPlan`（含缺口與低於 `5.64m` 青少年縮步提示）、`getJumpTierByFly10`、`getJumpPotentialFromMss`（串接系統既有 `MSS` 診斷助跑速度與起跳轉換落差）、`estimateGaitFromAnthropometry`（`L0 = 0.527 × 身高` 推估極速步態）與 `formatTechnicalMarkForLine`。
- **教練端側欄「技術訓練」專區與跨模組深度整合**：
  - 新增 `src/pages/coach/TechnicalTrainingPage.jsx` 與三支互動計算面板 `HurdleCalculatorPanel.jsx`、`HighJumpCalculatorPanel.jsx`（含 CAD 風格 J 型助跑弧線 SVG）、`LongJumpCalculatorPanel.jsx`（含 CAD 18 步三區間尺規 SVG、Fly 10m 潛力對照與身高步頻試算器）。
  - 掛載至教練端側欄 `/coach/technical`（`CoachLayout.jsx`、`App.jsx`、`LayoutStudioDrawer.jsx` 支援自訂側欄名稱 `nav_technical`），切換選手時自動帶入性別、身高、既有 `MSS`（自動換算等效 `Fly 10m`）與專項 PB，並自動導引至最合適的技術分頁。
  - 支援一鍵儲存至選手雲端檔案 `specialtyMetrics.techMarks.{hurdle|highJump|longJump}`，並於選手手機端 `src/pages/athlete/AthleteTodayPage.jsx` 自動呈現「我的專屬場邊丈量標記」精簡卡片，學生在操場即可直接拉尺丈量。
- **PWA 自動更新防白屏強化**：
  - `src/main.jsx` 新增 `vite:preloadError` 與 Service Worker `controllerchange`（僅限舊版升級觸發）自動刷新保護，杜絕桌機瀏覽器在版本更新後殘留舊快取 Chunk。
- **測試與正式站部署驗證**：
  - 新增 `src/engine/__tests__/technicalEngine.test.js`（11 項精確驗算），並擴充 `appRenderSmoke.test.jsx` 覆蓋 `TechnicalTrainingPage` 與三大計算面板；全站 **20 支測試檔／101 項測試全數通過**，`vite build` 產出獨立懶載入 Chunk（`TechnicalTrainingPage` 16.15 kB gzip）。
  - 正式部署至 https://chiachengtrainingplan.netlify.app/（Deploy ID：`6b1786d0101c9e80c0e08af3`）。

---

## 2026-12-08｜v3.1.1 緊急白屏修補（未登入輕量查詢缺 MAS 基準導致崩潰 ＋ 全局 ErrorBoundary 防護）
- **根因定位**：v3.1 `BUG-P1-4` 於未登入 `/login` 改為 `fetchAthletes({ lightweightOnly: true })` 時，回傳之輕量選手物件未帶 `masValue` / `mssValue`，導致 `TeamDataContext` 計算 `computeAthleteMetrics()` 時觸發 `Error: 有氧基準數值必須大於 0`，使 React 渲染樹在雲端名冊回傳後崩潰白屏。
- **完整修補**：
  - `src/services/supabaseClient.js`：`fetchAthletes({ lightweightOnly: true })` 補上安全預設基準欄位（不洩露任何訓練日誌與私密 telemetry）。
  - `src/engine/physiology.js`：`computeAthleteMetrics()` 加入防禦性回退（缺值或 `mss <= mas` 時安全降級，永不拋錯拖垮全站）。
  - `src/App.jsx`：補上 `AppShell` 解構 `siteTitle`（消除開啟 PWA 彈窗潛在 `ReferenceError`），並加入全站 `AppErrorBoundary` 異常復原介面。
  - 新增 `src/engine/__tests__/appRenderSmoke.test.jsx`（全站 19 支測試檔／90 項測試全過），並以無頭 Chrome 實測正式站 `https://chiachengtrainingplan.netlify.app/login` 零 Console 錯誤、49 位真實選手完整渲染（Deploy ID：`6b1776f96f3535ad03712804`）。

---

## 2026-12-08｜v3.1 全系統 Debug（P0/P1/P2）＋ 5 大功能閉環補齊（Sprint D1–D3 & F1–F2）
- **專案執行藍圖歸檔**：建立 [DEBUG_AND_COMPLETION_PLAN.md](file:///Users/chiacheng/.gemini/antigravity/scratch/middle-distance-asr-app/DEBUG_AND_COMPLETION_PLAN.md)，完整收錄 6 項 P0、8 項 P1、P2 收尾與 5 大功能模組及 v3.5–v4.0 展望。
- **Sprint D1｜6 項 P0 阻斷型 Bug 全面止血**：
  - `BUG-P0-1`：升級 `TrackPrimitives.jsx` 的 `TrackMasthead` 同時相容 `eyebrow || kicker`、`subtitle` 與 `actions || rightSlot`，恢復設定／測驗／課表庫／指標手冊 4 頁主按鈕。
  - `BUG-P0-2`：修補 `CoachWebSettingsPage.jsx` 改傳 `{ competitions: nextComps }`，並於 `ConfigContext.jsx` 補上 `competitions`、`custom_labels`、`chart_presets` 合併與雲端寫入。
  - `BUG-P0-3`：將 `redflags` 單次原子合併進 `useAthleteCheckins.js` 的 `submitAthleteCheckin` 與離線佇列，並透過 `supabaseClient.js` 新增 `saveDailyRedFlagLog` 寫入 `daily_redflag_logs`（未建表安全降級）。
  - `BUG-P0-4`：於 `TeamDataContext.jsx` 新增 `handleAddManualTrainingLog` 與 `handleDeleteTrainingLog`，並串接至 `PmcLoadPanel.jsx`（新增／CSV 匯入／刪除直接同步雲端 `training_logs`，刪除接入垃圾桶與 8 秒 Undo）。
  - `BUG-P0-5`：修正 `DailyAttendanceCard.jsx` 僅以 `level === 'pain'`（或純文字傷勢）與五大紅旗硬覆寫計入傷病名單，不再誤把預設 4 個 `normal` 部位算成全隊 49 人傷兵，並獨立顯示緊繃觀察人數。
  - `BUG-P0-6`：修補 `TracksidePaceSheetModal.jsx` 改讀 `rx.structureInfo?.display` 與 `rx.structureInfo?.restText || rx.recommendedRecovery`，並於彈窗頂部內建本週多堂課表切換下拉選單。
- **Sprint D2｜8 項 P1 演算法銜接、資安與雲端一致性修正**：
  - `BUG-P1-1`：`metricsEngine.js` 讓 `orchestratedReadiness.isHardOverride` 直接覆寫 `readinessEval`（`isAlert = true`、`verdictStatus = 'red'`、`suggestedReadiness = 'fatigued'`），並於 `ReadinessHeaderCard.jsx` 與 `AthleteReadinessSummaryCard.jsx` 頂部置入紅底硬覆寫警告與非醫療轉介警語。
  - `BUG-P1-2`：`youthSafety.js` 的 `calcHooperAndDivergence` 統一支援 1–5 分制（`>=14` 高疲勞、`<=9` 低疲勞），同時向下相容 1–7 分制既有測試。
  - `BUG-P1-3`：全站綁定判斷統一為 `Boolean(ath.hasGarminKey || ath.intervalsApiKey)`，`AthleteTodayPage.jsx` 與 `useTeamCrud.js` 寫入 `athlete_secrets` 成功後清空明文 `telemetry.intervalsApiKey`。
  - `BUG-P1-4`：`supabaseClient.js` 與 `TeamDataContext.jsx` 於未登入狀態（`/login`）僅執行輕量名冊查詢，不撈取全隊 `training_logs` 與完整個資。
  - `BUG-P1-5`：`useUndoStack.js` 改以 `pastRef / futureRef` 同步存取堆疊避開 React 18 批次失效；`useWeeklySheets.js` 之 Undo/Redo 同步還原雲端 `weekly_plan_sheets` 與 `weekly_plan_assignments`。
  - `BUG-P1-6`：`netlify/functions/recalc-pmc.mjs` 支援無心率自動改採 `srpe_load / 4.0` 並回傳三軌 EWMA 快照；`supabaseClient.js` 的 `upsertTrainingLogsBatch` 補齊 5 項手錶進階欄位與三軌欄位（含舊表容錯降級）。
  - `BUG-P1-7`：`CoachWebSettingsPage.jsx` 監聽 `appConfig` 同步表單初值；`ConfigContext.jsx` 以 `toastTimerRef` 先清除舊計時器。
  - `BUG-P1-8`：`BatchTestingPage.jsx` 身高生長速率 GV 改依 `assessmentHistory` 上一筆真實日期差計算。
- **Sprint D3｜P2 硬編碼淨空、視覺 100% 統一與 SQL 整併**：
  - 清除 `analyticsEngine.js` 寫死人名、`PwaInstallModal.jsx` 改吃動態 `siteTitle`、`clipboardFormatter.js` 依組別動態輸出週課表標頭與專項基準、`schemaHealthService.js` 修正檔名提示。
  - 統一剩餘 13 支元件之 `field-sheet` / `bg-track` / `bg-ink` / `rounded-xs` 視覺系統；更新 `.gitignore` 並整併冪等單檔遷移腳本 `supabase/migration_v3_all_in_one.sql`。
- **Sprint F1｜模組 A（跳部 My Jump & 短跑專項介面）＋ 模組 B（三軌 EWMA & PHV 全流程）**：
  - 新增 `src/components/testing/SpecialtyAssessmentDrawer.jsx`（SJ 兩點 F-V、DJ RSI/ODH、10/5 RJT、單腳 LSI、跳遠／三級跳／跳高轉換，附 240fps 硬地閘門並寫入 `assessment_logs`）與 `src/components/monitor/SprintTracksideTool.jsx`（短跑三維輪廓、6 區間配速表、400m 前 200m 與場邊 `VL_rep` 逐趟停課檢查器）。
  - `TripleJumpRatioRuler` 與 `SprintVelocityLossBar` 串接真實 `specialtyMetrics` 實測值（無實測誠實標示）。
  - `AthleteQuickCheckinPage.jsx` 依組別動態顯示跳部 PVL 衝擊與短跑 HSSD_90 / SEL 距離快填；`PmcLoadPanel.jsx` 新增「三軌獨立 EWMA（sRPE / PVL / SEL）與青少年 PHV 0.75× 保護上限」切換面板。
- **Sprint F2｜模組 C（計畫 vs 實測閉環）＋ 模組 D（教練工作室 v2）＋ 模組 E（後端與回歸測試）**：
  - `analyticsEngine.js` 新增 `computeWeeklyCompliance()` 並接入 `TeamOverviewPage.jsx`、`AnalyticsPage.jsx` 與 `AthleteTodayPage.jsx`。
  - `LayoutStudioDrawer.jsx` 與 `CoachLayout.jsx` 實作 `custom_labels` 文案字典覆寫；`AnalyticsPage.jsx` 與 `PmcLoadPanel.jsx` 實作 `chart_presets` 窗口與指標快速配置器。
  - 新增 `src/engine/__tests__/netlifyFunctions.test.js` 與 `src/engine/__tests__/bugfixRegression.test.js`。
- **最終驗證與正式站上線**：全站 **18 支測試檔／85 項測試全數通過**；`vite build` 零錯誤零警示；正式部署至 https://chiachengtrainingplan.netlify.app/（Deploy ID：`6b176d5e9ba092f8f131334a`），12 條路由與 `/api/recalc-pmc` 雙軌接口皆驗證通過。

---

## 2026-12-07｜v3.0 Phase 9：全站去 AI 化「Track Editorial × Precision Timing」視覺設計系統升級
- **三階排印系統、字體即時切換與 PWA 離線快取**：
  - 升級 `index.html`、`tailwind.config.js` 與 `src/index.css`：導入「思源宋體（`Noto Serif TC`）社論大標 ＋ `Barlow Condensed` 計分板數字 ＋ 思源／昭源黑體內文 ＋ `JetBrains Mono` 等寬讀秒」，全站強制開啟 OpenType `tnum`（等寬對齊數字）、`cv05`（帶尾小寫 l）與 `zero`（斜線零），並加入 GOV.UK 等級高顯眼焦點框（`#FFDD00`）。
  - 新增 `src/theme/fontPresets.js` 並串接 `src/utils/storage.js`、`src/App.jsx`、`src/components/LayoutStudioDrawer.jsx` 與 `src/pages/coach/CoachWebSettingsPage.jsx`：教練可於「自訂工作區」或「網站設定頁」即時切換三種字體組合（`editorial` 田徑公報混搭／`precision` 精密儀表黑體／`instant` 零延遲原生系統字），設定自動同步 `app_config` 與本機快取。
  - 升級 `vite.config.js` Workbox 快取策略：新增 `google-fonts-stylesheets`（StaleWhileRevalidate）與 `google-fonts-webfonts`（CacheFirst，**特別針對繁體中文 unicode-range 多切片將 `maxEntries` 由 20 調高至 120**，避免操場離線時缺字），並同步 PWA 主題色至炭黑 `#111110`。
- **田徑場語意色板與實體元素原件庫**：
  - 建置 `src/components/ui/TrackPrimitives.jsx`：內建跑道 8 線與跳遠沙坑極細 CAD 技術線稿（`TrackOvalCadMark` / `JumpPitCadMark`）、社論級頁首（`TrackMasthead`）、Apple/NYT 單指標統計條（`EditorialStatStrip`）、炭黑底琥珀字「電子計分板讀秒條」（`SplitScoreboardBar`）、GOV.UK 無障礙單欄表單元件（`GovAccessibleField`）、字體切換器（`FontPresetSwitcher`），以及專項微圖示「三級跳步幅比例尺（`TripleJumpRatioRuler`）」與「短跑速度衰減條（`SprintVelocityLossBar`）」。
  - 全面採用暖白紀錄紙畫布（`#F6F3EC`）、純白規格表（`#FFFFFF`）、炭黑油墨側欄／導覽（`#111110`）、1px Hairline 細格線（`#DDD8CE`）與單一 Mondo 跑道磚紅主行動色（`#C83E2B`），並同步相容 Track Night 夜間模式。
- **核心介面全面翻新與假資料淨空**：
  - 重寫 `src/components/CompactWorkoutTable.jsx`（McMaster-Carr 高密度 12–13px 規格表 ＋ NYT 細線滑出抽屜 ＋ `Esc` 關閉，完整保留 v3.0 多週表／指定選手指派選擇器）。
  - 升級 `src/pages/athlete/AthleteQuickCheckinPage.jsx`（GOV.UK 單欄大字 16px+ 手機快填表單 ＋ 即時串接 v3.0 **五大局部骨骼／生長板紅旗 30 秒快篩**）與 `src/pages/athlete/AthleteTodayPage.jsx`（頂部電子計分板 `SplitScoreboardBar`）。
  - 升級 `src/components/AnalyticsPage.jsx`、`src/components/analytics/WeeklyVolumeTrendChart.jsx`、`src/components/analytics/AnalyticsKpiRow.jsx` 與 `src/components/monitor/PmcLoadPanel.jsx`：圖表全面改為 NYT 暖灰降噪三層級 ＋ 單一跑道磚紅高亮線，並**徹底移除舊版人工合成假 `estEf` 曲線**，改由真實心率與距離紀錄計算（無實測數據時誠實標示 `EF 待實測`），同步嵌入三級跳步幅比例尺與短跑速度衰減條。
  - 全站視覺統一涵蓋 `CoachLayout.jsx`、`AthleteLayout.jsx`、`GroupedAthleteSidebar.jsx`、`LoginPage.jsx`、`TeamOverviewPage.jsx`、`TeamOverviewKpiGrid.jsx`、`WorkoutManagerPage.jsx`、`WeeklyPlannerPage.jsx`、`BatchTestingPage.jsx`、`MetricsDashboard.jsx` 與 `MetricsGlossary.jsx`。
- **全站零 AI 套路驗證與正式站上線**：
  - 徹底清除全站所有 `Sparkles` 圖示、`backdrop-blur` 毛玻璃與 `bg-gradient-to-` 藍紫漸層（全站 0 殘留）。
  - 新增回歸防護測試 `src/engine/__tests__/trackTheme.test.js`，全站 **16 支測試檔／75 項測試全數通過**；`vite build` 零錯誤零警示；正式部署至 https://chiachengtrainingplan.netlify.app/（Deploy ID：`6b16cd9202c76eaf468f71f0`）。

---

## 2026-12-07｜v3.0 Phase 7–8：P1 教學現場 6 大升級 ＋ P2 路由懶載入瘦身與正式上線
- **P1 教學現場 6 大功能全數實作**：
  - **P1-1 測驗日批次登錄表＋歷史成長曲線（`/coach/testing`）**：新增 `src/pages/coach/BatchTestingPage.jsx`、`src/components/testing/AssessmentHistoryChart.jsx` 與 `src/services/assessmentService.js`，支援全隊 49 人依組別／年級一次填寫 30m 飛躍跑（FAT/240fps/碼錶）、3000m、深蹲 Wathen e1RM、上搏實重（奧舉鎖定）、My Jump CMJ 3 跳平均（240fps 硬地閘門）與季度身高（GV/PHV），並內建 Excel 複製貼上批次匯入、Undo 復原與 SVG 個人成長曲線。
  - **P1-2 今日回報與完訓點名板**：新增 `src/components/coach/DailyAttendanceCard.jsx` 嵌入 `/coach/overview`，即時顯示全隊回報率、課表標記完訓人數、傷病／紅旗名單，支援一鍵複製「尚未回報名單」貼進 LINE 群組催交。
  - **P1-3 賽季行事曆、大賽倒數與 PB 紀錄軸**：新增 `src/components/common/CompetitionCountdownBanner.jsx` 與 `src/components/settings/CompetitionCalendarCard.jsx`，教練與選手端頂部自動倒數 `D-XX 天`（`<=14` 天自動提示賽前減量期）；`AthleteModal.jsx` 與 `AthletePbAndWatchFields.jsx` 之 PB 列擴充「創紀錄日期」與「賽事名稱」。
  - **P1-4 場邊一頁式分組配速／配重總表**：新增 `src/components/common/TracksidePaceSheetModal.jsx` 嵌入週課表步驟 3，支援橫向對照所選全組選手之 200m / 400m / 配速或 1RM 目標公斤數、單頁列印與一鍵複製整組 LINE 總表。
  - **P1-5 Garmin 每日排程自動同步**：新增 Netlify Scheduled Function `netlify/functions/scheduled-garmin-sync.mjs`（每日台灣時間 07:00 與 21:00 自動拉取全隊已綁定選手近 7 天活動與 HRV）。
  - **P1-6 資料庫 Schema 健檢燈號**：新增 `src/services/schemaHealthService.js` 與 `src/components/settings/SchemaHealthPanel.jsx` 嵌入網站設定頁，即時顯示 9 項雲端表／欄位／安全機制綠燈或待遷移提醒，並新增「開放／關閉學生首頁自助註冊」開關。
- **P2 效能優化（路由與重型元件 Code Splitting）**：
  - `src/App.jsx` 改用 `React.lazy()` + `Suspense` 拆分教練後台與重型分析／設定／測驗模組，顯著瘦身學生手機首屏下載體積並消除 Vite 500 kB 主包警示。
- **驗證與正式站部署**：新增 `src/engine/__tests__/phase7P1Features.test.js`，全站 **15 支測試檔／71 項測試全數通過**；`vite build` 零 500 kB 警示（主包 658 kB → 316 kB）；正式部署至 https://chiachengtrainingplan.netlify.app/（Deploy ID：`6b16541e6016dd8a5250ae2c`）。

---

## 2026-12-07｜v3.0 Phase 5–6：回到上一步 (Undo)、垃圾桶軟刪除 ＋ P0 全數實戰穩健升級
- **操作防呆雙層安全網（Phase 5）**：
  - 新增 `supabase/migration_v3_algo_and_safety.sql`：冪等升級 `deleted_at` 軟刪除欄位、`assessment_logs`、`daily_redflag_logs`、`session_completions` 與 RLS 鎖死之 `athlete_secrets` 表及金鑰隔離 RPC（`set_athlete_garmin_key` / `clear_athlete_garmin_key`）。
  - 新增 `src/hooks/useUndoStack.js` 與 `src/components/common/UndoToast.jsx`：全站維護最多 20 步復原／重做堆疊、8 秒底部「↩ 回到上一步」倒數浮動條、電腦端頂部復原／重做按鈕與 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z` 快捷鍵。
  - 新增 `src/hooks/useTrashBin.js`、`src/services/trashService.js` 與 `src/components/common/TrashDrawer.jsx`：選手、課表庫、週課表與手錶訓練紀錄全面改為軟刪除，移入垃圾桶保留 30 天並支援一鍵還原與輸入「刪除」二次確認永久清除。
- **P0 49 人實戰規模與資料安全全數升級（Phase 6）**：
  - **P0-1 30 天追溯與分頁防截斷**：`fetchAthletes()` 改為預設追溯近 30 天並分頁拉取（徹底消除 PostgREST 1,000 筆靜默截斷）；進入 `/coach/monitor` 與 `/coach/analytics` 時自動延遲載入單一選手完整歷史。
  - **P0-2 完訓點名雲端同步**：新增 `src/services/sessionCompletionService.js`，將選手端 `completedSessions` 即時同步至 Supabase（支援 `session_completions` 表與 `app_config` 雙軌降級）。
  - **P0-3 49 人名單篩選重構**：`LoginPage.jsx` 新增姓名／座號搜尋、年級快篩、關閉自助註冊預設鎖定與同名防呆；`WeeklyTargetSelector.jsx` 新增姓名／座號搜尋、組別／年級／性別篩選與「全選目前篩選」；`GroupedAthleteSidebar.jsx` 支援座號搜尋與年級快篩；`CoachLayout.jsx` 摺疊頭像與 `AthleteLayout.jsx` 教練預覽全面改為依組別分區。
  - **P0-4 隱私與金鑰隔離**：新增 `src/services/garminSecretService.js` 與 `src/utils/studentPrivacy.js`，`sync-garmin.mjs` 優先讀取受 RLS 封鎖之 `athlete_secrets`，選手端自動剝除隊友 API Key、日誌、生日與傷病紀錄。
  - **P0-5 操場弱訊號離線補送佇列**：新增 `src/utils/offlineQueue.js`，離線送出回報與完訓自動排入本機重試佇列，連網恢復即自動補送且不被雲端重新整理覆蓋。
- **驗證**：新增 `src/engine/__tests__/phase5And6SafetyScale.test.js`。

---

## 2026-12-07｜v3.0 Phase 4：全田徑 50 項分色指標手冊升級
- 新增 `src/data/metricsCatalogExtended.js` 並升級 `src/data/metricsCatalog.js`：指標手冊由 28 項擴充至 **50 項**（補齊 Samozino F-V、DJ RSI/ODH、10/5 RJT、Bishop RSImod、Dalleau 剛性、Bosco 功率、EUR、LSI/方向性不對稱、跳遠／三級跳／跳高轉換效率、PVL、FAT 校準、短跑輪廓、VL_rep、HSSD_90、SEL、Wathen e1RM、青少年相對肌力 S_rel、Hooper 背離矩陣、GV/PHV 與五大局部紅旗覆寫），全面標註所需器材與 6 大項目色彩標籤。
- 升級 `src/components/MetricsGlossary.jsx`：導入 6 色項目分色左邊框與標籤（中長跑藍／短跑玫紅／跳部琥珀／肌力紫／共用翠綠／青少年安全青色），新增「依項目組別分色快篩」、「只看選手組別」一鍵切換與器材關鍵字檢索。
- **驗證**：新增 `src/engine/__tests__/phase4Glossary.test.js`，同步更新 `metricsEngine.test.js`。

---

## 2026-12-07｜v3.0 Phase 3：三軌獨立 EWMA 負荷、青少年 PHV 保護與五大局部紅旗覆寫
- 新增 `src/engine/core/ewmaLoad.js`：實作急性 7d ($\lambda_a=0.25$)／慢性 28d ($\lambda_c=2/29$) 三軌獨立 EWMA（內部 `sRPE`、跳部 `PVL`、短跑 `HSSD_90` / `SEL`），涵蓋單週增幅 `>25%`、單調度 `>=2.0`、慢性低基線暴增、Pre/Circa/Post-PHV 單日 PVL 上限（90/150/220 WU）與 10–14 天去適應／48h 連 2 堂極速紅燈。
- 新增 `src/engine/core/youthSafety.js`：實作季度生長速率 `GV`（男 `>=7.2`、女 `>=6.5` cm/年 → 跳躍上限 `0.75×`）、Moore (2015) 成熟偏移 `MO`、五大局部紅旗（骨骼零容忍 `<5cm` 壓痛／單腳跳痛／夜間痛／生長板紅燈強制 `STOP_IMPACT_AND_REFER` 並加註非醫療診斷警語）與 Hooper 睡眠方向反轉及主客觀背離矩陣。
- 新增 `src/engine/core/readinessOrchestrator.js` 並整合至 `src/engine/metricsEngine.js`：建立三層決策覆寫架構，骨骼紅旗可直接覆寫高分準備度並輸出降量／停衝擊建議。
- **驗證**：新增 `src/engine/__tests__/phase3EwmaSafety.test.js`。

---

## 2026-12-07｜v3.0 Phase 1–2：器材雜訊閘門、短跑／肌力／跳部實證演算法引擎
- **Phase 1（雜訊閘門、短跑與肌力引擎）**：
  - 新增 `src/engine/core/noiseGate.js`：實作 My Jump `>=240fps` 硬地與非 `ai_60hz` 精度閘門、手持碼錶轉電計 `convertToFat`（10–20m 封鎖、30m 飛躍不加 `+0.20/+0.24s` 改標記 5.2% MDC95 警示、靜止 50–300m 進位至 0.1s 後 `+0.24s`、400m `+0.14s`）、CV/MDC95/SWC 雜訊過濾與 CMJ 3 跳平均閘門。
  - 修正 `src/engine/physiology.js`、`AthleteModal.jsx` 與 `AthletePhysiologyFields.jsx`：移除 30m 飛躍跑錯誤的 `+0.20s` 校正，改為 `FAT` / `VIDEO_240` / `HAND_RAW` 三來源切換與 5.2% 誤差警示。
  - 升級 `src/engine/disciplines/sprint.js`：新增短跑三維輪廓（MSS / `AI_30` / `SER`）、6 大訓練區間目標秒數、青少年 400m 前 200m 配速（93–94.5%）與 `VL_rep` 停課紅線（含手計 `<=30m` 連 2 趟 `>=3.5%` 或 CMJ 雙重確認）。
  - 新增 `src/engine/disciplines/strength.js`：實作 Wathen e1RM（`r_eff <= 10` 閘門、硬舉 5–10% 偏保守註記）、奧舉（上搏／抓舉／高拉）力竭公式全面封鎖、青少年相對肌力 `S_rel >= 1.5×BW` 高箱下落跳安全閘門。
- **Phase 2（My Jump 與跳部生物力學引擎）**：
  - 新增 `src/engine/disciplines/jumpsMath.js` 與 `src/engine/disciplines/registry.js`，升級 `jumps.js`：實作 Samozino Cardano 垂直力-速曲線（鎖定 SJ、未滿 15 歲暫緩、正負號鎖定）、DJ RSI 與 ODH 離心超載偵測、10/5 RJT（捨棄第 0 跳、濾除 `GCT > 0.250s`、MDC95 `±0.14`）、Bishop 校正 `RSImod`、Dalleau 剛性 `K_leg`、Bosco 功率、EUR 僅展示鎖定、LSI 與方向性不對稱 Bishop 閘門，以及跳遠／三級跳／跳高轉換效率（女子跳遠不套男子回歸、三級跳第二跳 `<28%` 紅旗、跳高助跑增益 `<=0%` 紅旗）。
- **驗證**：新增 `phase1SprintStrength.test.js` 與 `phase2Jumps.test.js`。

---

## 2026-12-07｜Sprint 3：跳部動作編輯器、組別分析視角 ＋ 明德國中 47 名學生批次建檔
- **多型態課表與動作清單編輯器**：升級 `src/components/WorkoutEditorModal.jsx` 並新增 `src/components/modals/WorkoutExerciseListEditor.jsx`，強度模式擴充支援 `% 1RM (RM)`、`增強式 (PLYO)`、`循環／核心 (CIRCUIT)`、`專項技術 (TECH)`，支援多分段切換與 `exercises[]` 動作明細行內編輯、新增、刪除及上下排序（可直接於網頁編修 `J01`–`J16`）。
- **組別視角訓練分析升級**：
  - `src/engine/analyticsEngine.js`：擴充 `systemStats` 涵蓋全部 12 大訓練目標（中長跑 5 類 ＋ 跳部／重訓 7 類），新增 `highCnsDays`、`highCnsSessions`、`cnsLoadBreakdown` 與跳部／短跑專屬下週調整依據。
  - `AnalyticsKpiRow.jsx`、`WeeklyVolumeTrendChart.jsx`、`IntensityBreakdownCard.jsx`：依選手組別自動切換視角——中長跑組看週跑量 (km) 與三區比重；跳部／短跑組改以週總 sRPE 負荷 (AU)、高神經負荷日數 (High CNS) 與 7 大跳部專項目標佔比呈現。
- **全隊 47 名學生雲端建檔與快速分組工具**：
  - 依明德國中最新名冊於 Supabase `athletes` 表完成 47 名學生建檔（七年級／國一 14 人、八年級／國二 18 人、九年級／國三 15 人；連同既有 2 名公開組共 49 人）。
  - 既有 5 名隊員保留完整 UUID、Garmin 金鑰、58 天 HRV 與既有課表紀錄，補齊班級座號與出生年月日，並依正式名冊更正 2 人姓名。
  - 升級 `src/pages/coach/TeamOverviewPage.jsx`：新增班級座號徽章、年級快篩（國一／國二／國三／公開）及列表內「一鍵調整所屬組別」下拉選單，方便教練快速將全隊分組並即時寫回雲端。
- **驗證與部署**：新增 `src/engine/__tests__/sprint3JumpAnalytics.test.js`，全站 9 支測試檔 51 項測試全數通過；Deploy ID `6b1645ef7c485a809d2ff20d` 部署至正式站。

---

## 2026-12-07｜Sprint 2：有無手錶平權引擎 ＋ 選手 4 碼數字 PIN 機制
- **資料庫升級腳本**：新增冪等遷移腳本 `supabase/migration_v3.0.sql`，補齊 `training_logs` 手錶與雙軌負荷欄位（`activity_type`, `max_hr`, `cadence_spm`, `power_w`, `rhr_bpm`, `srpe_load`, `effective_load`, `load_source`, `hooper_sleep`, `hooper_fatigue`, `hooper_stress`），新增 `athletes.has_pin` 旗標、受 RLS 嚴格封鎖之 `athlete_pins` 表與 3 支 `SECURITY DEFINER` RPC（`set_athlete_pin`, `verify_athlete_pin`, `coach_reset_athlete_pin`），並預建 `app_config` 之 `custom_labels` 與 `chart_presets`。
- **有無手錶平權負荷引擎（`src/engine/loadEngine.js`）**：
  - 建立雙軌對等負荷模型：有有效心率採 Banister TRIMP（`HR`），無心率自動以 `sRPE / 4.0` 正規化（`sRPE`），確保無手錶選手同樣擁有同量級 CTL / ATL / TSB / ACWR 趨勢曲線。
  - 建立晨間 4 題微問卷 Hooper Index（睡眠品質、全身疲勞感、肌肉痠痛 DOMS、心理壓力），無 HRV 時平滑補足 0–100 準備度評分，高度疲勞正確觸發 `< 60` 紅燈警示。
- **無階層感自適應介面**：
  - `AthleteQuickCheckinPage.jsx`：新增晨間 4 題 Hooper 滑桿與總分徽章，均心改為選填（無錶留空自動入 sRPE-PMC），手錶數值欄位對無錶選手預設收合。
  - `AthleteTodayPage.jsx`（同步瘦身拆分至 `src/components/athlete/`）：無錶選手自動隱藏空白「HRV 待實測」與佔版同步區，改以 Hooper 身心恢復與 sRPE 負荷分佈填滿版面；頂部新增可關閉的 4 碼 PIN 保護設定引導條。
  - `TeamOverviewPage.jsx`：全隊總覽表 ACWR 旁新增 `⌚ 心率`／`📝 主觀` 來源徽章，晨間恢復欄依有無手錶平等顯示 HRV 或 Hooper 指數。
  - `MetricsDashboard.jsx` / `PmcLoadPanel.jsx` / `RecoveryDynamicsPanel.jsx` / `HrZoneOrSubjectiveCard.jsx`：新增「自動混合 (Auto)／純主觀 (sRPE-PMC)」模式切換與無錶 Hooper / sRPE 卡片適配。
- **選手免密首登＋後設 4 碼數字 PIN 保護**：
  - 新增 `src/services/athletePinService.js` 與 `src/components/modals/AthletePinModal.jsx`（4 格大型數字鍵盤），前端絕不於 `athletes` 表或本機儲存密碼明文或雜湊。
  - `LoginPage.jsx` 支援無 PIN 免密進入、有 PIN 於非信任裝置彈出 4 碼驗證；`AthleteModal.jsx` 新增教練端「重設（清除）此選手 4 碼密碼」救援按鈕。
- **驗證與部署**：新增 `src/engine/__tests__/loadAndPin.test.js`，全站 8 支測試檔 49 項測試全數通過；Deploy ID `6b1642cec1ed95e4d0a4fd0c` 部署至正式站。

---

## 2026-12-07｜Sprint 1：架構瘦身、Bug 修補與全田徑組別外掛地基
- **修補 3 項核心 Bug**：
  1. `netlify/functions/sync-garmin.mjs`：`dbRows` 補齊寫入 `activity_type`, `max_hr`, `cadence_spm`, `power_w`, `rhr_bpm`，並內建舊版欄位自動降級容錯。
  2. `MetricsGlossary.jsx` 與 `App.jsx`：教練端與選手端指標手冊呼叫 `computeFullAthleteAnalytics` 全面傳入 `{ thresholds: appConfig.thresholds }`。
  3. `AthleteModal.jsx`：解除非中長跑組（跳部、短跑、自訂組）對 800m / 1500m 配速目標之必填鎖定，並動態渲染專項基準與 1RM 槽位。
- **全田徑組別外掛註冊表（`src/engine/disciplines/`）**：抽離 `distance.js`、`jumps.js`、`sprint.js`、`index.js`，並重構 `paceCalculator.js` 委派至外掛模組，跳部 RM 課表自動換算個人 1RM 目標公斤數。
- **巨型檔案全面瘦身（新／重構檔全數 `<= 350` 行）**：
  - `AppContext.jsx`（1,290 → 45 行）拆分至 `ConfigContext`、`AuthContext`、`TeamDataContext` 及 4 支領域 Hook。
  - `MetricsDashboard.jsx`（1,644 → 119 行）拆分至 `src/components/monitor/` 7 支子元件。
  - `AnalyticsPage.jsx`（1,292 → 320 行）拆分至 `src/components/analytics/` 6 支子元件。
  - `AthleteModal.jsx`（827 → 332 行）拆分至 `src/components/modals/` 3 支子元件。
- **驗證與部署**：新增 `src/engine/__tests__/sprint1Disciplines.test.js`，7 支測試檔 45 項測試通過；Deploy ID `6b163f6a30ecf1b4fd9f4350` 上線驗證 HTTP 200。

---

## 2026-12-07｜v3.0-alpha：多對象複選週課表架構（`/coach/weekly` 四步排課動線）
- **資料庫架構（`supabase/migration_v3.sql`）**：建立 `weekly_plan_sheets` 與 `weekly_plan_assignments` 雙表（複合主鍵 `(athlete_id, week_start)` 強制每人每週唯一生效課表），並採 `app_config.weekly_plan_state` 雙寫鏡像確保未執行 SQL 前即能跨裝置同步。
- **`/coach/weekly` 全面改版與瘦身**：原 1,294 行 `WeeklyPlannerPage.jsx` 拆分至 `src/components/weekly/`（全檔 `<= 350` 行），改為「① 週次與對象多選／狀態標籤 → ② 7 天編排與 3 種起手式（含跳部範本與複製上週） → ③ 所選選手群配速與 1RM 配重對照 → ④ 覆蓋衝突防呆與週中單人拆出微調」。
- **下游連動**：選手端 `/athlete/today`、`/athlete/plan` 依個人週次精準讀取課表；`AnalyticsPage.jsx` 改以個人實際指派課表建構時間軸；`CompactWorkoutTable.jsx` 快速排課支援指定本週既有表或勾選對象新建表。
- **驗證與部署**：新增 `src/engine/__tests__/weeklySheets.test.js`，6 支測試檔 42 項測試通過；Deploy ID `6b163b771b6ae1ca31865311` 上線驗證 HTTP 200。
