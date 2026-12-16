import { useState } from 'react';
import { CalendarCheck, ChevronDown } from 'lucide-react';
import { PHASES, PROFILE_IDS, PROFILE_LABELS } from '../../engine/core/periodization/periodRules';
import { defaultWeights, weightsOf } from '../../engine/core/periodization/periodSettings';
import { waveText } from '../../engine/core/periodization/periodContext';
import SlotEditor from './SlotEditor';
import WeightEditor from './WeightEditor';
import WeightTableModal from './WeightTableModal';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function Step({ title, hint, className = '', children }) {
  return (
    <div className={`space-y-2 ${className}`}>
      <div>
        <h3 className="text-sm font-bold text-ink">{title}</h3>
        {hint && <p className="mt-0.5 leading-relaxed text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function MeetForm({ onAdd }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  return (
    <div className="flex flex-wrap gap-2 rounded-xs border border-sand/40 bg-sand-tint p-2.5">
      <span className="w-full text-ink">填下一場主要比賽，系統會自動倒推階段與減量。</span>
      <input type="text" aria-label="比賽名稱" value={name} onChange={(e) => setName(e.target.value)} placeholder="比賽名稱" className="h-10 min-w-0 flex-1 basis-32 rounded-xs border border-line bg-surface px-2 text-ink" />
      <input type="date" aria-label="比賽日期" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xs border border-line bg-surface px-2 font-mono text-ink" />
      <button type="button" disabled={!date} onClick={() => onAdd({ name: name.trim() || '主要比賽', date })} className="h-10 rounded-xs bg-ink px-3 font-bold text-white disabled:opacity-40">加入</button>
    </div>
  );
}

/** 設定這週的階段、比重、時段，然後產生初版 */
export default function PeriodSetupCard({ planner, athleteCount, hasSessions, onSaveSettings, onAddMeet, showToast }) {
  const { settings, season, profile, phase, weekInPhase, weights, chosen, env, exam, history, others, setPeriod } = planner;
  const [open, setOpen] = useState(!hasSessions);
  const [tableOpen, setTableOpen] = useState(false);
  const meet = season.meet;
  const phaseLabel = PHASES.find((p) => p.id === phase).label;
  const saved = weightsOf(settings, profile, phase);
  const saveSettings = (patch, text) => {
    onSaveSettings({ ...settings, ...patch });
    showToast?.(text);
  };
  const generate = () => {
    const { placed, lockedCount, empty } = planner.makeDraft();
    setOpen(false);
    showToast?.(`已排好 ${placed} 堂${lockedCount ? `，保留你排的 ${lockedCount} 堂` : ''}${empty ? `；${empty} 個時段留空，量已足夠` : ''}`);
  };
  const why = !meet
    ? '還沒有賽程，先沿用上週的階段'
    : season.afterMeet ? '剛比完賽，這週先恢復' : season.weeksToMeet === 0 ? `本週比賽：${meet.name}` : `距離「${meet.name}」${season.weeksToMeet} 週`;

  return (
    <section className="no-print field-sheet overflow-hidden text-xs">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex min-h-12 w-full items-center justify-between gap-2 bg-paper px-4 py-3 text-left">
        <span>
          <span className="block font-editorial-title text-sm font-bold text-ink">週期化排課</span>
          <span className="text-muted">{PROFILE_LABELS[profile]} · {phaseLabel} · {waveText(weekInPhase)} · 本週量 {Math.round(env.wave * 100)}%</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="space-y-5 border-t border-line p-4">
          {!meet && <MeetForm onAdd={onAddMeet} />}
          <div className="grid content-start gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
              <Step title="1. 階段與項目" hint={why}>
                <div className="grid grid-cols-3 gap-1.5">
                  {PHASES.map((p) => (
                    <button key={p.id} type="button" aria-pressed={phase === p.id} onClick={() => setPeriod({ phase: p.id, weights: undefined, weekInPhase: undefined })} className={`min-h-11 rounded-xs border px-1 font-bold ${phase === p.id ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}>{p.label}</button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="font-bold text-muted">項目
                    <select value={profile} onChange={(e) => setPeriod({ profile: e.target.value, weights: undefined })} className="mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink">
                      {PROFILE_IDS.map((id) => <option key={id} value={id}>{PROFILE_LABELS[id]}</option>)}
                    </select>
                  </label>
                  <label className="font-bold text-muted">這個階段第幾週
                    <select value={weekInPhase} onChange={(e) => setPeriod({ weekInPhase: Number(e.target.value) })} className="mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink">
                      {Array.from({ length: Math.max(12, weekInPhase) }, (_, i) => <option key={i} value={i + 1}>{waveText(i + 1)}</option>)}
                    </select>
                  </label>
                </div>
                {others.length > 0 && <p className="leading-relaxed text-sand">勾選的選手還有 {others.map((o) => `${PROFILE_LABELS[o.id]}${o.names.length ? `（${o.names.join('、')}）` : ''}`).join('、')}，重點不同，建議另開一份課表。</p>}
                {exam && <p className="text-sand">這週遇到{exam.label || '考試週'}，量自動降到七成。</p>}
                {history.result.n >= 3 && (
                  <p className="text-ink">上週回報 {history.result.n} 筆{history.result.completion !== null ? `，平均完成 ${Math.round(history.result.completion)}%` : ''}{history.result.rpeGap !== null ? `，強度比預期${history.result.rpeGap >= 0 ? '高' : '低'} ${Math.abs(history.result.rpeGap).toFixed(1)}` : ''}。{history.hold ? '這週先不加量。' : '可以照計畫走。'}</p>
                )}
              </Step>

            <Step className="lg:col-start-2 lg:row-span-2 lg:row-start-1" title="2. 訓練比重" hint="調一項，其他會自動補到 100%。按鎖頭可以固定某一項。">
              <WeightEditor weights={weights} onChange={(next) => setPeriod({ weights: next })} />
              <div className="flex flex-wrap gap-2 pt-1">
                {!same(weights, saved) && (
                  <>
                    <button type="button" onClick={() => saveSettings({ weights: { ...settings.weights, [profile]: { ...settings.weights[profile], [phase]: weights } } }, `已存成 ${PROFILE_LABELS[profile]}${phaseLabel}的預設比重`)} className="min-h-10 rounded-xs border border-track/40 bg-track-tint px-3 font-bold text-track">存成預設比重</button>
                    <button type="button" onClick={() => setPeriod({ weights: undefined })} className="min-h-10 px-2 font-bold text-muted">還原</button>
                  </>
                )}
                {same(weights, saved) && !same(saved, defaultWeights(profile, phase)) && <span className="self-center text-muted">使用你存的比重</span>}
                <button type="button" onClick={() => setTableOpen(true)} className="min-h-10 rounded-xs border border-line bg-surface px-3 font-bold text-ink">編輯各項目比重表</button>
              </div>
            </Step>

              <Step title="3. 什麼時候練" hint={`一週 ${new Set(chosen.map((s) => s.day)).size} 天、${chosen.length} 練`}>
                <SlotEditor slots={chosen} onChange={(slots) => setPeriod({ slots })} />
                <div className="flex flex-wrap items-center gap-2">
                  {!same(chosen, settings.slots) && (
                    <>
                      <button type="button" onClick={() => saveSettings({ slots: chosen }, '已存成預設時段')} className="min-h-10 rounded-xs border border-track/40 bg-track-tint px-3 font-bold text-track">存成預設時段</button>
                      <button type="button" onClick={() => setPeriod({ slots: undefined })} className="min-h-10 px-2 font-bold text-muted">還原</button>
                    </>
                  )}
                  <label className="ml-auto flex items-center gap-2 font-bold text-muted">高強度課最多
                    <select value={env.keyCap} onChange={(e) => { setPeriod({ keyCap: undefined }); onSaveSettings({ ...settings, keyCap: Number(e.target.value) }); }} className="h-10 rounded-xs border border-line bg-surface px-2 font-bold text-ink">
                      {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} 堂</option>)}
                    </select>
                  </label>
                </div>
              </Step>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line bg-surface px-4 py-3">
        <button type="button" disabled={!athleteCount || !chosen.length} onClick={generate} className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xs bg-track px-4 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-40 sm:flex-none">
          <CalendarCheck className="h-4 w-4" />{hasSessions ? '重排，保留我改過的' : '產生本週初版'}
        </button>
        {!athleteCount && <span className="text-muted">先在上面勾選選手</span>}
      </div>

      {tableOpen && <WeightTableModal settings={settings} initialProfile={profile} onClose={() => setTableOpen(false)} onSave={(next) => { setPeriod({ weights: undefined }); saveSettings({ weights: next }, '已儲存比重表'); setTableOpen(false); }} />}
    </section>
  );
}
