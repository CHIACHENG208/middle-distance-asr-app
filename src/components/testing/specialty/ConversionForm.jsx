import NumberInput from '../../common/NumberInput';

/** 三級跳、跳遠、跳高的轉換 */
export default function ConversionForm({ form, set, tj, lj, hj }) {
  return (
    <div className="field-sheet p-4 space-y-3">
      <div className="pick-bar flex gap-1.5">
        {[
          { id: 'tj', label: '三級跳三段比例' },
          { id: 'lj', label: '跳遠 V10 轉換' },
          { id: 'hj', label: '跳高助跑增益' },
        ].map((ev) => (
          <button
            key={ev.id}
            type="button"
            onClick={() => set('convEvent', ev.id)}
            aria-pressed={form.convEvent === ev.id} className={`px-2.5 h-8 rounded-xs font-bold border ${
              form.convEvent === ev.id ? 'bg-ink text-white border-ink' : 'bg-paper text-ink border-line'
            }`}
          >
            {ev.label}
          </button>
        ))}
      </div>

      {form.convEvent === 'tj' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="space-y-1">
              <span className="text-muted">第一跳 Hop (m)</span>
              <NumberInput step="0.05" value={form.tjHopM} placeholder="例 4.40" onChange={(e) => set('tjHopM', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-muted">第二跳 Step (m)</span>
              <NumberInput step="0.05" value={form.tjStepM} placeholder="例 3.65" onChange={(e) => set('tjStepM', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-muted">第三跳 Jump (m)</span>
              <NumberInput step="0.05" value={form.tjJumpM} placeholder="例 4.25" onChange={(e) => set('tjJumpM', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-muted">助跑 V10 (m/s)</span>
              <NumberInput step="0.1" value={form.tjV10} placeholder="例 8.4" onChange={(e) => set('tjV10', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
          </div>
          {tj.valid && (
            <div className={`p-3 rounded-xs border ${tj.stepCollapseRedFlag ? 'bg-track-tint border-track/40' : 'bg-turf-tint border-turf/30'}`}>
              <div className="font-mono font-bold text-ink">
                總距 {tj.totalM}m ｜ 比例 {tj.pHop}% – {tj.pStep}% – {tj.pJump}%
                {tj.predM ? ` ｜ V10 推估潛力 ${tj.predM}m` : ''}
              </div>
              {tj.warning && <div className="text-track font-bold mt-1">{tj.warning}</div>}
            </div>
          )}
        </>
      )}

      {form.convEvent === 'lj' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-muted">跳遠成績 (m)</span>
              <NumberInput step="0.05" value={form.ljDistM} placeholder="例 5.85" onChange={(e) => set('ljDistM', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-muted">最後 10m 秒數 (s)</span>
              <NumberInput step="0.01" value={form.ljT10Sec} placeholder="例 1.16" onChange={(e) => set('ljT10Sec', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-muted">踏板損失 (cm)</span>
              <NumberInput step="1" value={form.ljBoardLossCm} placeholder="例 5" onChange={(e) => set('ljBoardLossCm', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
          </div>
          {form.ljDistM && form.ljT10Sec && <div className={`p-3 rounded-xs border ${lj.valid && !lj.techRedFlag ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
            {lj.valid ? (
              <div className="space-y-1">
                <div className="font-mono font-bold text-ink">
                  V10 {lj.v10} m/s · 轉換比 E_LJ {lj.eLj}
                  {lj.uAppPct != null ? ` · 助跑利用率 ${lj.uAppPct}%` : ''}
                  {lj.tesLj != null ? ` · TES ${lj.tesLj}` : ''}
                </div>
                <div className="text-ink">{lj.note}</div>
              </div>
            ) : (
              <div className="font-bold text-track">{lj.warning}</div>
            )}
          </div>}
        </>
      )}

      {form.convEvent === 'hj' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-muted">過桿高度 (m)</span>
              <NumberInput step="0.02" value={form.hjBarM} placeholder="例 1.75" onChange={(e) => set('hjBarM', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-muted">原地 CMJ (cm)</span>
              <NumberInput step="0.5" value={form.hjCmjCm} placeholder="例 44" onChange={(e) => set('hjCmjCm', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
            <label className="space-y-1">
              <span className="text-muted">助跑起跳高度 (cm)</span>
              <NumberInput step="0.5" value={form.hjAppCm} placeholder="例 52" onChange={(e) => set('hjAppCm', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
            </label>
          </div>
          {hj.valid && (
            <div className={`p-3 rounded-xs border ${hj.brakingRedFlag ? 'bg-track-tint border-track/40' : 'bg-turf-tint border-turf/30'}`}>
              <div className="font-mono font-bold text-ink">
                過桿身高比 {hj.barToBodyPct ?? '--'}% ｜ 助跑跳躍增益 {hj.approachGainPct != null ? `${hj.approachGainPct >= 0 ? '+' : ''}${hj.approachGainPct}%` : '--'}
              </div>
              {hj.warning && <div className="text-track font-bold mt-1">{hj.warning}</div>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
