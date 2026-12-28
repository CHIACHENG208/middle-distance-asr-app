import { useState } from 'react';
import { confirmAction } from '../../components/common/ConfirmDialog';
import { Trash2 } from 'lucide-react';
import { QUALIFYING_STANDARDS_116_META, QUALIFYING_STANDARDS_116_VERSION, buildQualifyingStandardRows116 } from '../../data/qualifyingStandards116';
import { smallBtn } from '../coach-home/HomeCard';
import { coachCuesOf } from './raceCues';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track';
const SEX = [['male', '國男'], ['female', '國女']];

function Cues({ group, value, onSave }) {
  const [rows, setRows] = useState(() => [0, 1, 2].map((i) => value[i] || ''));
  const save = () => rows.join('\n') !== [0, 1, 2].map((i) => value[i] || '').join('\n') && onSave(rows.map((x) => x.trim()));
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 text-sm font-bold text-ink">{group.name}</legend>
      {rows.map((text, i) => <input key={i} aria-label={`${group.name}第 ${i + 1} 句`} maxLength={40} value={text} onChange={(e) => setRows((prev) => prev.map((x, k) => (k === i ? e.target.value : x)))} onBlur={save} placeholder={i === 0 ? '例：前 30m 頭低一點，慢慢起來' : ''} className={field} />)}
    </fieldset>
  );
}

/** 參賽標準，以及比賽當天選手手機上看到的教練提醒 */
export default function StandardsPanel({ standards, config, trainingGroups, onUpdate, showToast }) {
  const [sex, setSex] = useState('male');
  const [event, setEvent] = useState('');
  const [mark, setMark] = useState('');
  const saveStandards = (rows) => onUpdate({ qualifying_standards: rows, qualifying_standards_version: QUALIFYING_STANDARDS_116_VERSION }, { silent: true });
  const add = async (e) => {
    e.preventDefault();
    const name = event.trim();
    if (!name || !mark.trim()) return;
    const row = { id: `std116-${sex === 'female' ? 'g' : 'b'}-${name}-${Date.now()}`, label: '自訂標準', sex, event: name, mark: mark.trim(), year: '116' };
    if (await saveStandards([row, ...standards.filter((s) => !(s.event === name && s.sex === sex))])) {
      setMark('');
      showToast(`${sex === 'female' ? '國女' : '國男'} ${name} 標準改成 ${row.mark}`);
    }
  };
  const reset = async () => {
    const ok = await confirmAction({
      title: '要改回 116 年全中運預設標準嗎？',
      detail: '你自己調整過的參賽標準會被預設值覆蓋。',
      confirmLabel: '改回預設',
    });
    if (!ok) return;
    if (await saveStandards(buildQualifyingStandardRows116())) showToast('已改回 116 年全中運標準');
  };
  return (
    <div className="grid items-start gap-3.5 lg:grid-cols-2">
      <section className="field-sheet overflow-hidden">
        <div className="card-band flex min-h-[3rem] items-center justify-between gap-3 py-0.5 pl-4 pr-2">
          <h2 className="text-base font-black text-ink">參賽標準</h2>
          <button type="button" onClick={reset} className={smallBtn}>改回預設</button>
        </div>
        <div className="space-y-3 border-t border-line p-4">
          <p className="text-sm text-muted">預設是 116 年全中運國中組。選手和紀錄頁會照這裡算還差多少。</p>
          <form data-guide="std-edit" onSubmit={add} className="grid grid-cols-2 gap-2 sm:grid-cols-[6rem_1fr_1fr_auto]">
            <select aria-label="性別" value={sex} onChange={(e) => setSex(e.target.value)} className={field}>{SEX.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <input aria-label="項目" list="md-track-events-list" value={event} onChange={(e) => setEvent(e.target.value)} placeholder="項目" className={field} />
            <input aria-label="標準" value={mark} onChange={(e) => setMark(e.target.value)} placeholder="例：11.58" className={field} />
            <button type="submit" className="h-11 rounded-xs bg-track px-4 text-sm font-bold text-white hover:bg-track-dark">儲存</button>
          </form>
        </div>
        {SEX.map(([id, text]) => (
          <div key={id} className="border-t border-line">
            <h3 className="px-4 pt-3 text-sm font-bold text-muted">{text}</h3>
            <ul data-guide="std-list" className="grid px-2 pb-2 sm:grid-cols-2">
              {standards.filter((s) => s.sex === id).map((s) => (
                <li key={s.id} className="flex items-center gap-2 px-2 text-sm">
                  <span className="min-w-0 flex-1 truncate text-ink">{s.event}</span><strong className="tabular-nums text-ink">{s.mark}</strong>
                  <button type="button" aria-label={`刪除${text} ${s.event}標準`} onClick={async () => { if (await saveStandards(standards.filter((x) => x.id !== s.id))) showToast(`已刪除${text} ${s.event}標準`); }} className="flex h-10 w-9 items-center justify-center text-muted hover:text-track"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="border-t border-line px-4 py-3 text-xs text-muted">{QUALIFYING_STANDARDS_116_META.timingNote}</p>
      </section>
      <section data-guide="cues" className="field-sheet overflow-hidden">
        <h2 className="card-band flex min-h-[3rem] items-center px-4 text-base font-black text-ink">比賽當天的提醒</h2>
        <div className="space-y-4 border-t border-line p-4">
        <p className="text-sm text-muted">寫了就會出現在該組選手的比賽頁，一組最多三句。沒寫就不顯示。</p>
        {trainingGroups.map((g) => <Cues key={g.id} group={g} value={coachCuesOf(config, g.id)} onSave={async (rows) => { if (await onUpdate({ race_day_cues: { ...(config?.race_day_cues || {}), [g.id]: rows } }, { silent: true })) showToast('已儲存'); }} />)}
        </div>
      </section>
    </div>
  );
}
