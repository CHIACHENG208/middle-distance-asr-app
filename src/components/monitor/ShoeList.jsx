import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { SHOE_KINDS, usageByShoeName, usagePct } from '../../features/gear/gearModel';
import { useAthleteGear } from '../../features/gear/useAthleteGear';
import { deleteAthleteGear, toggleAthleteGearRetired } from '../../services/athleteSelfService';

const KIND_LABEL = Object.fromEntries(SHOE_KINDS.map((k) => [k.id, k.label]));
const TYPES = [{ id: 'trainer', label: '慢跑鞋', km: 700 }, { id: 'tempo', label: '間歇鞋', km: 450 }, { id: 'spike', label: '釘鞋', km: 160 }];
const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-track';

function Shoe({ name, kind, km, max, retired, children }) {
  const pct = usagePct(km, max);
  return (
    <li className={`space-y-1.5 py-3 ${retired ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-2"><strong className="min-w-0 truncate text-sm text-ink">{name}</strong><span className="shrink-0 text-xs text-muted">{kind}{retired ? '，沒在穿' : ''}</span><span className="ml-auto flex shrink-0 items-center">{children}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-subtle"><div className={`h-full ${pct >= 85 ? 'bg-track' : 'bg-ink/60'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
      <p className={`text-xs ${pct >= 85 ? 'font-bold text-track' : 'text-muted'}`}>跑了 {km} 公里，大約 {max} 公里要換{pct >= 100 ? '，該換了' : pct >= 85 ? '，快到了' : ''}</p>
    </li>
  );
}

/** 鞋子和里程。選手自己加的里程由訓練紀錄加總；教練加的可以手動補里程 */
export default function ShoeList({ athlete, onUpdateField }) {
  const own = useAthleteGear(athlete.id);
  const usage = useMemo(() => usageByShoeName(athlete.trainingLog || []), [athlete.trainingLog]);
  const [name, setName] = useState('');
  const [type, setType] = useState('trainer');
  const [busy, setBusy] = useState('');
  const gear = athlete.gear || [];
  const run = async (id, action) => {
    setBusy(id);
    try {
      await action();
      await own.reload();
    } finally {
      setBusy('');
    }
  };
  const add = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateField({ gear: [...gear, { id: `shoe-${Date.now()}`, name: name.trim(), type, distanceKm: 0, maxKm: TYPES.find((t) => t.id === type).km, status: 'active' }] });
    setName('');
  };
  const small = 'h-10 px-2.5 text-xs font-bold text-muted hover:text-ink disabled:opacity-40';
  const trash = 'flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-track disabled:opacity-40';
  const rows = own.missing ? [] : own.rows;
  return (
    <section data-guide="shoes" className="field-sheet p-4">
      <h3 className="text-base font-bold text-ink">鞋子</h3>
      <ul className="divide-y divide-line">
        {gear.map((g) => (
          <Shoe key={g.id} name={g.name} kind={TYPES.find((t) => t.id === g.type)?.label || '慢跑鞋'} km={g.distanceKm} max={g.maxKm}>
            <button type="button" onClick={() => onUpdateField({ gear: gear.map((x) => (x.id === g.id ? { ...x, distanceKm: Number((x.distanceKm + 5).toFixed(1)) } : x)) })} className={small}>加 5 公里</button>
            <button type="button" aria-label={`刪除 ${g.name}`} onClick={() => onUpdateField({ gear: gear.filter((x) => x.id !== g.id) })} className={trash}><Trash2 className="h-4 w-4" /></button>
          </Shoe>
        ))}
        {rows.map((s) => (
          <Shoe key={s.id} name={s.name} kind={KIND_LABEL[s.kind] || '其他'} km={usage.get(String(s.name || '').trim().toLowerCase()) || 0} max={s.maxKm} retired={s.retired}>
            <button type="button" disabled={busy === s.id} onClick={() => run(s.id, () => toggleAthleteGearRetired(s.id, !s.retired))} className={small}>{s.retired ? '又開始穿' : '不穿了'}</button>
            <button type="button" disabled={busy === s.id} aria-label={`刪除 ${s.name}`} onClick={() => run(s.id, () => deleteAthleteGear(s.id))} className={trash}><Trash2 className="h-4 w-4" /></button>
          </Shoe>
        ))}
      </ul>
      {!gear.length && !rows.length && <p className="py-3 text-sm text-muted">還沒有登記鞋子</p>}
      <form onSubmit={add} className="grid grid-cols-[1fr_auto_auto] gap-2 border-t border-line pt-3">
        <input aria-label="鞋子名稱" value={name} onChange={(e) => setName(e.target.value)} placeholder="鞋子名稱" className={field} />
        <select aria-label="種類" value={type} onChange={(e) => setType(e.target.value)} className={field}>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
        <button type="submit" disabled={!name.trim()} className="h-11 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink disabled:opacity-40">加入</button>
      </form>
    </section>
  );
}
