import { RTP_STAGES } from '../../engine/core/tissueRules';

// 傷後回歸（RTP）五階段閘門：由教練或防護員設定；未達階段的課表類型會在選手端改為替代課表
export default function RtpStageSelector({ athlete, onUpdateField }) {
  const spec = athlete?.specialtyMetrics || {};
  const stage = Number(spec.rtp?.stage) || 0;
  const setStage = (next) =>
    onUpdateField({
      specialtyMetrics: { ...spec, rtp: next ? { stage: next, updatedAt: new Date().toISOString() } : null },
    });

  return (
    <div className="space-y-1.5 rounded-xs border border-line bg-paper p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-ink">傷後回歸階段</span>
        <span className="text-muted">{stage ? `第 ${stage} 階段` : '未啟用（正常訓練）'}</span>
      </div>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
        <button
          type="button"
          onClick={() => setStage(0)}
          className={`h-8 rounded-xs border px-1 font-bold ${stage === 0 ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}
        >
          未啟用
        </button>
        {RTP_STAGES.map((s) => (
          <button
            key={s.stage}
            type="button"
            title={s.label}
            onClick={() => setStage(s.stage === 5 ? 0 : s.stage)}
            className={`h-8 rounded-xs border px-1 font-bold ${stage === s.stage ? 'border-sand bg-sand text-white' : 'border-line bg-surface text-ink'}`}
          >
            {s.stage === 5 ? '5 回歸' : `${s.stage}`}
          </button>
        ))}
      </div>
      {stage > 0 && <div className="text-muted">{RTP_STAGES[stage - 1].label}；更高階段的課表會自動改為替代課表。</div>}
    </div>
  );
}
