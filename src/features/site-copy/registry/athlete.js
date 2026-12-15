// 選手端可自訂文字。default 必須與畫面原本的文字一致；{name} 為系統自動帶入的數值。
// 不放：紅旗等醫療警示、同意書與法規文字、回報選項清單（痛的種類、部位等）。

const G_TOP = '選手端・頂部與共用';
const G_TODAY = '選手端・今天頁';
const G_CARD = '選手端・今日課表卡';
const G_STATUS = '選手端・狀態與趨勢';
const G_PLAN = '選手端・週課表';
const G_CHECKIN = '選手端・填回報';
const G_PAIN = '選手端・痛點紀錄';
const G_GEAR = '選手端・我的鞋款';
const G_RECORDS = '選手端・我的紀錄';

export const ATHLETE_COPY = {
  // 頂部與共用
  'athlete.layout.backToCoach': { default: '返回教練後台', max: 10, group: G_TOP },
  'athlete.layout.switchUser': { default: '切換', max: 6, group: G_TOP },
  'athlete.layout.updateReady': { default: '新版已就緒（待回報送出後點此更新）', max: 30, group: G_TOP },
  'athlete.layout.applyUpdate': { default: '套用更新', max: 8, group: G_TOP },

  // 今天頁
  'athlete.today.pinBanner': { default: '設定個人 PIN 碼保護訓練紀錄', max: 24, group: G_TODAY },
  'athlete.today.pinButton': { default: '設定', max: 6, group: G_TODAY },
  'athlete.today.marksTitle': { default: '我的場邊丈量步點', max: 16, group: G_TODAY },
  'athlete.today.garminTitle': { default: 'Garmin 手錶同步', max: 16, group: G_TODAY },
  'athlete.today.syncNow': { default: '立即同步', max: 8, group: G_TODAY },
  'athlete.today.syncing': { default: '同步中…', max: 8, group: G_TODAY },

  // 今日課表卡
  'athlete.card.title': { default: '今日指派課表（{day}）', max: 20, group: G_CARD },
  'athlete.card.checkinButton': { default: '練後回報', max: 8, group: G_CARD },
  'athlete.card.notPublished': { default: '本週課表尚未發布，請依教練現場指示訓練', max: 30, group: G_CARD },
  'athlete.card.notPublishedHint': { default: '教練於週課表勾選發布後，您的專屬課表將即時顯示於此。', max: 40, group: G_CARD },
  'athlete.card.restTitle': { default: '今日安排為休息恢復日', max: 20, group: G_CARD },
  'athlete.card.restNote': { default: '請注重睡眠、補水與伸展放鬆', max: 30, group: G_CARD },
  'athlete.card.markDone': { default: '標記完成', max: 8, group: G_CARD },
  'athlete.card.done': { default: '已完成', max: 8, group: G_CARD },

  // 狀態與趨勢
  'athlete.status.trendTitle': { default: '近 14 日體能與疲勞趨勢', max: 20, group: G_STATUS },
  'athlete.status.fullAnalysis': { default: '完整分析', max: 8, group: G_STATUS },
  'athlete.status.noHistory': { default: '尚無歷史訓練紀錄，完成第一次練後回報後自動繪製趨勢', max: 40, group: G_STATUS },
  'athlete.status.hooperTitle': { default: 'Hooper 身心恢復指標', max: 16, group: G_STATUS },
  'athlete.status.hooperEmpty': { default: '待填寫微問卷', max: 12, group: G_STATUS },
  'athlete.status.sleepTitle': { default: '昨晚睡眠', max: 10, group: G_STATUS },
  'athlete.status.sleepEmpty': { default: '尚未回報', max: 10, group: G_STATUS },

  // 週課表
  'athlete.plan.notPublished': { default: '本週課表尚未發布，請依教練現場指示訓練', max: 30, group: G_PLAN },
  'athlete.plan.notPublishedHint': { default: '本週區間：{range} · 教練指派您的個人或分組週課表後將自動同步顯示。', max: 60, group: G_PLAN },
  'athlete.plan.dayTitle': { default: '{day}訓練排程', max: 16, group: G_PLAN },
  'athlete.plan.restDay': { default: '休息日', max: 8, group: G_PLAN },
  'athlete.plan.restTitle': { default: '本日休息恢復', max: 12, group: G_PLAN },
  'athlete.plan.restNote': { default: '安排伸展放鬆、滾筒按摩與充足睡眠', max: 30, group: G_PLAN },
  'athlete.plan.markDone': { default: '標記完成', max: 8, group: G_PLAN },
  'athlete.plan.done': { default: '已完成', max: 8, group: G_PLAN },
  'athlete.plan.cautionLabel': { default: '注意事項：', max: 8, group: G_PLAN },
  'athlete.plan.coachNoteLabel': { default: '教練備註：', max: 8, group: G_PLAN },

  // 填回報（不含紅旗與醫療警示）
  'athlete.checkin.dailyLabel': { default: '每日訓練紀錄', max: 12, group: G_CHECKIN },
  'athlete.checkin.importCsv': { default: '匯入 CSV', max: 10, group: G_CHECKIN },
  'athlete.checkin.step1Title': { default: '今天練了多久、多累', max: 16, group: G_CHECKIN },
  'athlete.checkin.durationLabel': { default: '訓練時間（分鐘）', max: 16, group: G_CHECKIN },
  'athlete.checkin.dateLabel': { default: '訓練日期', max: 10, group: G_CHECKIN },
  'athlete.checkin.cr10Label': { default: '今天整堂有多累？(CR-10)', max: 24, group: G_CHECKIN },
  'athlete.checkin.mainSessionLabel': { default: '今天的主要課表（選填）', max: 20, group: G_CHECKIN },
  'athlete.checkin.distanceLabel': { default: '跑量 (km，選填)', max: 16, group: G_CHECKIN },
  'athlete.checkin.distanceHint': { default: '沒有跑步就留空', max: 20, group: G_CHECKIN },
  'athlete.checkin.hrLabel': { default: '平均心率 (選填)', max: 16, group: G_CHECKIN },
  'athlete.checkin.hrHint': { default: '沒有手錶就留空', max: 20, group: G_CHECKIN },
  'athlete.checkin.step2Title': { default: '身體恢復', max: 12, group: G_CHECKIN },
  'athlete.checkin.step2Hint': { default: '每一題點一個數字：1 最好 · 5 最差', max: 30, group: G_CHECKIN },
  'athlete.checkin.step3Title': { default: '身體有沒有局部不適？', max: 20, group: G_CHECKIN },
  'athlete.checkin.step3Hint': { default: '沒有就點左邊；有痠痛、壓痛或疼痛就點右邊，再逐一記錄', max: 40, group: G_CHECKIN },
  'athlete.checkin.noPain': { default: '沒有不適', max: 10, group: G_CHECKIN },
  'athlete.checkin.hasPain': { default: '有不適或疼痛', max: 10, group: G_CHECKIN },
  'athlete.checkin.extrasTitle': { default: '補充資料', max: 10, group: G_CHECKIN },
  'athlete.checkin.extrasHint': { default: '不是每天都需要，要填再展開', max: 24, group: G_CHECKIN },
  'athlete.checkin.extrasOpen': { default: '▸ 展開：鞋款、睡眠、手錶數值', max: 24, group: G_CHECKIN },
  'athlete.checkin.extrasClose': { default: '▾ 收合', max: 8, group: G_CHECKIN },
  'athlete.checkin.shoeLabel': { default: '本堂穿著鞋款', max: 12, group: G_CHECKIN },
  'athlete.checkin.sleepLabel': { default: '昨晚睡眠 (小時)', max: 14, group: G_CHECKIN },
  'athlete.checkin.missingRequired': { default: '還有 {count} 題必填沒有完成，請往上檢查標示「必填」的區塊。', max: 40, group: G_CHECKIN },
  'athlete.checkin.submit': { default: '送出今日回報', max: 10, group: G_CHECKIN },
  'athlete.checkin.submitting': { default: '送出中…', max: 8, group: G_CHECKIN },

  // 痛點紀錄（題目與按鈕；部位、痛感等選項不在此）
  'athlete.pain.whereLabel': { default: '哪裡痛？', max: 10, group: G_PAIN },
  'athlete.pain.otherSite': { default: '＋ 其他部位', max: 10, group: G_PAIN },
  'athlete.pain.sideLabel': { default: '哪一側？', max: 10, group: G_PAIN },
  'athlete.pain.typeLabel': { default: '痛的感覺（可複選）', max: 16, group: G_PAIN },
  'athlete.pain.scoreLabel': { default: '痛到幾分？（0 無痛 · 10 最痛）', max: 24, group: G_PAIN },
  'athlete.pain.timingLabel': { default: '什麼時候痛？', max: 12, group: G_PAIN },
  'athlete.pain.addButton': { default: '加入這個痛點', max: 10, group: G_PAIN },
  'athlete.pain.remove': { default: '移除', max: 6, group: G_PAIN },

  // 我的鞋款
  'athlete.gear.title': { default: '我的鞋款', max: 10, group: G_GEAR },
  'athlete.gear.addButton': { default: '＋ 新增鞋款', max: 10, group: G_GEAR },
  'athlete.gear.empty': { default: '還沒有鞋款。新增後，回報時就能直接選。', max: 30, group: G_GEAR },
  'athlete.gear.nameLabel': { default: '鞋款名稱', max: 10, group: G_GEAR },
  'athlete.gear.kindLabel': { default: '種類', max: 8, group: G_GEAR },
  'athlete.gear.lifeLabel': { default: '建議壽命（公里）', max: 14, group: G_GEAR },
  'athlete.gear.lifeHint': { default: '依種類給建議值，可自行修改。里程會依訓練紀錄自動累加。', max: 40, group: G_GEAR },
  'athlete.gear.submit': { default: '加入鞋款', max: 8, group: G_GEAR },
  'athlete.gear.cancel': { default: '取消', max: 6, group: G_GEAR },

  // 我的紀錄
  'athlete.records.weekProgress': { default: '本週執行進度', max: 12, group: G_RECORDS },
  'athlete.records.recentTitle': { default: '近期訓練紀錄', max: 12, group: G_RECORDS },
  'athlete.records.recentCount': { default: '最近 {count} 筆', max: 12, group: G_RECORDS },
  'athlete.records.empty': { default: '尚無訓練紀錄，練完後點「填回報」開始累積。', max: 30, group: G_RECORDS },
  'athlete.records.garminTitle': { default: 'Garmin 手錶同步設定', max: 16, group: G_RECORDS },
};
