// E1／B3：每位選手每天一個行動建議（教練名單與選手首頁共用）
const TONE = {
  red: 'border-track/45 bg-track-tint text-track',
  amber: 'border-sand/45 bg-sand-tint text-sand',
  green: 'border-turf/35 bg-turf-tint text-turf',
  pending: 'border-line bg-paper text-muted',
};
const CONF = { high: 'text-turf', medium: 'text-sand', low: 'text-muted' };

export default function DailyActionChip({ action, fallbackScore = null, compact = false }) {
  if (!action) {
    return fallbackScore == null ? null : (
      <span className="rounded-xs border border-line bg-paper px-2 py-1 font-mono font-extrabold text-ink">
        {fallbackScore}/100
      </span>
    );
  }
  return (
    <div className="min-w-0">
      <span className={`inline-flex items-center rounded-xs border px-2 py-1 text-[0.75rem] font-extrabold ${TONE[action.tone] || TONE.pending}`}>
        {action.label}
      </span>
      {!compact && action.reasons.length > 0 && (
        <div className="mt-0.5 text-[0.6875rem] font-bold text-ink/80">{action.reasons.join('；')}</div>
      )}
      {/* 名單上只有資料不夠時才提醒，資料夠就不佔位置 */}
      {(!compact || action.confidence?.level !== 'high' || action.note) && (
        <div className={`mt-0.5 text-[0.6875rem] ${CONF[action.confidence?.level] || 'text-muted'}`} title={action.confidence?.detail}>
          {action.confidence?.label}
          {action.note ? `・${action.note}` : ''}
        </div>
      )}
    </div>
  );
}
