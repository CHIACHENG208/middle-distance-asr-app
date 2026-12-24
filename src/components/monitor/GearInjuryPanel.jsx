import { useState } from 'react';
import { NO_MEDICAL_RECORD_PLACEHOLDER } from '../../constants/legalTexts';
import AthletePainHistoryCard from './AthletePainHistoryCard';
import RtpStageSelector from './RtpStageSelector';
import ShoeList from './ShoeList';

const LEVELS = [{ id: 'normal', label: '正常', on: 'bg-ink text-white' }, { id: 'tight', label: '緊繃', on: 'bg-sand text-white' }, { id: 'pain', label: '會痛', on: 'bg-track text-white' }];
const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-track';

/** 傷痛和鞋子。疲勞、痠痛的分數用「代填回報」填，這裡不放第二個入口 */
export default function GearInjuryPanel({ analytics, onUpdateField }) {
  const { athlete } = analytics;
  const [part, setPart] = useState('');
  const parts = athlete.injuryStatus || [];
  const patch = (index, change) => onUpdateField({ injuryStatus: parts.map((x, i) => (i === index ? { ...x, ...change } : x)) });
  const add = (e) => {
    e.preventDefault();
    if (!part.trim()) return;
    onUpdateField({ injuryStatus: [...parts, { part: part.trim(), level: 'normal', note: '' }] });
    setPart('');
  };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <AthletePainHistoryCard athleteId={athlete.id} />
        <section data-guide="parts" className="field-sheet p-4">
          <h3 className="text-base font-bold text-ink">教練記錄的部位</h3>
          <p className="text-xs text-muted">標「會痛」之後，排課會提醒你。{NO_MEDICAL_RECORD_PLACEHOLDER}</p>
          <ul className="mt-2 divide-y divide-line">
            {parts.map((item, i) => (
              <li key={`${item.part}-${i}`} className="space-y-2 py-3">
                <div className="flex items-center justify-between gap-2">
                  <strong className="min-w-0 truncate text-sm text-ink">{item.part}</strong>
                  <div className="flex shrink-0 overflow-hidden rounded-xs border border-line">{LEVELS.map((l) => <button key={l.id} type="button" aria-pressed={item.level === l.id} onClick={() => patch(i, { level: l.id })} className={`h-10 px-3 text-sm font-bold ${item.level === l.id ? l.on : 'text-muted hover:text-ink'}`}>{l.label}</button>)}</div>
                </div>
                {(item.level !== 'normal' || item.note) && <input aria-label={`${item.part}說明`} value={item.note || ''} onChange={(e) => patch(i, { note: e.target.value })} placeholder="例：起跑時會緊，今天不衝刺" className={field} />}
              </li>
            ))}
          </ul>
          <form onSubmit={add} className="flex gap-2 border-t border-line pt-3">
            <input aria-label="新部位" value={part} onChange={(e) => setPart(e.target.value)} placeholder="加一個部位，例：右小腿" className={field} />
            <button type="submit" disabled={!part.trim()} className="h-11 shrink-0 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink disabled:opacity-40">加入</button>
          </form>
        </section>
        <RtpStageSelector athlete={athlete} onUpdateField={onUpdateField} />
      </div>
      <ShoeList athlete={athlete} onUpdateField={onUpdateField} />
    </div>
  );
}
