import { Link } from 'react-router-dom';
import { CONFIDENCE_LEVELS, DOMAIN_LABELS } from '../../../engine/core/statusScore';

const BAND_TONE = {
  A: 'border-turf/35 bg-turf-tint text-turf',
  B: 'border-line bg-paper text-ink',
  C: 'border-sand/45 bg-sand-tint text-sand',
  D: 'border-track/45 bg-track-tint text-track',
  BONE: 'border-track bg-track text-white',
  PAIN: 'border-track/45 bg-track-tint text-track',
  STOP: 'border-track bg-track text-white',
};
const CONFIDENCE = Object.fromEntries(CONFIDENCE_LEVELS.map((c) => [c.id, c.label]));
const ANSWER_KEYS = ['fatigue', 'soreness', 'sleep', 'stress'];

// 今日狀態分（試行）：只給教練參考，不影響課表，也不顯示給選手
export default function TrialScore({ result, missing, input, watch }) {
  if (!result) return null;
  const noScore = result.score === null;
  return (
    <div className="min-w-[10rem]">
      <details>
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span
            className={`inline-flex min-w-[2.5rem] justify-center rounded-xs border px-2 py-1 font-mono text-sm font-extrabold ${
              BAND_TONE[result.band] || 'border-line bg-paper text-muted'
            }`}
          >
            {result.band === 'STOP' ? '停' : result.band === 'BONE' ? '確認' : noScore ? '—' : result.score}
          </span>
          <div className="mt-0.5 text-[0.6875rem] font-bold text-ink">
            {noScore && missing && result.band === 'UNKNOWN' ? missing : result.action}
          </div>
          {result.borderline.length > 0 && (
            <div className="mt-0.5 text-[0.6875rem] font-bold text-sand">臨界，請確認</div>
          )}
          {result.sessionPoor && (
            <div className="mt-0.5 text-[0.6875rem] font-bold text-sand">上一堂不理想，請留意</div>
          )}
          <div className="text-[0.6875rem] text-muted underline underline-offset-2">
            {noScore ? '看原因' : `信心${CONFIDENCE[result.confidence]}，看算法`}
          </div>
        </summary>
        <div className="mt-2 space-y-2 rounded-xs border border-line bg-surface p-2.5 text-[0.6875rem] text-ink">
          {missing && !['STOP', 'BONE'].includes(result.band) && (
            <div className="font-bold text-track">{missing}，所以不給分</div>
          )}
          {result.band === 'STOP' && <div className="font-bold text-track">選手勾選了身體警訊，不計分</div>}
          {result.band === 'BONE' && (
            <div className="font-bold text-track">疼痛在骨骼壓力傷害可能發生的部位，不論幾分都先確認，不計分</div>
          )}
          {result.sessionPoor && (
            <div className="font-bold text-sand">上一堂反應拿不到一半，請看下方分項</div>
          )}
          {result.borderline.length > 0 && (
            <div className="rounded-xs bg-sand-tint p-2">
              <div className="font-bold text-sand">臨界，請確認這幾題</div>
              {result.borderline.map((b) => (
                <div key={`${b.key}-${b.value}`}>
                  {b.label}如果是 {b.value} 分，會變成 {b.band} 級
                </div>
              ))}
            </div>
          )}
          {result.items.length > 0 && (
            <table className="w-full">
              <tbody>
                {result.items.map((item) => (
                  <tr key={item.key} className="border-b border-line last:border-0">
                    <td className="py-1 pr-2">
                      {item.label}
                      {ANSWER_KEYS.includes(item.key) && input?.pre && (
                        <span className="text-muted">
                          {' '}
                          {input.pre[item.key]} 分
                          {input.baseline.days >= 14 ? `（平常 ${input.baseline[item.key]}）` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-1 text-right font-mono font-bold">
                      {item.got}/{item.max}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!noScore && (
            <div>
              原始 {result.raw} 分（可得 {result.available} 分換算）
              {result.caps.map((cap) => (
                <div key={cap.reason} className={cap.limit < result.raw ? 'font-bold text-track' : 'text-muted'}>
                  上限 {cap.limit}：{cap.reason}
                  {cap.limit < result.raw ? '' : '（原始分數已較低，未動用）'}
                </div>
              ))}
            </div>
          )}
          <div className="text-muted">
            未納入：
            {Object.entries(DOMAIN_LABELS)
              .filter(([d]) => !result.domains[d])
              .map(([, label]) => label)
              .join('、') || '無'}
            。個人資料 {input?.baseline?.days ?? 0} 天。{result.version}
          </div>
          <Link
            to="/coach/glossary#status-score"
            className="inline-block font-bold text-ink underline underline-offset-2"
          >
            看完整評分標準
          </Link>
        </div>
      </details>
      <WatchLine watch={watch} />
    </div>
  );
}

// 手錶另外看，不算在分數內。沒有手錶資料的選手不顯示，避免看起來像缺項
function WatchLine({ watch }) {
  if (!watch?.hasData) return null;
  return (
    <div className="mt-1.5 border-t border-line pt-1 text-[0.6875rem] text-muted">
      <span className="font-bold">手錶（不計分）</span>
      {watch.signals.map((s) => (
        <div key={s.label} className={s.status === 'low' || s.status === 'high' ? 'font-bold text-sand' : ''}>
          {s.label}：{s.text}
        </div>
      ))}
    </div>
  );
}
