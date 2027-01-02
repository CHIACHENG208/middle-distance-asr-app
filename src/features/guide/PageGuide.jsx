import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp, X } from 'lucide-react';
import { findGuide, measure, rememberScroll } from './guideDom';
import { placeGuide } from './guideLayout';

/**
 * 操作教學：一步一步圈出畫面上的位置，只看不動，不會改到任何資料。
 * 一步是 { at, title, text }；at 對應畫面上的 data-guide。
 * optional：現在畫面上沒有就跳過這一步。none：沒有的時候改說這一句；or：這時候改圈哪裡。
 */
function Tour({ steps, done = '知道了', onClose }) {
  const [step, setStep] = useState(0);
  const [place, setPlace] = useState(null);
  const card = useRef(null);
  const frame = useRef(null);
  const next = useRef(null);
  const now = steps[step];
  const last = step === steps.length - 1;
  const go = useCallback((n) => setStep((s) => Math.max(0, Math.min(steps.length - 1, s + n))), [steps.length]);

  const settle = useCallback((scroll) => {
    if (!card.current) return;
    const size = { width: card.current.offsetWidth, height: card.current.offsetHeight };
    const real = findGuide(now.at);
    const el = real || (now.or ? findGuide(now.or) : null);
    const found = el ? measure(el, { cardH: size.height, scroll }) : { rect: null, region: null };
    setPlace({ ...placeGuide({ ...found, vw: window.innerWidth, vh: window.innerHeight, card: size, safeTop: parseFloat(getComputedStyle(frame.current).paddingTop) || 0 }), missing: !real });
  }, [now]);

  useLayoutEffect(() => {
    settle(true);
    next.current?.focus({ preventScroll: true });
    // 頂欄、分頁列有縮放動畫，圖表也會晚一點出來，停下來再量一次
    const timers = [150, 450].map((ms) => setTimeout(() => settle(true), ms));
    const again = () => settle(false);
    window.addEventListener('resize', again);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', again);
    };
  }, [settle]);

  useEffect(() => {
    const back = document.activeElement;
    const restore = rememberScroll();
    const still = (e) => !card.current?.contains(e.target) && e.preventDefault();
    window.addEventListener('wheel', still, { passive: false });
    window.addEventListener('touchmove', still, { passive: false });
    return () => {
      window.removeEventListener('wheel', still);
      window.removeEventListener('touchmove', still);
      restore();
      back?.focus?.({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Tab') {
      const all = [...card.current.querySelectorAll('button:not(:disabled)')];
      const at = all.indexOf(document.activeElement);
      e.preventDefault();
      all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
    }
  };

  const text = place?.missing && now.none ? now.none : now.text;
  return createPortal(
    <div ref={frame} className="no-print fixed inset-0 z-[120] pt-[env(safe-area-inset-top)] text-xs" role="dialog" aria-modal="true" aria-label="操作教學" onKeyDown={onKeyDown}>
      {place?.box ? <div aria-hidden="true" data-guide-box className="pointer-events-none fixed rounded-sm border-2 border-split transition-all duration-150" style={{ ...place.box, boxShadow: '0 0 0 9999px rgba(17,17,16,0.62)' }} /> : <div className="fixed inset-0 bg-[#111110]/60" />}
      <div ref={card} data-guide-card className="fixed max-h-[60dvh] w-[calc(100%-1.5rem)] max-w-[22.5rem] overflow-y-auto rounded-lg shadow-2xl bg-surface text-ink" style={place ? { left: place.card.left, top: place.card.top } : { left: 12, top: 12, visibility: 'hidden' }}>
        <div className="flex items-center justify-between border-b border-line bg-paper pl-4">
          <h2 className="text-sm font-bold">{now.title}</h2>
          <button type="button" aria-label="關閉教學" onClick={onClose} className="icon-btn flex h-11 w-11 shrink-0 items-center justify-center text-muted"><X className="h-4 w-4" /></button>
        </div>
        <p aria-live="polite" className="p-4 text-sm leading-relaxed">{text}</p>
        <div className="flex items-center gap-2 px-4 pb-4">
          <span className="font-mono text-muted">{step + 1}/{steps.length}</span>
          <button type="button" disabled={step === 0} onClick={() => go(-1)} className="ml-auto min-h-10 rounded-xs border border-line px-3 font-bold disabled:opacity-40">上一步</button>
          <button ref={next} type="button" onClick={() => (last ? onClose() : go(1))} className="min-h-10 rounded-xs bg-track px-4 font-bold text-white">{last ? done : '下一步'}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** 「教學」按鈕。resolve 在按下去的時候才決定要講哪些步驟，因為同一頁的不同分頁內容不一樣 */
export default function GuideButton({ resolve, watch = '', className = 'ml-1 border border-line bg-surface text-ink hover:border-ink' }) {
  const [guide, setGuide] = useState(null);
  const close = useCallback(() => setGuide(null), []);
  // 換頁就收起來
  useEffect(() => close(), [watch, close]);
  const open = () => {
    const found = resolve();
    const steps = (found?.steps || []).filter((s) => !s.optional || findGuide(s.at));
    if (steps.length) setGuide({ ...found, steps });
  };
  return (
    <>
      <button type="button" data-guide-open onClick={open} className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xs px-2.5 text-xs font-bold ${className}`}><CircleHelp className="h-3.5 w-3.5 text-track" />教學</button>
      {guide && <Tour steps={guide.steps} done={guide.done} onClose={close} />}
    </>
  );
}
