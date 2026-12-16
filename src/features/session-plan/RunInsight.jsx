import { formatRest } from '../../engine/core/sessionInsight';
import { SOURCES } from '../../engine/core/sessionRules';

const VOLUME_TEXT = { below: '偏少', ok: '範圍內', upper: '偏多', over: '過多' };

function describeEffort(v) {
  if (v.startDominated) return `設定強度約 ${Math.round(v.rel * 100)}%`;
  const about = v.estimated ? '約' : '';
  const own = `${about}是 ${v.distanceM}m 最佳的 ${Math.round(v.rel * 100)}%`;
  if (v.distanceM <= 150 || v.raceM <= 210) return own;
  const race = v.raceM >= 1000 ? Math.round(v.raceM / 500) * 500 : Math.round(v.raceM / 50) * 50;
  return race > 15000 ? own : `${own}，相當於 ${race}m 比賽配速`;
}

/** 跑步區塊下方的判讀：在練什麼、為什麼、建議休多久 */
export default function RunInsight({ insight, block, onUseSuggestion }) {
  if (!insight) return null;
  const { rule, volume } = insight;
  const source = SOURCES[rule.source];
  const unit = volume?.unit === 'min' ? '分鐘' : 'm';
  return (
    <div className="space-y-1.5 rounded-xs border border-turf/35 bg-turf-tint/50 p-2.5 text-[0.6875rem] text-ink">
      <div>
        <strong className="text-xs text-turf">判讀：{insight.label}</strong>
        <span className="text-muted">　{insight.trains}</span>
      </div>
      <div>{describeEffort(insight)}</div>
      {insight.others?.length > 0 && (
        <div className="text-sand">不同組別或主項也會落在：{insight.others.join('、')}。這裡採恢復較久的一種。</div>
      )}
      {insight.restSec > 0 && (
        <div>
          建議趟休 <strong>{formatRest(insight.restSec)}</strong>（文獻 {formatRest(rule.rest[0])}–{formatRest(rule.rest[1])}）
          {insight.setRestSec > 0 && <>、組休 <strong>{formatRest(insight.setRestSec)}</strong></>}
        </div>
      )}
      <div>
        建議 <strong>{insight.hours} 小時</strong>後再排高強度課
        {volume && (
          <>
            ；總量 {volume.value} {unit}，{VOLUME_TEXT[volume.status]}（文獻成人 {volume.range[0]}–{volume.range[1]} {unit}）
          </>
        )}
      </div>
      {insight.warnings.map((w) => (
        <div key={w} className="font-bold text-sand">{w}</div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {source && (
          <a href={source.url} target="_blank" rel="noreferrer" className="text-muted underline underline-offset-2">
            依據：{source.label}
          </a>
        )}
        {block.restAuto ? (
          <span className="font-bold text-turf">趟休已自動帶入，可直接修改</span>
        ) : (
          insight.restSec > 0 && (
            <button type="button" onClick={onUseSuggestion} className="min-h-8 rounded-xs border border-turf/45 bg-surface px-2 font-bold text-turf">
              休息改用建議值
            </button>
          )
        )}
      </div>
    </div>
  );
}
