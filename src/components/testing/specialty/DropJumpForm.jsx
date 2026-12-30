import NumberInput from '../../common/NumberInput';

/** 下落跳：測哪個箱高最適合 */
export default function DropJumpForm({ form, set, result }) {
  return (
    <div className="field-sheet p-4 space-y-3">
      <div className="font-bold text-ink">下落跳：測哪個箱高最適合（觸地要在 250ms 內）</div>
      <div className="space-y-2">
        {form.djTrials.map((tr, idx) => (
          <div key={idx} className="grid grid-cols-3 gap-2 items-center">
            <div className="font-mono font-bold text-ink">箱高 {tr.boxHeightCm} cm</div>
            <NumberInput
              placeholder="跳高 cm"
              value={tr.jumpCm}
              onChange={(e) =>
                set('djTrials', (prev) => prev.map((x, i) => (i === idx ? { ...x, jumpCm: e.target.value } : x)))
              }
              className="h-9 px-2 rounded-xs border border-line font-mono"
            />
            <NumberInput
              placeholder="GCT ms"
              value={tr.gctMs}
              onChange={(e) =>
                set('djTrials', (prev) => prev.map((x, i) => (i === idx ? { ...x, gctMs: e.target.value } : x)))
              }
              className="h-9 px-2 rounded-xs border border-line font-mono"
            />
          </div>
        ))}
      </div>
      {form.djTrials.some((t) => t.jumpCm && t.gctMs) && <div className={`p-3 rounded-xs border ${result.eccentricOverloadAlert ? 'bg-sand-tint border-sand/40' : 'bg-turf-tint border-turf/30'}`}>
        <div className="font-mono font-bold text-ink">
          最佳下落高度 ODH：{result.odhCm ? `${result.odhCm} cm` : '--'} ｜ 最佳 RSI：{result.bestRsi ?? '--'}
        </div>
        {result.warning && <div className="text-track font-bold mt-1">{result.warning}</div>}
      </div>}
    </div>
  );
}
