import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import NumberInput from '../../common/NumberInput';

/** 力量與速度平衡：空手和負重蹲跳 */
export default function ForceVelocityForm({ form, set, result }) {
  return (
    <div className="field-sheet p-4 space-y-3">
      <div className="font-bold text-ink">
        力量與速度平衡（空手和負重蹲跳；未滿 15 歲不做）
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <label className="space-y-1">
          <span className="text-muted font-medium">腿長 L (m)</span>
          <NumberInput step="0.01" value={form.fvLegM} placeholder="例 0.98" onChange={(e) => set('fvLegM', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">蹲姿起始高 h_s (m)</span>
          <NumberInput step="0.01" value={form.fvStartM} placeholder="例 0.68" onChange={(e) => set('fvStartM', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">空手 SJ 跳高 (cm)</span>
          <NumberInput step="0.5" value={form.fvH0Cm} placeholder="例 38" onChange={(e) => set('fvH0Cm', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">第二點負重 (kg)</span>
          <NumberInput step="2.5" value={form.fvExtKg} placeholder="例 25" onChange={(e) => set('fvExtKg', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">負重 SJ 跳高 (cm)</span>
          <NumberInput step="0.5" value={form.fvH1Cm} placeholder="例 24" onChange={(e) => set('fvH1Cm', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
        </label>
      </div>
      {result && [form.fvLegM, form.fvStartM, form.fvH0Cm, form.fvExtKg, form.fvH1Cm].every(Boolean) && (
        <div className={`p-3 rounded-xs border ${result.valid ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
          {result.valid ? (
            <div className="space-y-1">
              <div className="font-bold text-ink flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-turf" />
                檢測評估結果：{result.label}（FV_%opt = {result.fvPctOpt}%）
              </div>
              <div className="font-mono text-[0.6875rem] text-muted">
                F0 {result.f0} N/kg · V0 {result.v0} m/s · Pmax {result.pMax} W/kg · Sfv {result.sfv} (最佳 {result.sfvOpt})
              </div>
            </div>
          ) : (
            <div className="font-bold text-track flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {result.reason}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
