import { formatRest } from '../../engine/core/sessionInsight';
import { SOURCES } from '../../engine/core/sessionRules';

const RACES = [200, 400, 600, 800, 1000, 1500, 2000, 3000, 5000, 10000];
const VOLUME_TEXT = { below: '偏少', ok: '範圍內', upper: '偏多', over: '過多' };

/** 分段課逐類列出：同一堂可能同時練兩種能力 */
function PartList({ parts }) {
  return (
    <ul className="space-y-0.5">
      {parts.map((p) => (
        <li key={p.type}>
          <strong>{p.label}</strong>：
          {p.volume ? `${p.volume.value} ${p.volume.unit === 'min' ? '分鐘' : 'm'}，約為建議量下限的 ${Math.round(p.volume.share * 100)}%` : `${Math.round(p.distanceM)} m`}
        </li>
      ))}
    </ul>
  );
}

function describeEffort(v) {
  if (v.startDominated) return `設定強度約 ${Math.round(v.rel * 100)}%`;
  const about = v.estimated ? '約' : '';
  const own = `${about}是 ${Math.round(v.distanceM / 10) * 10}m 最佳的 ${Math.round(v.rel * 100)}%`;
  if (v.distanceM <= 150 || v.raceM <= 210) return own;
  const race = v.raceM >= 1000 ? Math.round(v.raceM / 500) * 500 : Math.round(v.raceM / 50) * 50;
  return race > 15000 ? own : `${own}，${RACES.includes(race) ? '相當於' : '接近'} ${race}m 比賽配速`;
}

/** 跑步區塊下方的判讀：在練什麼、為什麼、建議休多久 */
export default function RunInsight({ insight, block, onUseSuggestion }) {
  if (!insight) return null;
  const { multi, short, small, adjusted } = insight;
  const { rule, volume } = insight;
  const source = SOURCES[rule.source];
  const unit = volume?.unit === 'min' ? '分鐘' : 'm';
  return (
    <div className="space-y-1.5 rounded-xs border border-turf/35 bg-turf-tint/50 p-2.5 text-[0.6875rem] text-ink">
      <div>
        <strong className="text-xs text-turf">判讀：{[insight.label, ...insight.secondary].join('＋')}</strong>
        <span className="text-muted">　{insight.trains}</span>
      </div>
      <div>{multi ? `最快的一段（${insight.sizeText}）` : ''}{describeEffort(insight)}</div>
      {multi && insight.parts.length > 1 && <PartList parts={insight.parts} />}
      {insight.boutRel > 0 && !short && (
        <div>段間休息短或只是慢跑，連起來看約為全力的 {Math.round(insight.boutRel * 100)}%</div>
      )}
      {short && <div>休息和運動時間差不多，短間歇能累積高攝氧量的時間</div>}
      {small && <div>量少又沒接近全力，不必等 48 小時</div>}
      {adjusted && (
        <div className="text-sand">
          只看強度是{adjusted.label}，依你設定的休息改判為{insight.label}。要練{adjusted.label}，建議休 {formatRest(adjusted.restSec)}。
        </div>
      )}
      {block.restUnknown && <div className="text-sand">原課表的休息只有文字，下方秒數是預設值，請確認。</div>}
      {insight.others?.length > 0 && (
        <div className="text-sand">不同組別或主項也會落在：{insight.others.join('、')}。這裡採恢復較久的一種。</div>
      )}
      {insight.restSec > 0 && !insight.continuous && (
        <div>
          {multi ? '快段之間建議休 ' : '建議趟休 '}<strong>{formatRest(insight.restSec)}</strong>{!short && insight.restSec >= rule.rest[0] && insight.restSec <= rule.rest[1] && `（文獻 ${formatRest(rule.rest[0])}–${formatRest(rule.rest[1])}）`}
          {insight.setRestSec > 0 && <>、組休 <strong>{formatRest(insight.setRestSec)}</strong></>}
          {insight.restRange && insight.restRange.max - insight.restRange.min >= 30 && (
            <span className="block text-muted">
              快的休 {formatRest(insight.restRange.min)}，慢的休 {formatRest(insight.restRange.max)}，可以分兩組出發
            </span>
          )}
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
          <span className="font-bold text-turf">休息已自動帶入，可直接修改</span>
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
