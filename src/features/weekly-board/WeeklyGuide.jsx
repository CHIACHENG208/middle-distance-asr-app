import { useEffect, useState } from 'react';
import { CircleHelp, X } from 'lucide-react';

// target 對應畫面上的 data-guide；找不到（例如在手機面板裡）就只顯示說明
const STEPS = [
  { target: 'week', title: '先選哪一週、哪一份', text: '左右箭頭換週。每一份課表是一個分頁，按「＋新課表」再開一份。還沒發布的會標「未發布」，離開頁面也不會不見。' },
  { target: 'progress', title: '看開課進度', text: '全隊還有幾個人沒課表、這份排到哪裡、每天練多久，一眼看完。點組別可以直接勾那組還沒排的人。' },
  { target: 'athletes', title: '第 1 步：選手', text: '組別、項目都可以多選，勾一次就全部加進來，再個別增減。同項目排同一份，建議會比較準。' },
  { target: 'period', title: '第 2 步：週期', text: '填下一場比賽日期，系統會倒推現在是哪個階段。訓練比重、練習時段都能改，改好可以存成預設。' },
  { target: 'auto', title: '第 3 步：自動排一週', text: '依週期和比重排出初版。之後再按是「重排」，有鎖頭的課會留著不動。手機的這顆按鈕在「週期」和「建議」面板最下面。' },
  { target: 'board', title: '第 4 步：改課', text: '點任何一堂就會展開。「換一堂」列出適合的課，「改內容」自己編，「移到別天」會先告訴你間隔夠不夠。' },
  { target: 'suggest', title: '看建議', text: '間隔太近、高強度太多都會提醒，按「照這樣改」就套用。下面還會列出接下來可以排什麼。' },
  { target: 'undo', title: '改錯了按復原', text: '可以一步一步退回去。複製上週、套範本、刪除課表都在旁邊的「⋯」。' },
  { target: 'people', title: '看每個人的配速', text: '同一份課表，每個人的秒數和公斤數都不同。這裡可以複製成 LINE 文字或列印。' },
  { target: 'publish', title: '最後一步：發布', text: '按了發布，選手才看得到。之後再修改，要重新發布一次才會更新。' },
];

const find = (id) => [...document.querySelectorAll(`[data-guide="${id}"]`)].find((el) => el.getBoundingClientRect().width > 0) || null;

/** 操作教學：一步一步圈出畫面上的位置，不會動到任何資料 */
export default function WeeklyGuide() {
  const [step, setStep] = useState(null);
  const [box, setBox] = useState(null);
  const open = step !== null;
  const now = open ? STEPS[step] : null;

  useEffect(() => {
    if (!open) return undefined;
    const el = find(STEPS[step].target);
    const measure = () => {
      const r = el?.getBoundingClientRect();
      setBox(r ? { top: Math.max(4, r.top - 4), left: Math.max(4, r.left - 4), width: Math.min(r.width + 8, window.innerWidth - 8), height: Math.min(r.height + 8, window.innerHeight * 0.55) } : null);
    };
    el?.scrollIntoView({ block: el.getBoundingClientRect().height > window.innerHeight * 0.5 ? 'start' : 'nearest' });
    measure();
    const timer = setTimeout(measure, 200);
    const onKey = (e) => {
      if (e.key === 'Escape') setStep(null);
      if (e.key === 'ArrowRight') setStep((s) => Math.min(STEPS.length - 1, s + 1));
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener('resize', measure);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, step]);

  const last = step === STEPS.length - 1;
  // 說明卡放在圈起來的地方的另一側，不擋住
  const below = !box || box.top + box.height / 2 < window.innerHeight / 2;
  const place = !box ? { top: '30%' } : below ? { top: Math.min(box.top + box.height + 12, window.innerHeight - 240) } : { bottom: window.innerHeight - box.top + 12 };
  const left = box ? Math.max(12, Math.min(box.left, window.innerWidth - 372)) : Math.max(12, (window.innerWidth - 360) / 2);

  return (
    <>
      <button type="button" onClick={() => setStep(0)} className="ml-1 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-ink"><CircleHelp className="h-3.5 w-3.5 text-track" />教學</button>
      {open && (
        <div className="no-print fixed inset-0 z-[70] text-xs" role="dialog" aria-modal="true" aria-label="操作教學">
          {box ? <div aria-hidden="true" className="pointer-events-none fixed rounded-sm border-2 border-split transition-all duration-150" style={{ ...box, boxShadow: '0 0 0 9999px rgba(17,17,16,0.62)' }} /> : <div className="fixed inset-0 bg-ink/60" />}
          <div className="fixed w-[calc(100%-1.5rem)] max-w-[22.5rem] border border-ink bg-surface text-ink" style={{ ...place, left }}>
            <div className="flex items-center justify-between border-b border-line bg-paper pl-4">
              <h2 className="text-sm font-bold">{now.title}</h2>
              <button type="button" aria-label="關閉教學" onClick={() => setStep(null)} className="flex h-11 w-11 items-center justify-center text-muted"><X className="h-4 w-4" /></button>
            </div>
            <p className="p-4 text-sm leading-relaxed">{now.text}</p>
            <div className="flex items-center gap-2 px-4 pb-4">
              <span className="font-mono text-muted">{step + 1}/{STEPS.length}</span>
              <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="ml-auto min-h-10 rounded-xs border border-line px-3 font-bold disabled:opacity-40">上一步</button>
              <button type="button" onClick={() => setStep(last ? null : step + 1)} className="min-h-10 rounded-xs bg-track px-4 font-bold text-white">{last ? '開始排課' : '下一步'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
