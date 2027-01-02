/**
 * 從搜尋過去某一頁時，告訴那一頁要打開什麼、停在哪裡。
 * 只放記憶體，不寫進網址：重新整理或按返回時，不會又自己打開一次。
 */
const KEEP_MS = 12000; // 起始值：網路慢、頁面還在下載時也等得到
const listeners = new Set();
let job = null;

/** next：{ page, spot, press, ...頁面自己要用的 } */
export function sendTo(next) {
  job = next ? { ...next, at: Date.now(), taken: new Set() } : null;
  listeners.forEach((run) => run());
}

/** 每個名字只會收到一次；回傳取消的函式 */
export function onArrival(name, fn) {
  const run = () => {
    if (!job || job.taken.has(name) || Date.now() - job.at > KEEP_MS) return;
    if (name !== '*' && job.page !== name) return;
    job.taken.add(name);
    fn(job);
  };
  run();
  listeners.add(run);
  return () => listeners.delete(run);
}
