import NumberInput from '../../components/common/NumberInput';
import ModalPortal from '../../components/common/ModalPortal';
import { useState } from 'react';
import { X } from 'lucide-react';
import { PHASES, PROFILE_IDS, PROFILE_LABELS, QUALITIES, QUALITY_IDS } from '../../engine/core/periodization/periodRules';
import { defaultWeights, sumOf, toPercents, weightsOf } from '../../engine/core/periodization/periodSettings';

/** 各項目 × 各階段的預設比重。存檔後，之後每週都從這裡帶入 */
export default function WeightTableModal({ settings, initialProfile, onSave, onClose }) {
  const [profile, setProfile] = useState(initialProfile);
  const [draft, setDraft] = useState({});
  const row = (phase) => draft[profile]?.[phase] || weightsOf(settings, profile, phase);
  const put = (phase, next) => setDraft((p) => ({ ...p, [profile]: { ...p[profile], [phase]: next } }));
  const save = () => {
    const weights = { ...settings.weights };
    for (const [pid, phases] of Object.entries(draft)) {
      const next = { ...weights[pid] };
      for (const [phase, values] of Object.entries(phases)) {
        const clean = toPercents(values);
        const same = JSON.stringify(clean) === JSON.stringify(defaultWeights(pid, phase));
        // 三級跳沒存就會沿用跳遠的比重，所以還原成預設值時要存下來
        const keep = pid === 'triple' && Boolean(weights.horizontal);
        if ((same && !keep) || !Object.keys(clean).length) delete next[phase];
        else next[phase] = clean;
      }
      if (Object.keys(next).length) weights[pid] = next;
      else delete weights[pid];
    }
    onSave(weights);
  };
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/60 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="各項目比重表">
        <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden field-sheet text-xs">
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 text-ink">
          <h2 className="font-editorial-title text-base font-bold">各項目比重表</h2>
          <button type="button" aria-label="關閉" onClick={onClose} className="icon-btn flex h-10 w-10 items-center justify-center"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto bg-surface p-4">
          <label className="block font-bold text-ink">
            項目
            <select value={profile} onChange={(e) => setProfile(e.target.value)} className="mt-1 h-11 w-full rounded-xs border border-line bg-paper px-2 text-sm font-bold text-ink">
              {PROFILE_IDS.map((id) => <option key={id} value={id}>{PROFILE_LABELS[id]}{settings.weights[id] || draft[id] ? '（已調整）' : ''}</option>)}
            </select>
          </label>
          <table className="w-full table-fixed text-left">
            <thead>
              <tr className="border-b border-line">
                <th className="w-[4.75rem] py-2 text-muted">%</th>
                {PHASES.map((p) => <th key={p.id} className="py-2 text-center font-bold text-ink">{p.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {QUALITY_IDS.map((q) => (
                <tr key={q} className="border-b border-line/60">
                  <th className="py-1 font-bold text-ink">{QUALITIES[q].label}</th>
                  {PHASES.map(({ id }) => (
                    <td key={id} className="p-1">
                      <NumberInput min="0" max="100" inputMode="numeric" aria-label={`${QUALITIES[q].label} ${id}`} value={row(id)[q] ?? ''} placeholder="0" onChange={(e) => put(id, { ...row(id), [q]: e.target.value === '' ? 0 : Math.min(100, Math.max(0, Number(e.target.value))) })} className="h-10 w-full rounded-xs border border-line bg-paper text-center font-mono text-sm font-bold text-ink" />
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <th className="py-2 text-muted">合計</th>
                {PHASES.map(({ id }) => <td key={id} className={`text-center font-mono font-bold ${sumOf(row(id)) === 100 ? 'text-turf' : 'text-track'}`}>{sumOf(row(id))}</td>)}
              </tr>
            </tbody>
          </table>
          <p className="leading-relaxed text-muted">合計不是 100 時，存檔會依比例換算成 100。100m、800m、1500m 的預設值由文獻範例換算；其他項目是參考文獻後訂的設計值。</p>
        </div>
        <div className="flex gap-2 border-t border-line bg-paper p-3">
          <button type="button" onClick={() => setDraft((p) => ({ ...p, [profile]: Object.fromEntries(PHASES.map(({ id }) => [id, defaultWeights(profile, id)])) }))} className="h-11 rounded-xs border border-line bg-surface px-3 font-bold text-ink">還原這個項目</button>
          <button type="button" onClick={save} className="h-11 flex-1 rounded-xs bg-track font-bold text-white hover:bg-track-dark">儲存比重表</button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
}
