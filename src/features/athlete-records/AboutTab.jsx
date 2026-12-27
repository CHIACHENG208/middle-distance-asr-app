import { fmtPaceKm, fmtTime } from '../../engine/physiology';
import PushNotificationCard from '../../components/athlete/PushNotificationCard';
import AthleteGearCard from '../gear/AthleteGearCard';
import WatchCard from './WatchCard';

const pos = (v) => Number(v) > 0;

/** 測過的才列出來，沒測的合成一句 */
export function testRows(athlete, metrics) {
  const rows = [];
  const missing = [];
  if (metrics?.hasMas && pos(metrics.mas)) {
    const raw = athlete.masMethod === '6min' ? `6 分鐘跑 ${Math.round(Number(athlete.masValue))} m` : `${athlete.masMethod || '3000m'} ${fmtTime(Number(athlete.masValue))}`;
    rows.push({ label: '有氧速度', value: `${fmtPaceKm(metrics.mas)}/km`, note: raw });
  } else missing.push('3000m');
  if (metrics?.hasMss && pos(metrics.mss)) {
    const name = athlete.mssMethod === '30m_fly' || !athlete.mssMethod ? 'Flying 30m' : athlete.mssMethod;
    rows.push({ label: '最快速度', value: `${metrics.mss.toFixed(2)} m/s`, note: `${name} ${Number(athlete.mssValue).toFixed(2)} 秒` });
  } else missing.push('Flying 30m');
  return { rows, missing };
}

/** 我的資料：基本資料、測驗、鞋子、手錶、通知 */
export default function AboutTab({ athlete, group, metrics, allowSelfSync, showToast }) {
  const { rows, missing } = testRows(athlete, metrics);
  const basics = [
    ['組別', [group?.name, athlete.mainEvent].filter(Boolean).join('　')],
    ['年級', athlete.grade],
    ['身高', pos(athlete.heightCm) ? `${athlete.heightCm} cm` : ''],
    ['體重', pos(athlete.weightKg) ? `${athlete.weightKg} kg` : ''],
  ].filter(([, v]) => v);

  return (
    <div className="space-y-4">
      <section data-guide="about" className="field-sheet p-4">
        <h2 className="band-top text-base font-black text-ink">{athlete.name}</h2>
        <dl className="mt-1 divide-y divide-line text-sm">
          {basics.map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt className="text-muted">{k}</dt><dd className="font-bold text-ink">{v}</dd></div>)}
          {rows.map((r) => <div key={r.label} className="flex justify-between gap-3 py-2.5"><dt className="text-muted">{r.label}<span className="block text-xs">{r.note}</span></dt><dd className="font-bold tabular-nums text-ink">{r.value}</dd></div>)}
        </dl>
        {missing.length > 0 && <p className="pt-2 text-sm text-muted">還沒測 {missing.join('、')}。測完課表會照你的速度算秒數。</p>}
        <p className="pt-2 text-xs text-muted">有錯就跟教練說。</p>
      </section>
      <AthleteGearCard athlete={athlete} showToast={showToast} />
      {allowSelfSync && <WatchCard athlete={athlete} />}
      <PushNotificationCard showToast={showToast} quiet />
    </div>
  );
}
