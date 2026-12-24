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
  'athlete.layout.updateReady': { default: '有新版本，回報送出後再更新', max: 30, group: G_TOP },
  'athlete.layout.applyUpdate': { default: '更新', max: 8, group: G_TOP },

  // 今天頁
  'athlete.today.pinBanner': { default: '設一組 PIN，別人就看不到你的紀錄', max: 24, group: G_TODAY },
  'athlete.today.pinButton': { default: '設定', max: 6, group: G_TODAY },
  'athlete.today.marksTitle': { default: '我的步點', max: 16, group: G_TODAY },
  'athlete.today.garminTitle': { default: 'Garmin 手錶', max: 16, group: G_TODAY },
  'athlete.today.syncNow': { default: '同步手錶', max: 8, group: G_TODAY },
  'athlete.today.syncing': { default: '同步中…', max: 8, group: G_TODAY },

  // 今日課表卡
  'athlete.card.title': { default: '{day}的課', max: 20, group: G_CARD },
  'athlete.card.notPublished': { default: '這週的課表還沒出來，到場聽教練安排', max: 30, group: G_CARD },
  'athlete.card.notPublishedHint': { default: '教練排好就會出現在這裡。', max: 40, group: G_CARD },
  'athlete.card.restTitle': { default: '今天休息', max: 20, group: G_CARD },
  'athlete.card.restNote': { default: '早點睡、多喝水、做伸展', max: 30, group: G_CARD },
  'athlete.card.markDone': { default: '練完了', max: 8, group: G_CARD },
  'athlete.card.done': { default: '練完', max: 8, group: G_CARD },

  // 狀態與趨勢
  'athlete.status.noHistory': { default: '還沒有紀錄，練完填一次回報就會有', max: 40, group: G_STATUS },
  'athlete.status.hooperEmpty': { default: '還沒填問卷', max: 12, group: G_STATUS },

  // 週課表
  'athlete.plan.notPublished': { default: '這週的課表還沒出來，到場聽教練安排', max: 30, group: G_PLAN },
  'athlete.plan.notPublishedHint': { default: '{range}　教練排好就會出現在這裡。', max: 60, group: G_PLAN },
  'athlete.plan.dayTitle': { default: '{day}', max: 16, group: G_PLAN },
  'athlete.plan.restDay': { default: '休息日', max: 8, group: G_PLAN },
  'athlete.plan.restTitle': { default: '今天休息', max: 12, group: G_PLAN },
  'athlete.plan.restNote': { default: '伸展、滾筒、睡飽', max: 30, group: G_PLAN },
  'athlete.plan.markDone': { default: '練完了', max: 8, group: G_PLAN },
  'athlete.plan.done': { default: '練完', max: 8, group: G_PLAN },
  'athlete.plan.cautionLabel': { default: '注意事項：', max: 8, group: G_PLAN },
  'athlete.plan.coachNoteLabel': { default: '教練：', max: 8, group: G_PLAN },

  // 填回報（不含紅旗與醫療警示）
  'athlete.checkin.importCsv': { default: '從手錶檔案匯入', max: 10, group: G_CHECKIN },
  'athlete.checkin.step1Title': { default: '今天練了多久、多累', max: 16, group: G_CHECKIN },
  'athlete.checkin.durationLabel': { default: '訓練時間（分鐘）', max: 16, group: G_CHECKIN },
  'athlete.checkin.dateLabel': { default: '訓練日期', max: 10, group: G_CHECKIN },
  'athlete.checkin.cr10Label': { default: '今天整堂有多累？', max: 24, group: G_CHECKIN },
  'athlete.checkin.mainSessionLabel': { default: '今天練什麼，可以不寫', max: 20, group: G_CHECKIN },
  'athlete.checkin.distanceLabel': { default: '跑了幾公里', max: 16, group: G_CHECKIN },
  'athlete.checkin.distanceHint': { default: '沒有跑步就留空', max: 20, group: G_CHECKIN },
  'athlete.checkin.hrLabel': { default: '平均心率', max: 16, group: G_CHECKIN },
  'athlete.checkin.hrHint': { default: '沒有手錶就留空', max: 20, group: G_CHECKIN },
  'athlete.checkin.step2Title': { default: '身體恢復', max: 12, group: G_CHECKIN },
  'athlete.checkin.step2Hint': { default: '1 最好，5 最差', max: 30, group: G_CHECKIN },
  'athlete.checkin.step3Title': { default: '有沒有哪裡痛？', max: 20, group: G_CHECKIN },
  'athlete.checkin.step3Hint': { default: '哪裡痠痛、按下去痛、動了會痛，都選右邊', max: 40, group: G_CHECKIN },
  'athlete.checkin.noPain': { default: '沒有', max: 10, group: G_CHECKIN },
  'athlete.checkin.hasPain': { default: '有地方痛', max: 10, group: G_CHECKIN },
  'athlete.checkin.shoeLabel': { default: '今天穿哪雙鞋', max: 12, group: G_CHECKIN },
  'athlete.checkin.sleepLabel': { default: '昨晚睡幾小時', max: 14, group: G_CHECKIN },
  'athlete.checkin.noteTitle': { default: '想跟教練說的，可以不寫', max: 20, group: G_CHECKIN },
  'athlete.checkin.noteHint': { default: '只有教練看得到，不會馬上看。受傷或急事直接找教練', max: 40, group: G_CHECKIN },
  'athlete.checkin.submit': { default: '送出', max: 10, group: G_CHECKIN },
  'athlete.checkin.submitting': { default: '送出中…', max: 8, group: G_CHECKIN },

  // 痛點紀錄（題目與按鈕；部位、痛感等選項不在此）
  'athlete.pain.whereLabel': { default: '哪裡痛？', max: 10, group: G_PAIN },
  'athlete.pain.otherSite': { default: '＋ 其他部位', max: 10, group: G_PAIN },
  'athlete.pain.sideLabel': { default: '哪一側？', max: 10, group: G_PAIN },
  'athlete.pain.typeLabel': { default: '痛的感覺（可複選）', max: 16, group: G_PAIN },
  'athlete.pain.scoreLabel': { default: '痛到幾分？0 不痛，10 最痛', max: 24, group: G_PAIN },
  'athlete.pain.timingLabel': { default: '什麼時候痛？', max: 12, group: G_PAIN },
  'athlete.pain.addButton': { default: '加進去', max: 10, group: G_PAIN },
  'athlete.pain.remove': { default: '移除', max: 6, group: G_PAIN },

  // 我的鞋款
  'athlete.gear.title': { default: '我的鞋子', max: 10, group: G_GEAR },
  'athlete.gear.addButton': { default: '＋ 加一雙', max: 10, group: G_GEAR },
  'athlete.gear.empty': { default: '加了之後，回報時就能直接選。', max: 30, group: G_GEAR },
  'athlete.gear.nameLabel': { default: '鞋子名稱', max: 10, group: G_GEAR },
  'athlete.gear.kindLabel': { default: '種類', max: 8, group: G_GEAR },
  'athlete.gear.lifeLabel': { default: '大概能穿幾公里', max: 14, group: G_GEAR },
  'athlete.gear.lifeHint': { default: '可以自己改。跑了多少會照回報自動加。', max: 40, group: G_GEAR },
  'athlete.gear.submit': { default: '加入', max: 8, group: G_GEAR },
  'athlete.gear.cancel': { default: '取消', max: 6, group: G_GEAR },

  // 我的紀錄
  'athlete.records.weekProgress': { default: '這週練了多少', max: 12, group: G_RECORDS },
  'athlete.records.recentTitle': { default: '最近的練習', max: 12, group: G_RECORDS },
  'athlete.records.empty': { default: '還沒有紀錄，練完按「填回報」。', max: 30, group: G_RECORDS },
  'athlete.records.garminTitle': { default: 'Garmin 手錶', max: 16, group: G_RECORDS },
};
