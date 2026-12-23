import { useState } from 'react';
import { isWindAffectedEvent } from '../../../engine/seasonEngine';
import BoardDialog from '../meet-board/BoardDialog';

const field = 'h-12 w-full rounded-xs border border-line bg-surface px-3 text-lg font-bold tabular-nums text-ink outline-none focus:border-track';

export default function RaceResultDialog({ entry, onSave, onClose }) {
  const [mark, setMark] = useState(entry.resultMark || '');
  const [wind, setWind] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!mark.trim() || saving) return;
    setSaving(true);
    const ok = await onSave(entry, mark.trim(), wind.trim());
    setSaving(false);
    if (ok) onClose();
  };
  return (
    <BoardDialog title={`${entry.eventName} ${entry.round || ''}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block space-y-1"><span className="text-sm font-bold">成績</span><input autoFocus required value={mark} onChange={(e) => setMark(e.target.value)} placeholder="例：11.42、4:18.50、5.82" className={field} /></label>
        {isWindAffectedEvent(entry.eventName) && <label className="block space-y-1"><span className="text-sm font-bold">風速（不知道可以空著）</span><input inputMode="text" value={wind} onChange={(e) => setWind(e.target.value)} placeholder="例：+1.2" className={field} /></label>}
        <button type="submit" disabled={saving || !mark.trim()} className="h-12 w-full rounded-xs bg-track text-base font-bold text-white disabled:opacity-40">{saving ? '儲存中…' : '存成績'}</button>
      </form>
    </BoardDialog>
  );
}
