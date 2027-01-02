/**
 * 搜尋聽得懂的「要做的事」。
 * words：平常會講的詞，空白隔開。title、sub 是畫面上的字。
 * to：去哪一頁；page＋其他欄位：交給那一頁的 useArrival；spot／press：停在哪一塊、先按哪顆（data-guide；寫兩個時，第一個沒有才找第二個）。
 * who：先選一位選手，再開他的 pin、watch、consent、edit、panel，或去帶他名字的那一頁（{id} 會換成他）。
 * named：不用先選人，但打了名字就先幫他選好。
 * tool：直接打開視窗。coachOnly：防護員看不到。adminOnly：總管才有。
 */
export const TASKS = [
  // 請假、停練、考試
  { id: 'leave-add', title: '登記請假', sub: '幫選手請假，選人和日期', words: '請假 請長假 長假 請幾天 假 假單 病假 事假 公假 傷假 生病 發燒 感冒 不能來 不來 沒來 遲到 晚到 早退 缺席 曠課 leave', to: '/coach/calendar', page: 'calendar', add: 'leave', spot: 'dayadd', named: true, common: true },
  { id: 'leave-see', title: '看誰請假、同意假單', sub: '首頁的待辦和請假', words: '請假 假單 同意請假 准假 誰請假 缺席', to: '/coach/overview', page: 'overview', spot: 'leaveboard todo' },
  { id: 'stop', title: '加停練、集合或行程', sub: '行事曆，加到那一天', words: '停練 放假 休息日 休息 行程 集合 移地訓練 下雨 取消練習', to: '/coach/calendar', page: 'calendar', add: 'event', spot: 'dayadd' },
  { id: 'exam', title: '設定段考週', sub: '那週的量會自動減三成', words: '段考 考試 考試週 月考 期中考 期末考', to: '/coach/settings?tab=team', spot: 'exam' },

  // 手錶
  { id: 'watch-one', title: '看一位選手的手錶紀錄', sub: '匯入檢查，也可以重新同步', words: '手錶 手表 同步 沒同步 同步手錶 garmin 佳明 匯入 watch', who: 'watch', common: true },
  { id: 'watch-all', title: '全隊同步手錶', sub: '打開首頁的「⋯」，按「全隊同步手錶」', words: '手錶 手表 同步 全隊同步 garmin 佳明', to: '/coach/overview', press: 'more' },
  { id: 'watch-key', title: '幫選手接手錶', sub: '填 Intervals.icu 的編號和金鑰', words: '手錶 手表 接手錶 綁定 綁手錶 連手錶 金鑰 intervals api garmin', who: 'edit', spot: 'watchkey' },
  { id: 'watch-set', title: '手錶帶進哪些活動', sub: '設定，提醒和手錶', words: '手錶設定 手表設定 手錶 手表 活動種類', to: '/coach/settings?tab=thresholds', spot: 'watch' },

  // 課表
  { id: 'plan-team', title: '改這週的課表', sub: '週課表，點一堂就能改', words: '改課表 換課表 改課 換課 排課 排課表 課表 今天的課 補課 調課 延後 移到別天 發布 plan', to: '/coach/weekly', spot: 'board', common: true },
  { id: 'plan-one', title: '改一位選手的課表', sub: '選人，打開他這週那一份', words: '改課表 換課表 改課 換課 課表 補課 只改他 個人課表 減量', who: '/coach/weekly?who={id}' },
  { id: 'plan-auto', title: '自動排一週', sub: '週課表，照週期排出初版', words: '自動排課 自動 排課 幫我排', to: '/coach/weekly', press: 'period', spot: 'auto' },
  { id: 'plan-pace', title: '看每個人的配速', sub: '可以複製到 LINE 或列印', words: '配速 秒數 列印 印課表 複製課表 line 傳課表', to: '/coach/weekly', press: 'people' },
  { id: 'workout-new', title: '新增課表', sub: '打一行字就能開始', words: '新增課表 新課表 加課表 開課表 自己排 建立課表', tool: 'workout' },
  { id: 'season', title: '設定週期', sub: '哪幾週準備、哪幾週比賽', words: '週期 周期 階段 準備期 比賽期 賽季 減量週', to: '/coach/calendar', page: 'calendar', press: 'blocks' },

  // 帳號
  { id: 'pin', title: '選手忘記 PIN', sub: '清掉後，他登入時自己設新的', words: '密碼 pin 忘記密碼 忘記pin 重設密碼 重設pin 清掉pin 登不進去 不能登入 登入 鎖住', who: 'edit', spot: 'pin', common: true },
  { id: 'password', title: '改我的登入密碼', sub: '設定，帳號和備份', words: '密碼 改密碼 換密碼 我的密碼 password', to: '/coach/settings?tab=system', spot: 'password' },
  { id: 'staff', title: '教練和防護員的帳號', sub: '新增、重設密碼、改權限', words: '密碼 帳號 權限 新增教練 助理教練 防護員 教練忘記密碼', to: '/coach/settings?tab=system', spot: 'staff', adminOnly: true },
  { id: 'consent', title: '同意書、離隊和個資', sub: '選人，打開他的同意書', words: '同意書 家長同意 個資 離隊 退隊 畢業 刪除選手 匯出個資', who: 'consent' },
  { id: 'athlete-new', title: '新增選手', sub: '填姓名、座號和組別', words: '新增選手 加選手 新選手 新生 入隊 加人', tool: 'athlete' },
  { id: 'athlete-edit', title: '改選手資料', sub: '組別、項目、身高、個人最佳', words: '選手資料 編輯選手 換組 改組別 個人最佳 改名字 座號 生日 體重', who: 'edit' },

  // 成績、比賽
  { id: 'result-add', title: '登錄成績', sub: '一筆一筆填', words: '成績 登錄成績 比賽成績 填成績 輸入成績 比賽 pb result', to: '/coach/results', page: 'results', tab: 'log', spot: 'form', common: true },
  { id: 'result-paste', title: '整張成績表貼上', sub: '一次匯入很多人', words: '成績 貼成績 成績表 匯入成績 excel', to: '/coach/results', page: 'results', tab: 'log', spot: 'paste' },
  { id: 'result-see', title: '看最佳成績和達標', sub: '每一項的排名和參賽標準', words: '成績 排名 最佳 達標 紀錄 隊史 pb sb', to: '/coach/results', page: 'results', tab: 'board', spot: 'summary' },
  { id: 'standards', title: '設定參賽標準', sub: '改標準、達標提醒', words: '標準 參賽標準 報名標準 全中運標準', to: '/coach/results', page: 'results', tab: 'standards', spot: 'std-edit' },
  { id: 'meet-add', title: '加一場比賽', sub: '行事曆，週期和倒數會跟著改', words: '比賽 新增比賽 加比賽 比賽日期 賽事 meet', to: '/coach/calendar', page: 'calendar', add: 'meet', spot: 'dayadd' },
  { id: 'raceday', title: '排出賽名單和集合時間', sub: '誰比哪一項、幾點集合', words: '比賽 出賽 出賽名單 名單 報名 集合 集合時間 檢錄 賽程 接力', to: '/coach/raceday', spot: 'meets info' },
  { id: 'race-notice', title: '比賽通知和公假名單', sub: '貼到 LINE 或給學校', words: '公假 公假單 集合通知 比賽通知', to: '/coach/raceday', spot: 'notice info' },
  { id: 'combined', title: '全能逐項計分', sub: '比賽中一項一項填', words: '全能 五項 七項 十項 計分 算分', to: '/coach/technical', page: 'technical', tab: 'combined', spot: 'ce-mode' },

  // 測驗
  { id: 'test-add', title: '登錄測驗', sub: '選項目，一路填下去', words: '測驗 檢測 測秒 30m 3000m 身高 立定跳遠 填測驗 test', to: '/coach/testing', spot: 'type', common: true },
  { id: 'test-paste', title: '測驗從 Excel 貼上', sub: '一次填好一整組', words: '測驗 貼上 匯入測驗 excel', to: '/coach/testing', spot: 'tools type' },
  { id: 'test-order', title: '測驗當天的順序', sub: '勾要測的，排好先後', words: '測驗 測驗順序 測驗日 測驗流程', to: '/coach/testing', spot: 'order' },

  // 身體、回報
  { id: 'injury', title: '記受傷、哪裡痛', sub: '選人，記部位和回場階段', words: '受傷 傷 痛 疼痛 膝蓋痛 膝蓋 腳痛 腿痛 小腿痛 大腿痛 腳踝痛 腳踝 腰痛 背痛 腳底痛 腳跟痛 髖痛 抽筋 痠痛 不舒服 扭到 拉傷 傷勢 回場 復出 防護 injury', who: '/coach/monitor?who={id}', page: 'monitor', tab: 'gear', spot: 'parts', common: true },
  { id: 'injury-team', title: '今天誰要留意', sub: '會痛、狀況差的人排在首頁', words: '受傷 痛 疼痛 不舒服 疲勞 累 太累 狀況 留意', to: '/coach/overview', page: 'overview', spot: 'attention attendance' },
  { id: 'missing', title: '今天誰沒回報', sub: '回報追蹤，只看沒填的人', words: '回報 沒回報 沒填 誰沒填 點名 追蹤', to: '/coach/tracking', page: 'tracking', only: 'missing', spot: 'trackonly', coachOnly: true, common: true },
  { id: 'remind', title: '提醒沒回報的人', sub: '送通知或複製到 LINE', words: '回報 提醒 催 沒回報 通知', to: '/coach/overview', page: 'overview', spot: 'attendance' },
  { id: 'proxy', title: '幫選手代填回報', sub: '選人，填時間和吃力程度', words: '回報 代填 幫他填 補回報 忘記填 補填', who: 'proxy' },
  { id: 'reply', title: '回選手的話', sub: '回報追蹤，只看等你回的', words: '回報 留言 回覆 心得 選手的話', to: '/coach/tracking', page: 'tracking', only: 'waiting', spot: 'trackonly', coachOnly: true },
  { id: 'log-add', title: '補一筆訓練紀錄', sub: '選人，也可以匯入手錶檔案', words: '補紀錄 訓練紀錄 補登 補一筆 csv', who: '/coach/monitor?who={id}', page: 'monitor', tab: 'pmc', spot: 'addlog' },
  { id: 'load', title: '看誰練太多', sub: '和平常比，負荷加太快的人', words: '負荷 練太多 過度訓練 訓練量 跑量 里程', to: '/coach/monitor', spot: 'figures' },
  { id: 'shoes', title: '鞋子跑多遠了', sub: '選人，看公里數', words: '鞋子 跑鞋 釘鞋 里程', who: '/coach/monitor?who={id}', page: 'monitor', tab: 'gear', spot: 'shoes' },
  { id: 'journal', title: '匯出訓練日誌', sub: 'PDF 或 Excel', words: '日誌 匯出 報告 pdf excel 列印日誌', to: '/coach/journal', spot: 'journalout', coachOnly: true },

  // 資料、外觀
  { id: 'backup', title: '下載備份、用備份還原', sub: '設定，帳號和備份', words: '備份 還原 下載資料 存檔 匯出資料 backup', to: '/coach/settings?tab=system', spot: 'backup' },
  { id: 'trash', title: '垃圾桶', sub: '30 天內刪掉的可以救回來', words: '垃圾桶 垃圾筒 救回 刪掉 誤刪 刪錯 復原 找不到了 不見了 trash', tool: 'trash' },
  { id: 'push', title: '發推播通知', sub: '全隊公告或提醒', words: '推播 通知 公告 傳訊息 發訊息 訊息 push', tool: 'push' },
  { id: 'look', title: '換顏色和按鈕樣子', sub: '設定，外觀', words: '顏色 配色 外觀 深色 深色模式 主題 按鈕 太暗 太亮', to: '/coach/settings?tab=look', spot: 'look' },
  { id: 'font', title: '字放大', sub: '設定，外觀', words: '字 字體 文字大小 字太小 放大 看不清楚', to: '/coach/settings?tab=look', spot: 'font' },
  { id: 'home', title: '首頁要顯示什麼', sub: '關掉不想看的組別和區塊', words: '首頁顯示 首頁 隱藏組別 關掉區塊', to: '/coach/overview', press: 'homedisplay', coachOnly: true },
  { id: 'groups', title: '改組別', sub: '設定，新增或改名', words: '組別 新增組別 分組 改組名', to: '/coach/settings?tab=team', spot: 'groups-edit' },
  { id: 'limits', title: '提醒的門檻', sub: '幾分算要留意、負荷多快算太快', words: '門檻 提醒設定 警戒 標準值', to: '/coach/settings?tab=thresholds', spot: 'limits' },
  { id: 'athlete-app', title: '選手端顯示什麼', sub: '設定，選手端', words: '選手端 學生端 選手畫面 開關', to: '/coach/settings?tab=athlete', spot: 'switches' },
  { id: 'install', title: '加到手機桌面', sub: '裝成 App', words: '安裝 桌面 app 下載app 加到主畫面', tool: 'install' },
];
