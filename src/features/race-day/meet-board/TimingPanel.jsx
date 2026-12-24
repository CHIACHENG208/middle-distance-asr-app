import NumberInput from '../../../components/common/NumberInput';
import { setTiming, timingOf } from '../meetDayModel';

const FIELDS = [
  ['warmupMin', '檢錄前多久開始熱身'],
  ['arriveMin', '到場後放東西、找位置'],
  ['travelMin', '車程'],
  ['boardMin', '集合後多久發車'],
  ['tripGapMin', '集合時間差多久內搭同一車'],
  ['fieldMin', '田賽一項大概比多久（看撞場用）'],
  ['trackMin', '徑賽一項大概比多久（看撞場用）'],
];

/** 集合時間怎麼推出來的。每場比賽分開設定 */
export default function TimingPanel({ meet, onUpdate }) {
  const t = timingOf(meet);
  return (
    <details data-guide="timing" className="field-sheet px-4 py-3 text-sm">
      <summary className="flex min-h-8 cursor-pointer items-center font-bold text-ink">集合時間怎麼算<span className="ml-2 text-xs font-medium text-muted">車程 {t.travelMin} 分，熱身 {t.warmupMin} 分</span></summary>
      <div className="grid gap-x-8 gap-y-2 pt-3 sm:grid-cols-2">
        {FIELDS.map(([key, label]) => (
          <label key={key} className="flex items-center justify-between gap-3">
            <span className="text-muted">{label}</span>
            <span className="flex items-center gap-1.5">
              <NumberInput min={0} max={240} value={t[key]} onChange={(e) => e.target.value !== '' && onUpdate(setTiming(meet, { [key]: Math.max(0, Number(e.target.value) || 0) }))} className="h-11 w-20 rounded-xs border border-line bg-surface px-2 text-right font-bold tabular-nums text-ink" />分
            </span>
          </label>
        ))}
        <label className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-muted">集合地點</span>
          <input defaultValue={t.place} key={meet.id} onBlur={(e) => e.target.value.trim() !== t.place && onUpdate(setTiming(meet, { place: e.target.value.trim() }))} placeholder="例：校門口" className="h-11 w-full min-w-0 max-w-[14rem] rounded-xs border border-line bg-surface px-3 text-ink" />
        </label>
      </div>
      <p className="pt-3 text-xs text-muted">從最早一場的檢錄時間往回推。檢錄要提早多久，在「賽程」設定。</p>
    </details>
  );
}
