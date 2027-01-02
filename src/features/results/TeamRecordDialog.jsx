import { useState } from 'react';
import BoardDialog from '../race-day/meet-board/BoardDialog';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track';
const ROWS = [['mark', '成績', '例：11.20'], ['holderName', '誰跑的', ''], ['year', '哪一年', '例：114'], ['meetName', '哪場比賽', '可以不填']];

/** 隊史紀錄。四格都清空再存，等於刪掉這筆 */
export default function TeamRecordDialog({ sec, onSave, onClose }) {
  const [form, setForm] = useState({ mark: '', holderName: '', year: '', meetName: '', ...(sec.teamRecord || {}) });
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const ok = await onSave(sec, Object.fromEntries(ROWS.map(([k]) => [k, String(form[k] || '').trim()])));
    setSaving(false);
    if (ok) onClose();
  };
  return (
    <BoardDialog title={`${sec.sex === 'female' ? '國女' : '國男'} ${sec.event} 隊史紀錄`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {ROWS.map(([key, label, hint], i) => (
          <label key={key} className="block space-y-1"><span className="text-sm font-bold">{label}</span><input autoFocus={i === 0} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} placeholder={hint} className={field} /></label>
        ))}
        <button type="submit" disabled={saving} className="h-12 w-full rounded-xs bg-track text-base font-bold text-white hover:bg-track-dark disabled:opacity-40">{saving ? '儲存中…' : '儲存'}</button>
        {sec.teamRecord && <button type="button" onClick={async () => (await onSave(sec, {})) && onClose()} className="btn-risk h-11 w-full text-sm font-bold text-muted hover:text-track">刪掉這筆紀錄</button>}
      </form>
    </BoardDialog>
  );
}
