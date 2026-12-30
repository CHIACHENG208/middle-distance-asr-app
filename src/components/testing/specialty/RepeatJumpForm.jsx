import NumberInput from '../../common/NumberInput';

/** 10/5 連續跳 */
export default function RepeatJumpForm({ form, set, result }) {
  return (
    <div className="field-sheet p-4 space-y-3">
      <div className="font-bold text-ink">10/5 連續跳（取最好 5 下平均，觸地超過 250ms 不算）</div>
      <textarea
        rows={6}
        value={form.rjtRaw}
        onChange={(e) => set('rjtRaw', e.target.value)}
        placeholder={"一行一跳：跳高 cm, 觸地 ms\n例\n32, 220\n38, 175"}
        className="w-full p-2.5 rounded-xs border border-line font-mono text-xs"
      />
      <label className="block max-w-xs space-y-1">
        <span className="text-muted font-medium">平常的 RJT RSI（選填，誤差 ±0.14）</span>
        <NumberInput
          step="0.05"
          value={form.rjtBaseline}
          onChange={(e) => set('rjtBaseline', e.target.value)}
          placeholder="如 2.15"
          className="w-full h-9 px-2.5 rounded-xs border border-line font-mono"
        />
      </label>
      {form.rjtRaw.trim() && <div className={`p-3 rounded-xs border ${result.valid ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
        {result.valid ? (
          <div className="font-mono font-bold text-ink">
            10/5 RJT RSI = {result.rjtRsi}（有效 {result.validCount} 跳）
            {result.pctChange != null && (
              <span className="ml-2">
                較基準 {result.pctChange >= 0 ? '+' : ''}
                {result.pctChange}% {result.isRealChange ? '（超越 MDC95 真實變化）' : '（雜訊內）'}
              </span>
            )}
          </div>
        ) : (
          <div className="font-bold text-track">{result.warning}</div>
        )}
      </div>}
    </div>
  );
}
