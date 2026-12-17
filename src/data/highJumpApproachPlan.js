/**
 * 跳高助跑訓練步驟。對象是國中生背向跳。
 * 週數、過關標準、趟數是依場地時間與安全訂的起始值（設計值），沒有研究直接測過；教練可依現場調整。
 * 動作 id 對應 exerciseLibrary，課表 id 對應 eventWorkouts。
 */
export const APPROACH_STAGES = [
  { id: 1, name: '節奏和內傾', weeks: '約 2 週', train: '三步節奏、弧線跑、蛇形跑', pass: '5 趟有 4 趟最後兩步明顯變快，身體一直線、不折腰', note: '這階段助跑接起跳的課，先改做三步節奏、低高度剪式跳和立定背向跳。' },
  { id: 2, name: '五步弧線', weeks: '約 2 週', train: '5 步弧線跑過、5 步弧線輕跳', pass: '5 趟有 4 趟起跳點差距在 20cm 內', check: ['takeoff'] },
  { id: 3, name: '八步組合', weeks: '約 3 週', train: '直線 3 步接弧線 5 步，量個人標記', pass: '入彎點和起跳點都在 20cm 內，5 趟有 4 趟', check: ['takeoff', 'curve'] },
  { id: 4, name: '加速和過桿', weeks: '到比賽前', train: '全程助跑計時、過桿', pass: '5 趟時間相差 0.2 秒以內，節奏沒亂', check: ['takeoff', 'curve', 'time'] },
];

export const APPROACH_RULES = [
  '沒過關就留在原階段，不趕進度；遇到段考、放假就順延。',
  '比賽前 2 週不改步數和標記。',
  '8 步穩定、最後幾步還能加速，再考慮 10 步。',
  '長高、換鞋或速度明顯進步後，重新丈量。',
  '節奏散掉、連續 2 趟起跳點差 20cm 以上，或膝蓋、小腿、腳踝會痛，就停。',
];

export const APPROACH_MOVES = [
  { id: 'hj-rhythm', dose: '6 趟，走回休息', how: '慢跑進入，最後三步踩「噠—噠噠」，輕輕往上跳，原地落地。', cue: '最後兩步像快拍兩下地板', mistake: '最後一步跨太大', easier: '先用走的，邊走邊拍手打節奏' },
  { id: 'hj-curve', dose: '6 趟，用六到七成力，休 60–90 秒', how: '地上畫半徑 7m 的圓，跑半圈；穩了再縮到 6m、5m。助跑方向 4 趟、反方向 2 趟。', cue: '整個人像騎腳踏車過彎一樣倒', mistake: '只有頭或肩膀往內', easier: '圓放大、速度放慢' },
  { id: 'hj-snake', dose: '4 趟，休 90 秒', how: '放 5–6 個角錐，間隔先用 4–5m，繞外側跑，進彎時加快。', cue: '看前面的角錐，不看腳', mistake: '進彎時踩小碎步、減速', easier: '角錐拉開一點' },
  { id: 'hj-transition', dose: '5 趟，休 90 秒', how: '直線跑 3 步，再進弧線跑 5 步，不起跳、直接跑過。入彎點放一個標記，沿弧線往前 1m 再放一個。', cue: '從標記外側滑進彎道', mistake: '突然轉向、直接切向桿子', easier: '弧線半徑放大' },
  { id: 'hj-curve5', dose: '5 趟，休 90 秒', how: '只跑弧線的 5 步，不起跳，看起跳腳落在哪裡。', cue: '一直跑到底，不要停下來找點', mistake: '快到起跳點才調整步伐', easier: '拿掉起跳點標記，只看落點' },
  { id: 'hj-pop', dose: '6 次，休 60–90 秒', how: '跑 5 步弧線後往正上方跳，手去碰目標；不過桿，或只放很低的軟繩。', cue: '往天花板跳，不往桿子跳', mistake: '身體倒向桿子', easier: '膝蓋會痛就只跑過、不起跳' },
  { id: 'hj-runby', dose: '4–5 趟，休 2 分鐘', how: '跑完整助跑，不起跳。手機放在固定位置錄影，記起跳腳落點和總時間。', cue: '開頭放鬆，越跑越快', mistake: '一開始衝太快，後面變慢', easier: '先回到 5 步弧線' },
];

export const APPROACH_WORKOUTS = [
  { id: 'h07', name: '節奏與弧線（不過桿）', plan: ['三步節奏跑跳 6 趟', '弧線跑 6 趟', '直線轉弧線 5 趟', '5 步弧線跑過 5 趟'] },
  { id: 'h08', name: '助跑接起跳（第 2 階段起）', plan: ['三步節奏跑跳 4 趟', '全程助跑不起跳 4 趟', '5 步弧線輕跳 6 次'] },
];
export const APPROACH_WORKOUT_NOTE = '一週各一堂，中間隔 48 小時以上，每堂技術約 20–25 分鐘。第 3 階段起，輕跳可改成短助跑過桿 8 次；所有過桿課合計一週最多 2 堂。';

export const APPROACH_FAULTS = [
  { see: '一入彎就切向桿子', why: '太早看桿子，彎得太急', fix: '直線轉弧線，加放方向標記' },
  { see: '上身折腰、頭往內倒', why: '用上半身硬傾', fix: '圓放大，弧線跑放慢' },
  { see: '最後一步很大、卡一下', why: '在找踏點，或刻意往下蹲', fix: '三步節奏，先拿掉起跳點標記' },
  { see: '起跳點忽前忽後', why: '第一步每次不一樣', fix: '固定起跑姿勢，多放第 1 步標記' },
  { see: '最後幾步變慢', why: '開頭衝太快', fix: '開頭放鬆，後面越跑越快' },
  { see: '跳進桿子裡', why: '起跳太靠近，或最後走成直線', fix: '5 步弧線跑過，再重新丈量' },
];

export const APPROACH_EVIDENCE = [
  { text: '國中體育課以最後三步節奏為重點，跳高平均由 1.09m 進步到 1.18m。22 人，上課前後比較，只讀到摘要。', label: '吉田等 2018', url: 'https://doi.org/10.7219/jjses.38.1_39' },
  { text: '國中剪式跳課後，助跑平均變慢，最佳成績反而進步，所以先求節奏穩、再加速。只讀到摘要。', label: '吉田、藤田 2017', url: 'https://doi.org/10.5432/jjpehss.16047' },
  { text: '同一批成人男選手，弧線助跑的重心高度比直線多 5.5cm。13 人，只讀到摘要。', label: 'Sado 2022', url: 'https://doi.org/10.1249/MSS.0000000000002761' },
  { text: '弧線在最後幾步會收緊，讓身體帶出過桿的旋轉。2 名菁英選手，只讀到摘要。', label: 'Tan 2005', url: 'https://doi.org/10.1080/02640410400021534' },
  { text: '世界級選手失敗的那一跳，在最後幾步就和成功時不同。7 名男選手。', label: 'Nicholson 2024', url: 'https://doi.org/10.3389/fspor.2024.1352725' },
  { text: '直線 3–6 步、弧線 4–5 步，最後三步的節奏與練習順序。教練教材。', label: '日本田協國中指導手冊', url: 'https://www.jaaf.or.jp/files/upload/202003/jhs-003-006.pdf' },
  { text: '繞圈半徑 5–7m、入彎後 1m 加放標記。教練經驗。', label: '靜岡田協講習', url: 'https://shizuoka-jaaf.com/sidoyosei/5hj20.pdf' },
  { text: '助跑計時、全程助跑不起跳、過桿次數上限。教練教材。', label: 'LA84 跳高教材', url: 'https://www.bozemantrack.com/uploads/9/8/1/1/98115980/la84_high_jump.pdf' },
  { text: '肌力不足時從弧線做剪式跳，膝蓋可能受傷。教練提醒。', label: '澳洲田協短助跑練習', url: 'https://coachathletics.com.au/coaching-education/three-four-and-five-stride-approach-drills-for-the-high-jump' },
  { text: '入彎點計算公式與丈量步驟。幾何估計，原頁註明沒有經過研究驗證。', label: '澳洲田協助跑計算機', url: 'https://coachathletics.com.au/coaching-education/the-high-jump-approach-finding-where-to-start-the-curve' },
  { text: '用速度推算半徑的男女係數。成人菁英，不是期刊論文。', label: 'Dapena 2006', url: 'https://jesusdapena.com/imagenes-2/abstract-samples/High-Jump-Report-29-2006-Women.pdf' },
];
