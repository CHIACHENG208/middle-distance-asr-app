import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import ModalPortal from '../../components/common/ModalPortal';
import { BREATH_TOTAL, FEELS, readyPlans, SAY_CUE, breathAt } from './mindModel';

const BIG = 'min-h-14 w-full rounded-md border border-white/40 px-4 text-lg font-bold text-white';

function Breath({ onDone }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setSec((Date.now() - start) / 1000), 200);
    return () => clearInterval(id);
  }, []);
  const b = breathAt(sec);
  useEffect(() => {
    if (b.done) onDone();
  }, [b.done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="text-base opacity-85">心跳變快是身體在準備，不是壞事。</p>
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        <div className="flex h-56 w-56 items-center justify-center">
          <div className={`flex h-56 w-56 items-center justify-center rounded-full border-2 border-white/60 ease-linear motion-safe:transition-transform ${b.phase === 'in' ? 'motion-safe:scale-100 motion-safe:duration-[4000ms]' : 'motion-safe:scale-[0.6] motion-safe:duration-[6000ms]'}`} />
          <div className="absolute text-center"><div className="text-3xl font-extrabold">{b.phase === 'in' ? '吸' : '慢慢吐'}</div><div className="mt-1 font-scoreboard text-4xl font-extrabold tabular-nums">{b.left}</div></div>
        </div>
        <p className="text-sm tabular-nums opacity-75">還有 {Math.max(0, Math.ceil(BREATH_TOTAL - sec))} 秒</p>
      </div>
      <button type="button" onClick={onDone} className={BIG}>可以了</button>
      <p className="mt-3 text-sm opacity-75">如果好幾天都睡不好、不想上場，跟教練或輔導老師說。</p>
    </>
  );
}

/** 全螢幕，一次一件事。先看現在的感覺，再照自己的順序走一遍 */
export default function ReadyScreen({ mind, onClose }) {
  const [stage, setStage] = useState('feel');
  const [index, setIndex] = useState(0);
  const steps = mind.steps;
  const plans = readyPlans(mind);
  const last = plans.length ? 'plans' : 'end';
  const go = () => setStage(steps.length ? 'steps' : last);
  const pick = (id) => {
    if (id === 'tight') setStage('breath');
    else if (id === 'flat') setStage('wake');
    else go();
  };
  const next = () => (index + 1 < steps.length ? setIndex(index + 1) : setStage(last));
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const step = steps[index];

  return (
    <ModalPortal>
      <div role="dialog" aria-modal="true" aria-label="上場前" className="fixed inset-0 z-[70] flex flex-col bg-ink px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <button type="button" aria-label="關閉" onClick={onClose} className="-mr-2 flex h-12 w-12 shrink-0 items-center justify-center self-end"><X className="h-6 w-6" /></button>
        {stage === 'feel' && (
          <div className="flex flex-1 flex-col justify-center gap-3">
            <h2 className="mb-3 text-3xl font-extrabold">現在覺得</h2>
            {FEELS.map((f) => <button key={f.id} type="button" onClick={() => pick(f.id)} className={BIG}>{f.label}</button>)}
          </div>
        )}
        {stage === 'breath' && <Breath onDone={go} />}
        {stage === 'wake' && (
          <>
            <div className="flex flex-1 flex-col justify-center gap-3"><h2 className="text-3xl font-extrabold leading-snug">原地快跑 10 秒<br />再跳 3 下</h2><p className="text-base opacity-85">動起來，身體就會醒。</p></div>
            <button type="button" onClick={go} className={BIG}>做完了</button>
          </>
        )}
        {stage === 'steps' && (
          <>
            <div className="flex flex-1 flex-col justify-center"><p className="font-scoreboard text-xl tabular-nums opacity-75">{index + 1}/{steps.length}</p><h2 className="mt-2 break-words text-4xl font-extrabold leading-snug">{step === SAY_CUE && mind.cue ? mind.cue : step}</h2></div>
            <button type="button" onClick={next} className={BIG}>{index + 1 < steps.length ? '下一個' : '好了'}</button>
          </>
        )}
        {stage === 'plans' && (
          <>
            <div className="flex flex-1 flex-col justify-center gap-8">{plans.map((p) => <p key={p.when}><span className="block text-xl opacity-75">如果{p.when}</span><strong className="mt-1 block break-words text-3xl font-extrabold leading-snug">我就{p.then}</strong></p>)}</div>
            <button type="button" onClick={() => setStage('end')} className={BIG}>記住了</button>
          </>
        )}
        {stage === 'end' && (
          <>
            <div className="flex flex-1 flex-col justify-center gap-3">{mind.focus && <p className="text-lg opacity-85">{mind.focus}</p>}<h2 className="break-words text-5xl font-extrabold leading-tight">{mind.cue || mind.focus || '上場'}</h2></div>
            <button type="button" onClick={onClose} className={BIG}>好了</button>
          </>
        )}
      </div>
    </ModalPortal>
  );
}
