// 等雲端回答最久 15 秒（起始值，和週課表一樣）；時間到算沒傳出去，改存在手機
export const SAVE_WAIT_MS = 15000;

/** 訊號很弱時請求會一直卡著：超過時間就當成沒傳出去 */
export function withDeadline(promise, ms = SAVE_WAIT_MS) {
  let timer;
  const late = new Promise((_, no) => {
    timer = setTimeout(() => no(Object.assign(new Error('等太久沒有回應'), { code: 'TIMEOUT' })), ms);
  });
  return Promise.race([Promise.resolve(promise), late]).finally(() => clearTimeout(timer));
}
