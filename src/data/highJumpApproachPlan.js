/**
 * 跳高助跑訓練步驟。對象是國中生背向跳。
 * 週數、過關標準、趟數是依場地時間與安全訂的起始值（設計值），沒有研究直接測過；教練可依現場調整。
 * 動作 id 對應 exerciseLibrary，課表 id 對應 eventWorkouts。
 */
export const APPROACH_STAGES = [
  { id: 1, name: '節奏和內傾', weeks: '約 2 週', train: '三步節奏、弧線跑、蛇形跑，照拍子走 9 或 11 步', pass: '5 趟有 4 趟最後兩步明顯變快，身體一直線、不折腰', note: '這階段先不做弧線起跳，改做低高度剪式跳和立定背向跳。' },
  { id: 2, name: '五步弧線', weeks: '約 2 週', train: '5 步弧線跑過、5 步弧線輕跳、1-3-5 步起跳', pass: '5 趟有 4 趟起跳點差距在 20cm 內', check: ['takeoff'] },
  { id: 3, name: '七步，再接回全助跑', weeks: '約 3 週', train: '直線 2 步接弧線 5 步；穩了再回到 9 步，最後才是 11 步', pass: '入彎點和起跳點都在 20cm 內，5 趟有 4 趟', check: ['takeoff', 'curve'] },
  { id: 4, name: '加速和過桿', weeks: '到比賽前', train: '全程助跑、弧線快跑、過桿', pass: '5 趟時間相差 0.2 秒以內，節奏沒亂', check: ['takeoff', 'curve', 'time'] },
];

export const APPROACH_RULES = [
  '沒過關就留在原階段，不趕進度；遇到段考、放假就順延。',
  '一次加 2 步（5、7、9、11），起跳腳和第一步才不會換邊。',
  '9 步穩定、最後三步還能加快，才換 11 步；換了反而變慢就退回 9 步。',
  '比賽前 2 週不改步數和標記。長高、換鞋或速度明顯進步後，重新對標記。',
  '節奏散掉、連續 2 趟起跳點差 20cm 以上，或膝蓋、小腿、腳踝會痛，就停。',
];

/** 次數由菁英選手的賽前安排（Bora 2012）往下調，是設計值 */
export const APPROACH_SEASONS = [
  { name: '準備期', focus: '節奏和短助跑為主', plan: '1-3-5 步起跳 5 次；5–7 步過桿 6–8 次；全助跑只跑過 4 趟' },
  { name: '專項期', focus: '短助跑減少，全助跑增加', plan: '三步節奏 4 趟；7 步過桿 3–4 次；全助跑過桿 5–8 次' },
  { name: '比賽期', focus: '次數少、品質好', plan: '三步節奏 3–4 趟；短助跑 2–3 次；全助跑過桿 5–6 次，不再改動作' },
];

/** 先教什麼、不要硬教什麼 */
export const APPROACH_KEYS = [
  { title: '前面慢慢加，不要一開始就衝', text: '前幾步一步比一步大、一步比一步快，中段像跑 400m 那樣放鬆，最後幾步靠腳步變快。' },
  { title: '最後兩步的腳步要快', text: '世界決賽選手倒數第二拍約 0.27 秒，最後一拍約 0.19 秒。喊「噠—噠噠」就好，不用教秒數。' },
  { title: '不規定最後兩步哪一步比較大', text: '決賽選手有一半是前大後小，一半是前小後大。只要不減速、踩得快，就保留他原本的習慣。' },
  { title: '重心靠內傾和屈膝跑降低，不要刻意蹲', text: '弧線會讓身體自然變低。一蹲就減速的選手，先練短助跑和擺動腿的力量。' },
  { title: '起跳腳的腳尖朝跑的方向', text: '腳放得和桿子太平行，腳踝容易往內倒、受傷。用手機從後面拍腳踝，看到往內倒就先降低速度和高度。' },
  { title: '標記是提醒，不是目標', text: '選手不用每次踩死入彎點，只要每趟都差不多。低頭找點反而會打亂步伐。' },
];

export const APPROACH_MOVES = [
  { id: 'hj-rhythm', dose: '6 趟，走回休息', how: '慢跑進入，最後三步踩「噠—噠噠」，輕輕往上跳，原地落地。', cue: '最後兩步像快拍兩下地板', mistake: '最後一步跨太大', easier: '先用走的，邊走邊拍手打節奏' },
  { id: 'hj-curve', dose: '6 趟，用六到七成力，休 60–90 秒', how: '地上畫半徑 7m 的圓，跑半圈；穩了再縮到 6m、5m。助跑方向 4 趟、反方向 2 趟。', cue: '整個人像騎腳踏車過彎一樣倒', mistake: '只有頭或肩膀往內', easier: '圓放大、速度放慢' },
  { id: 'hj-snake', dose: '4 趟，休 90 秒', how: '放 5–6 個角錐，間隔先用 4–5m，繞外側跑，進彎時加快。', cue: '看前面的角錐，不看腳', mistake: '進彎時踩小碎步、減速', easier: '角錐拉開一點' },
  { id: 'hj-transition', dose: '5 趟，休 90 秒', how: '直線跑 2 步接弧線 5 步，穩了改直線 4 步；不起跳、直接跑過。入彎點放一個標記，沿弧線往前 1m 再放一個。', cue: '從標記外側滑進彎道', mistake: '突然轉向、直接切向桿子', easier: '弧線半徑放大' },
  { id: 'hj-curve5', dose: '5 趟，休 90 秒', how: '只跑弧線的 5 步，不起跳，看起跳腳落在哪裡。', cue: '一直跑到底，不要停下來找點', mistake: '快到起跳點才調整步伐', easier: '拿掉起跳點標記，只看落點' },
  { id: 'hj-pop', dose: '6 次，休 60–90 秒', how: '跑 5 步弧線後往正上方跳，手去碰目標；不過桿，或只放很低的軟繩。', cue: '往天花板跳，不往桿子跳', mistake: '身體倒向桿子', easier: '膝蓋會痛就只跑過、不起跳' },
  { id: 'hj-135', dose: '1–2 組 × 5 次，組間休 2 分鐘', how: '沿著弧線跑，每 1 步起跳一次；會了改每 3 步、每 5 步起跳一次。跳低、落地輕。', cue: '踩快、往上彈', mistake: '每次起跳前都停一下', easier: '只做每 3 步起跳' },
  { id: 'hj-short7', dose: '6 次，休 2–3 分鐘', how: '直線 2 步接弧線 5 步。先低高度剪式跳，再背向過桿，桿子比最佳成績低 15cm 以上。', cue: '和 5 步一樣的最後三步', mistake: '多了兩步就衝太快', easier: '退回 5 步' },
  { id: 'hj-lowwalk', dose: '2 組 × 每腳 6 步，休 60 秒', how: '徒手弓步慢走，膝蓋保持彎曲，身體從擺動腿上面慢慢通過。', cue: '屁股不要忽高忽低', mistake: '膝蓋往內倒', easier: '蹲淺一點、扶著人走' },
  { id: 'hj-curverun', dose: '2–3 趟 × 30m，休 5 分鐘', how: '慢慢加速進彎道，最快的一段留在彎道 30m。第 4 階段再做。', cue: '又高又快，手放鬆', mistake: '為了快而跨大步', easier: '改八成速度' },
  { id: 'hj-runby', dose: '4–5 趟，休 2 分鐘', how: '跑完整助跑，不起跳。手機放在固定位置錄影，記起跳腳落點和總時間。', cue: '開頭放鬆，越跑越快', mistake: '一開始衝太快，後面變慢', easier: '先回到 5 步弧線' },
];

export const APPROACH_WORKOUTS = [
  { id: 'h07', name: '節奏與弧線（不過桿）', plan: ['三步節奏跑跳 6 趟', '弧線跑 6 趟', '直線轉弧線 5 趟', '5 步弧線跑過 5 趟'] },
  { id: 'h08', name: '助跑接起跳（第 2 階段起）', plan: ['三步節奏跑跳 4 趟', '全程助跑不起跳 4 趟', '5 步弧線輕跳 6 次'] },
  { id: 'h09', name: '短助跑 5 步到 7 步（第 3 階段起）', plan: ['三步節奏跑跳 4 趟', '1-3-5 步節奏起跳 5 次', '7 步助跑過桿 6 次'] },
];
export const APPROACH_WORKOUT_NOTE = '一週選兩堂，中間隔 48 小時以上，每堂技術約 20–25 分鐘。第 3 階段起用 H09 換掉 H08；所有過桿課合計一週最多 2 堂。';

export const APPROACH_FAULTS = [
  { see: '一入彎就切向桿子', why: '太早看桿子，彎得太急', fix: '直線轉弧線，加放方向標記' },
  { see: '上身折腰、頭往內倒', why: '用上半身硬傾', fix: '圓放大，弧線跑放慢' },
  { see: '最後一步很大、卡一下', why: '在找踏點，或刻意往下蹲', fix: '三步節奏，先拿掉起跳點標記' },
  { see: '起跳點忽前忽後', why: '第一步每次不一樣', fix: '固定起跑姿勢，多放第 1 步標記' },
  { see: '最後幾步變慢', why: '開頭衝太快', fix: '開頭放鬆，後面越跑越快' },
  { see: '起跳時腳踝往內倒', why: '腳放得太平行桿子，或最後突然急轉', fix: '降低速度，腳尖朝跑的方向；弧線跑順再加速' },
  { see: '跳進桿子裡', why: '起跳太靠近，或最後走成直線', fix: '5 步弧線跑過，再重新丈量' },
];

export const APPROACH_EVIDENCE = [
  { text: '前段逐步加大加快；最後兩步腳步要快；重心靠內傾與屈膝跑降低；起跳腳方向與腳踝受傷風險；弧線畫法。2007 年第 32 號技術報告，對象是成人男菁英；連結是同一計畫的說明。', label: 'Dapena、Ficklin 2007', url: 'https://ojs.ub.uni-konstanz.de/cpa/article/view/2670' },
  { text: '2017 世界決賽 10 名男選手：最後兩步的大小各半，一半選手起跳時腳踝往內倒。', label: 'Nicholson 等 2018 報告', url: 'https://www.researchgate.net/publication/326489934' },
  { text: '不同時期的 1-3-5 步起跳、短助跑與全助跑次數。菁英選手的教練安排，這裡已減量。', label: 'Bora 2012', url: 'https://lida.sport-iat.de/ta/Record/4041428?lng=en' },
  { text: '12–14 歲的教學順序：直線輕跳、弧線輕跳、5 步剪式、5 步背向、7 步背向。只讀到摘要。', label: 'Mühlbach 2007（Schiffer 2012 收錄）', url: 'https://sponet.de/sponet/Record/3046549?lng=en' },
  { text: '12–15 歲男生重訓加少量跳躍（每項 1–2 組 × 6–10 次、一週 2 次、共 6 週），立定跳遠進步 10.8cm，只做重訓是 2.2cm。', label: 'Faigenbaum 2007', url: 'https://pubmed.ncbi.nlm.nih.gov/24149486/' },
  { text: '國高中生助跑 9–11 步，直線 4–6 步、弧線 5 步。教練講義，只讀到搜尋摘錄。', label: '北谷靜雄 講義', url: 'http://www.takamatsu-tf.jp/img/file.pdf' },
  { text: '標記往外的距離：男 3.2–3.5m、女 2.9–3.2m。美國高中教練講義。', label: 'Kallenberger 2021', url: 'https://na.eventscloud.com/file_uploads/02c5394b053aaa1ba15c0c0fe5c58021_TheFundamentalsofHighJump-B.Kallenberger.pdf' },
  { text: '國中體育課以最後三步節奏為重點，跳高平均由 1.09m 進步到 1.18m。22 人，上課前後比較，只讀到摘要。', label: '吉田等 2018', url: 'https://doi.org/10.7219/jjses.38.1_39' },
  { text: '國中剪式跳課後，助跑平均變慢，最佳成績反而進步，所以先求節奏穩、再加速。只讀到摘要。', label: '吉田、藤田 2017', url: 'https://doi.org/10.5432/jjpehss.16047' },
  { text: '同一批成人男選手，弧線助跑的重心高度比直線多 5.5cm。13 人，只讀到摘要。', label: 'Sado 2022', url: 'https://doi.org/10.1249/MSS.0000000000002761' },
  { text: '弧線在最後幾步會收緊，讓身體帶出過桿的旋轉。2 名菁英選手，只讀到摘要。', label: 'Tan 2005', url: 'https://doi.org/10.1080/02640410400021534' },
  { text: '世界級選手失敗的那一跳，在最後幾步就和成功時不同；最後三步的節奏取自這篇。7 名男選手。', label: 'Nicholson 2024', url: 'https://doi.org/10.3389/fspor.2024.1352725' },
  { text: '直線 3–6 步、弧線 4–5 步，最後三步的節奏與練習順序。教練教材。', label: '日本田協國中指導手冊', url: 'https://www.jaaf.or.jp/files/upload/202003/jhs-003-006.pdf' },
  { text: '繞圈半徑 5–7m、入彎後 1m 加放標記。教練經驗。', label: '靜岡田協講習', url: 'https://shizuoka-jaaf.com/sidoyosei/5hj20.pdf' },
  { text: '助跑計時、全程助跑不起跳、過桿次數上限。教練教材。', label: 'LA84 跳高教材', url: 'https://www.bozemantrack.com/uploads/9/8/1/1/98115980/la84_high_jump.pdf' },
  { text: '肌力不足時從弧線做剪式跳，膝蓋可能受傷。教練提醒。', label: '澳洲田協短助跑練習', url: 'https://coachathletics.com.au/coaching-education/three-four-and-five-stride-approach-drills-for-the-high-jump' },
  { text: '入彎點計算公式與丈量步驟。幾何估計，原頁註明沒有經過研究驗證。', label: '澳洲田協助跑計算機', url: 'https://coachathletics.com.au/coaching-education/the-high-jump-approach-finding-where-to-start-the-curve' },
  { text: '用速度推算半徑的男女係數。成人菁英，不是期刊論文。', label: 'Dapena 2006', url: 'https://jesusdapena.com/imagenes-2/abstract-samples/High-Jump-Report-29-2006-Women.pdf' },
];

export const APPROACH_PLAN = {
  stagesTitle: '先練節奏和弧線，再加速',
  stages: APPROACH_STAGES,
  rules: [...APPROACH_RULES, '週數、趟數和過關標準是起始值，沒有研究直接測過，可依現場調整。'],
  keysTitle: '助跑六個重點',
  keys: APPROACH_KEYS,
  workoutsTitle: '每週選兩堂',
  workouts: APPROACH_WORKOUTS,
  workoutNote: APPROACH_WORKOUT_NOTE,
  seasons: APPROACH_SEASONS,
  seasonNote: '次數由成人菁英的安排往下調，1-3-5 步起跳加過桿，一堂合計先控制在 10–15 次；三步節奏的輕跳不算。',
  moves: APPROACH_MOVES,
  faults: APPROACH_FAULTS,
  evidence: APPROACH_EVIDENCE,
};
