/** 左右腳對稱 */
export default function SymmetryForm({ form, set, result }) {
  return (
    <div className="field-sheet p-4 space-y-3">
      <div className="font-bold text-ink">左右腳對稱（每腳跳 3 次取平均）</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-muted font-medium">起跳腳 (TOL) 3 跳高度 (cm)</span>
          <input value={form.lsiTolRaw} placeholder="例 24.5, 25.0, 24.8" onChange={(e) => set('lsiTolRaw', e.target.value)} className="w-full h-9 px-2.5 rounded-xs border border-line font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">擺動腳 (SWL) 3 跳高度 (cm)</span>
          <input value={form.lsiSwlRaw} placeholder="例 22.8, 23.2, 23.0" onChange={(e) => set('lsiSwlRaw', e.target.value)} className="w-full h-9 px-2.5 rounded-xs border border-line font-mono" />
        </label>
      </div>
      {form.lsiTolRaw && form.lsiSwlRaw && <div className={`p-3 rounded-xs border ${result.status === 'red' ? 'bg-track-tint border-track/40' : result.status === 'amber' ? 'bg-sand-tint border-sand/40' : 'bg-turf-tint border-turf/30'}`}>
        {result.valid ? (
          <div className="space-y-1">
            <div className="font-mono font-bold text-ink">
              LSI = {result.lsiPct}% · 方向性不對稱 {result.asymDirPct >= 0 ? '+' : ''}{result.asymDirPct}% · CV {result.cvIntraPct}%
            </div>
            <div className="text-ink">{result.note}</div>
          </div>
        ) : (
          <div className="font-bold text-track">{result.warning}</div>
        )}
      </div>}
    </div>
  );
}
