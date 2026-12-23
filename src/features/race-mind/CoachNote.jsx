import { useEffect, useState } from 'react';

/** 比賽前教練想說的話。教練預覽時直接在這裡打；選手只看得到寫好的字 */
export default function CoachNote({ value, editable, groupName, onSave }) {
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(value), [value]);
  if (!editable) return value ? <p className="whitespace-pre-line border-t border-line pt-4 text-base text-ink">{value}</p> : null;
  const changed = draft.trim() !== value;
  const save = async () => {
    setSaving(true);
    await onSave(draft.trim());
    setSaving(false);
  };
  return (
    <div className="space-y-2 border-t border-line pt-4">
      <textarea aria-label={`寫給${groupName}`} rows={3} maxLength={200} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`寫給${groupName}，空著就不會顯示`} className="w-full resize-none rounded-xs border border-line bg-surface p-3 text-base text-ink outline-none focus:border-track placeholder:text-muted" />
      {changed && <button type="button" disabled={saving} onClick={save} className="h-11 rounded-xs bg-track px-5 text-sm font-bold text-white disabled:opacity-40">{saving ? '儲存中…' : '儲存'}</button>}
    </div>
  );
}
