import NumberInput from '../../../components/common/NumberInput';
import { formatMark } from '../../../engine/combinedEvents';
import { needForLast, per200 } from '../../../engine/combinedSession';

const Line = ({ label, children }) => <div className="flex items-baseline justify-between gap-3 border-t border-white/20 pt-2 text-sm"><span>{label}</span><strong className="text-lg tabular-nums">{children}</strong></div>;

function Need({ title, result }) {
  if (!result) return null;
  const { event, value, reached, assumed, need, hand } = result;
  const lap = value ? per200(event, value) : null;
  return (
    <section className="field-sheet p-4">
      <h3 className="band-top mb-2 text-base font-black text-ink">{title}</h3>
      {reached ? <p className="text-sm font-bold text-turf">{assumed.length ? `${assumed.map((i) => i.event.short).join('、')}照對比那場，就到了` : '已經到了'}</p> : (
        <>
          <p className="text-sm text-ink">{assumed.length > 0 && `${assumed.map((i) => (i.status === 'nm' ? `${i.event.short} 0 分` : `${i.event.short} ${i.raw}`)).join('、')} 的話，`}{event.name}{event.type === 'track' ? '要跑進' : '要到'}</p>
          {value ? (
            <p className="flex flex-wrap items-baseline gap-x-3"><strong className="font-scoreboard text-2xl font-extrabold tabular-nums text-ink">{formatMark(event, value, hand)}{event.type === 'track' ? '' : ' 公尺'}</strong><span className="text-sm text-muted">{lap ? `每 200m ${lap.toFixed(1)} 秒，` : ''}{need} 分</span></p>
          ) : <p className="text-sm font-bold text-alert">光靠這一項補不回來</p>}
        </>
      )}
    </section>
  );
}

/** 右邊：目前總分、和對比那場差多少、要到目標和破最佳還差什麼 */
export default function LiveSide({ score, session, comparison, versusLabel, bestTotal, onTarget }) {
  const target = Number(session.target) || 0;
  return (
    <div className="space-y-4">
      <section className="hero-block space-y-2 p-4 sm:p-5">
        <div className="flex items-start justify-between text-sm"><span>目前總分</span><span className="text-right">第一天 {score.day1}<br />第二天 {score.day2}</span></div>
        <div className="font-scoreboard text-6xl font-extrabold leading-none tabular-nums">{score.total}</div>
        {score.abandoned && <p className="text-sm font-bold">有一項沒出賽，這場算棄賽，不列總分</p>}
        {comparison && score.completed > 0 && <p className="text-sm">同樣 {score.completed} 項，比{versusLabel} <strong className="text-[rgb(var(--hero-accent))]">{comparison.lead === 0 ? '一樣' : `${comparison.lead > 0 ? '多' : '少'} ${Math.abs(comparison.lead)} 分`}</strong></p>}
        {comparison && !score.complete && !score.abandoned && <Line label={`剩下照${versusLabel}`}>{comparison.projected} 分</Line>}
        {bestTotal > 0 && <Line label="個人最佳">{bestTotal} 分</Line>}
        <div className="flex items-center justify-between gap-3 border-t border-white/20 pt-2 text-sm">
          <label htmlFor="combined-live-target">這次目標</label>
          <span className="inline-flex items-center gap-1"><NumberInput id="combined-live-target" min="0" max="10000" value={session.target ?? ''} onChange={(e) => onTarget(Math.max(0, Math.min(10000, Math.round(Number(e.target.value) || 0))) || null)} className="h-11 w-24 rounded-xs border border-line bg-surface px-2 text-right text-base font-bold tabular-nums text-ink" /> 分</span>
        </div>
      </section>
      <Need title={`要到 ${target} 分`} result={needForLast(score, comparison, target)} />
      {bestTotal > 0 && bestTotal + 1 !== target && <Need title={`要破個人最佳（${bestTotal + 1} 分）`} result={needForLast(score, comparison, bestTotal + 1)} />}
    </div>
  );
}
