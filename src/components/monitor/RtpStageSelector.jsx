import { RTP_STAGES } from '../../engine/core/tissueRules';

// 受傷後回來練的五個階段，教練或防護員設定。還沒到的階段，選手端會改成替代課表
export default function RtpStageSelector({ athlete, onUpdateField }) {
  const spec = athlete?.specialtyMetrics || {};
  const stage = Number(spec.rtp?.stage) || 0;
  const setStage = (next) => onUpdateField({ specialtyMetrics: { ...spec, rtp: next ? { stage: next, updatedAt: new Date().toISOString() } : null } });
  const cls = (on, tone) => `min-h-11 rounded-xs border text-sm font-bold ${on ? tone : 'border-line bg-surface text-ink hover:border-ink'}`;
  return (
    <section data-guide="rtp" className="field-sheet space-y-2 p-4">
      <h3 className="text-base font-bold text-ink">受傷後回來練</h3>
      <div className="grid grid-cols-6 gap-1.5">
        <button type="button" aria-pressed={stage === 0} onClick={() => setStage(0)} className={cls(stage === 0, 'border-ink bg-ink text-white')}>正常</button>
        {RTP_STAGES.map((s) => <button key={s.stage} type="button" title={s.label} aria-pressed={stage === s.stage} onClick={() => setStage(s.stage === 5 ? 0 : s.stage)} className={cls(stage === s.stage, 'border-sand bg-sand text-white')}>{s.stage === 5 ? '完成' : s.stage}</button>)}
      </div>
      <p className="text-sm text-muted">{stage > 0 ? `第 ${stage} 階段：${RTP_STAGES[stage - 1].label}。更重的課會自動換成替代課表。` : '受傷回來時選階段，課表會照階段調整。'}</p>
    </section>
  );
}
