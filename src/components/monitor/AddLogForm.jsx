import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { todayTaipei } from '../../utils/taipeiDate';
import { toNumberOrNull } from '../../utils/nullableNumber';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-track';
const EMPTY = { distanceKm: '', durationMin: '', avgHr: '', cr10: '', doms: '', note: '', shoeId: '' };
const Row = ({ label, children }) => <label className="block space-y-1"><span className="text-xs font-bold text-muted">{label}</span>{children}</label>;

/** 教練補登一筆訓練。欄位都從空的開始，不預填，避免按到就多一筆假紀錄 */
export default function AddLogForm({ gear = [], onAdd, onImport }) {
  const file = useRef(null);
  const [date, setDate] = useState(() => todayTaipei());
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const ready = Number(form.durationMin) > 0 && date;
  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    const km = Number(form.distanceKm) || 0;
    const min = Number(form.durationMin);
    const cr10 = toNumberOrNull(form.cr10); // 沒填就是沒有資料
    await onAdd({
      id: `log-${Date.now()}`, date, source: '手動登錄', shoeId: form.shoeId || undefined, shoeName: gear.find((g) => g.id === form.shoeId)?.name, note: form.note.trim() || '訓練',
      distanceKm: km > 0 ? km : undefined, durationMin: min, avgHr: Number(form.avgHr) || 0, cr10,
      srpeLoad: cr10 === null ? null : Number((cr10 * min).toFixed(1)), borg: cr10 === null ? null : Math.min(20, Math.max(6, Math.round(6 + cr10 * 1.4))), doms: toNumberOrNull(form.doms),
    }, { shoeId: form.shoeId, km });
    setBusy(false);
    setForm(EMPTY);
  };
  const pickFile = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (picked) await onImport(await picked.text());
  };
  return (
    <details data-guide="addlog" className="field-sheet">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-bold text-ink">補登一筆訓練</summary>
      <form onSubmit={submit} className="space-y-3 border-t border-line p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Row label="日期"><input type="date" required value={date} max={todayTaipei()} onChange={(e) => setDate(e.target.value)} className={field} /></Row>
          <Row label="時間（分）"><input inputMode="decimal" required value={form.durationMin} onChange={set('durationMin')} className={field} /></Row>
          <Row label="距離（公里）"><input inputMode="decimal" value={form.distanceKm} onChange={set('distanceKm')} className={field} /></Row>
          <Row label="吃力程度 0–10"><input inputMode="decimal" value={form.cr10} onChange={set('cr10')} className={field} /></Row>
          <Row label="平均心率"><input inputMode="numeric" value={form.avgHr} onChange={set('avgHr')} className={field} /></Row>
          <Row label="痠痛 1–5"><input inputMode="numeric" value={form.doms} onChange={set('doms')} className={field} /></Row>
          <Row label="鞋子"><select value={form.shoeId} onChange={set('shoeId')} className={field}><option value="">不指定</option>{gear.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Row>
          <Row label="練什麼"><input value={form.note} onChange={set('note')} placeholder="例：6×200m" className={field} /></Row>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!ready || busy} className="h-11 rounded-xs bg-track px-6 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-40">{busy ? '儲存中…' : '加入'}</button>
          <button type="button" onClick={() => file.current?.click()} className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink"><Upload className="h-4 w-4" />匯入手錶的 CSV</button>
          <input ref={file} type="file" accept=".csv,text/csv" onChange={pickFile} className="hidden" />
        </div>
      </form>
    </details>
  );
}
