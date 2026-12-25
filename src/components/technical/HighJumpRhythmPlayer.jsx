import React, { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { RHYTHM_SPEEDS, rhythmOf } from '../../engine/highJumpPreset';

const LEAD = [0, 0.6]; // 兩聲預備
const LEAD_SEC = 1.2;
const GAP_SEC = 2.5; // 每趟之間
const ROUNDS = 3;

function beep(ctx, time, { freq, gain, length = 0.07 }) {
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.frequency.value = freq;
  vol.gain.setValueAtTime(gain, time);
  vol.gain.exponentialRampToValueAtTime(0.001, time + length);
  osc.connect(vol).connect(ctx.destination);
  osc.start(time);
  osc.stop(time + length);
}

/** 把 9／11 步的節奏放成聲音，畫面同步亮起目前第幾步 */
export default function HighJumpRhythmPlayer({ steps, initialSpeed = 'normal', onSpeedChange }) {
  const [speed, setSpeed] = useState(initialSpeed);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [noSound, setNoSound] = useState(false);
  const run = useRef({ ctx: null, frame: 0 });
  const beats = rhythmOf(steps, speed);

  const stop = () => {
    cancelAnimationFrame(run.current.frame);
    run.current.ctx?.close().catch(() => {}); // 刻意不提示：只是關閉聲音，已關閉時重複關不影響使用
    run.current = { ctx: null, frame: 0 };
    setPlaying(false);
    setActive(0);
  };
  useEffect(() => stop, []); // 離開頁面就停
  useEffect(() => { if (run.current.ctx) stop(); }, [steps]);

  const play = async () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { setNoSound(true); return; }
    const ctx = new Ctx();
    run.current.ctx = ctx;
    setPlaying(true);
    await ctx.resume();
    if (run.current.ctx !== ctx) return;
    const begin = ctx.currentTime + 0.1;
    const length = LEAD_SEC + beats[beats.length - 1].at + GAP_SEC;
    for (let r = 0; r < ROUNDS; r += 1) {
      const t0 = begin + r * length;
      LEAD.forEach((t) => beep(ctx, t0 + t, { freq: 440, gain: 0.15, length: 0.12 }));
      beats.forEach((b) => beep(ctx, t0 + LEAD_SEC + b.at, { freq: b.last3 ? 1320 : b.part === 'curve' ? 990 : 740, gain: b.last3 ? 0.6 : 0.35 }));
    }
    const tick = () => {
      const now = ctx.currentTime - begin;
      if (now >= ROUNDS * length - GAP_SEC + 0.4) { stop(); return; }
      const t = (now % length) - LEAD_SEC;
      const last = beats[beats.length - 1];
      setActive(now < 0 || t < 0 || t > last.at + 0.6 ? 0 : beats.filter((b) => b.at <= t).length);
      run.current.frame = requestAnimationFrame(tick);
    };
    tick();
  };

  if (!beats) return null;
  return (
    <div className="space-y-3">
      <ol aria-label={`${steps} 步節奏`} className="flex flex-wrap gap-x-5 gap-y-2">
        {['straight', 'curve'].map((part) => (
          <li key={part}>
            <div className="text-xs font-bold text-muted mb-1">{part === 'straight' ? '直線' : '弧線'}</div>
            <ol className="flex gap-1">
              {beats.filter((b) => b.part === part).map((b) => (
                <li key={b.step} data-beat={b.step} className="flex flex-col items-center">
                  <span className={`w-8 h-10 rounded-xs border-2 flex items-center justify-center text-base font-extrabold ${
                    active === b.step ? 'bg-split border-split text-ink' : b.last3 ? 'bg-track border-track text-white' : part === 'curve' ? 'bg-sand-tint border-sand text-sand' : 'bg-paper border-line text-ink'
                  }`}>{b.count}</span>
                  <span className="text-[0.6875rem] text-muted mt-0.5">{b.takeoffFoot ? '跳' : '擺'}</span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted leading-relaxed">
        紅色是最後三步「噠—噠噠」。「跳」是起跳腳，「擺」是擺動腳；第一步踩起跳腳。
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={playing ? stop : play} className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xs bg-track hover:bg-track-dark text-white text-sm font-bold">
          {playing ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}{playing ? '停止' : '播放節奏'}
        </button>
        <div role="group" aria-label="播放速度" className="wk-seg flex rounded-full p-1">
        {RHYTHM_SPEEDS.map((s) => (
          <button key={s.id} type="button" aria-pressed={speed === s.id} onClick={() => { if (playing) stop(); setSpeed(s.id); onSpeedChange?.(s.id); }} className={`h-9 min-w-11 rounded-full px-2 text-sm font-bold ${speed === s.id ? 'wk-seg-on text-ink' : 'text-muted'}`}>{s.label}</button>
        ))}
        </div>
      </div>
      {noSound && <p className="text-xs text-track">這個瀏覽器不能播放聲音，請照上面的數字喊。</p>}
    </div>
  );
}
