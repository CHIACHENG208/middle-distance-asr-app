import { formatSecForInput, parseTimeToSec } from '../../engine/physiology';
import NumberInput from '../common/NumberInput';

const TONE = { red: 'text-track', amber: 'text-sand', green: 'text-turf' };
const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm font-bold tabular-nums text-ink outline-none focus:border-track';
const FIELDS = [['cadenceSpm', '步頻（步／分）', 1], ['gctMs', '觸地時間（毫秒）', 1], ['voCm', '上下起伏（公分）', 0.1], ['gctBalanceLeftPct', '左腳觸地（%）', 0.1], ['powerW', '跑步功率（瓦）', 1]];

/** 手錶的跑姿數據。沒有量的就空著，不顯示算出來的假數字 */
export default function BiomechanicsPanel({ analytics, onUpdateField }) {
  const { biomechanics: b, athlete } = analytics;
  const bio = athlete.biomechanics;
  const set = (key, value) => onUpdateField({ biomechanics: { ...bio, [key]: value } });
  const out = [
    bio.paceSecPerKm > 0 && bio.cadenceSpm > 0 && ['步幅', `${b.strideM} 公尺`, ''],
    bio.voCm > 0 && bio.cadenceSpm > 0 && bio.paceSecPerKm > 0 && ['起伏佔步幅', `${b.vrPct}%`, b.vrLabel, b.vrStatus],
    b.kLegKnM && ['腿部剛性', `${b.kLegKnM} kN/m`, '跑起來腿有多「硬」，越高越有彈性'],
    bio.gctMs > 0 && bio.gctBalanceLeftPct > 0 && ['左右觸地', `${b.gctBalanceLeftPct}／${b.gctBalanceRightPct}`, b.gctBalStatus === 'green' ? '左右差不多' : '左右差比較多', b.gctBalStatus],
    bio.powerW > 0 && ['每公斤功率', `${b.wPerKg} 瓦`, b.pctCp ? `臨界功率的 ${b.pctCp}%` : ''],
  ].filter(Boolean);
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-bold text-ink">跑姿</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <label className="block space-y-1"><span className="text-xs text-muted">每公里配速</span><input key={bio.paceSecPerKm} defaultValue={bio.paceSecPerKm > 0 ? formatSecForInput(bio.paceSecPerKm, 0) : ''} placeholder="例：4:30" onBlur={(e) => { const sec = parseTimeToSec(e.target.value); if (sec > 60 && sec !== bio.paceSecPerKm) set('paceSecPerKm', sec); }} className={field} /></label>
        {FIELDS.map(([key, label, step]) => <label key={key} className="block space-y-1"><span className="text-xs text-muted">{label}</span><NumberInput step={step} value={bio[key] || ''} onChange={(e) => set(key, e.target.value === '' ? null : Number(e.target.value))} className={field} /></label>)}
      </div>
      {out.length > 0 && <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">{out.map(([label, value, sub, tone]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className={`text-lg font-bold tabular-nums ${TONE[tone] || 'text-ink'}`}>{value}</dd>{sub && <dd className="text-xs text-muted">{sub}</dd>}</div>)}</dl>}
    </section>
  );
}
