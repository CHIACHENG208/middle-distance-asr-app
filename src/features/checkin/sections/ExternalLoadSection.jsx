import { FIELD_CLASS, PVL_PRESETS, SPRINT_FIELDS } from '../checkinConfig';
import { SectionHead } from './formAtoms';

// 只有跳部組與短跑組會出現；其他組別不渲染任何內容
export default function ExternalLoadSection({ draft, patch, groupId, external }) {
  if (groupId === 'jumps') return <JumpsLoad draft={draft} patch={patch} external={external} />;
  if (groupId === 'sprint') return <SprintLoad draft={draft} patch={patch} external={external} />;
  return null;
}

function JumpsLoad({ draft, patch, external }) {
  const { pvlEval, maturityEval } = external;
  return (
    <section className="space-y-3">
      <SectionHead step="4" title="今日跳躍衝擊量 (PVL)" hint="沒有做這類練習就留 0" />
      <div className="max-w-[540px]">
        <span
          className={`inline-block rounded-xs border px-2 py-0.5 font-mono text-xs font-bold ${
            pvlEval.exceedsDailyCap ? 'border-track bg-track text-white' : 'border-line bg-paper text-ink'
          }`}
        >
          {pvlEval.dailyPvl} / 上限 {pvlEval.effectiveCap} WU
          {maturityEval.plyoCapMultiplier < 1 ? '（PHV ×0.75）' : ''}
        </span>
      </div>
      <div className="grid max-w-[540px] grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        {PVL_PRESETS.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-2 rounded-xs border border-line bg-paper p-2.5">
            <div className="min-w-0">
              <div className="font-bold text-ink">{p.label}</div>
              <div className="font-mono text-[10px] text-muted">
                每組 {p.defaultContacts} 觸地 × WF {p.wf}
              </div>
            </div>
            <input
              type="number"
              min="0"
              max="30"
              aria-label={`${p.label} 組數`}
              value={draft.pvlSets[p.id]}
              onChange={(e) =>
                patch({ pvlSets: { ...draft.pvlSets, [p.id]: Math.max(0, Number(e.target.value) || 0) } })
              }
              className="h-9 w-16 rounded-xs border border-ink/70 bg-surface px-2 text-center font-mono font-bold"
            />
          </div>
        ))}
      </div>
      {pvlEval.warning && (
        <div className="max-w-[540px] rounded-xs border-l-4 border-track bg-track-tint p-2.5 text-xs font-bold text-track">
          {pvlEval.warning}
        </div>
      )}
    </section>
  );
}

function SprintLoad({ draft, patch, external }) {
  const { sprintLoadEval } = external;
  return (
    <section className="space-y-3">
      <SectionHead step="4" title="今日短跑高質衝刺距離 (m)" hint="沒有做短跑衝刺就留空" />
      <div className="max-w-[540px]">
        <span className="inline-block rounded-xs bg-ink px-2 py-0.5 font-mono text-xs font-bold text-split">
          HSSD_90 {sprintLoadEval.hssd90} m · SEL {sprintLoadEval.sel}
        </span>
      </div>
      <div className="grid max-w-[540px] grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        {SPRINT_FIELDS.map((f) => (
          <label key={f.key} className="space-y-1">
            <span className="text-[11px] font-bold text-muted">{f.label}</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="0"
              value={draft.sprintDist[f.key]}
              onChange={(e) => patch({ sprintDist: { ...draft.sprintDist, [f.key]: e.target.value } })}
              className="h-10 w-full rounded-xs border-2 border-ink/70 bg-surface px-2.5 font-mono font-bold text-ink"
            />
          </label>
        ))}
      </div>
      {sprintLoadEval.warnings.length > 0 && (
        <div className="max-w-[540px] space-y-0.5 rounded-xs border-l-4 border-track bg-track-tint p-2.5 text-xs font-bold text-track">
          {sprintLoadEval.warnings.map((w, i) => (
            <div key={i}>• {w}</div>
          ))}
        </div>
      )}
    </section>
  );
}
