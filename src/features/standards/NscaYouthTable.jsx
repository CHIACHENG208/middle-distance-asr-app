import { NSCA_YOUTH_2009 } from '../../engine/core/cscsRules';

/** NSCA 2009 青少年立場聲明的建議表（參考用，不自動套用） */
export default function NscaYouthTable() {
  const y = NSCA_YOUTH_2009;
  return (
    <div className="space-y-2 rounded-xs border border-line bg-paper/60 p-3">
      <p className="font-bold text-ink">NSCA 2009 青少年建議（參考）</p>
      <p>{y.general}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[460px] text-left">
          <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">肌力</th><th className="py-1.5 pr-3">%1RM</th><th className="py-1.5 pr-3">組數</th><th className="py-1.5 pr-3">次數</th><th className="py-1.5 pr-3">休息</th><th className="py-1.5">每週</th></tr></thead>
          <tbody>{y.strength.map((r) => <tr key={r.level} className="border-b border-line/60"><th className="py-1.5 pr-3">{r.level}</th><td className="py-1.5 pr-3 font-mono">{r.pct}</td><td className="py-1.5 pr-3 font-mono">{r.sets}</td><td className="py-1.5 pr-3 font-mono">{r.reps}</td><td className="py-1.5 pr-3">{r.rest}</td><td className="py-1.5 font-mono">{r.perWeek}</td></tr>)}</tbody>
        </table>
        <table className="mt-2 w-full min-w-[460px] text-left">
          <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">爆發力</th><th className="py-1.5 pr-3">組數</th><th className="py-1.5 pr-3">次數</th><th className="py-1.5 pr-3">休息</th><th className="py-1.5">每週</th></tr></thead>
          <tbody>{y.power.map((r) => <tr key={r.level} className="border-b border-line/60"><th className="py-1.5 pr-3">{r.level}</th><td className="py-1.5 pr-3 font-mono">{r.sets}</td><td className="py-1.5 pr-3 font-mono">{r.reps}</td><td className="py-1.5 pr-3">{r.rest}</td><td className="py-1.5 font-mono">{r.perWeek}</td></tr>)}</tbody>
        </table>
      </div>
      <ul className="list-disc space-y-0.5 pl-5">{y.points.map((p) => <li key={p}>{p}</li>)}</ul>
      <p className="text-muted">{y.ages}</p>
      <p className="text-[0.625rem] text-muted">爆發力練習的重量，原文用 30–60% 1RM 練速度。這張表只給教練參考，課表編輯的目標表仍照 CSCS 原表。</p>
      <p className="text-[0.625rem] text-muted">出處：<a href="https://doi.org/10.1519/JSC.0b013e31819df407" target="_blank" rel="noreferrer" className="underline underline-offset-2">Faigenbaum 等 2009，NSCA 青少年阻力訓練立場聲明</a></p>
    </div>
  );
}
