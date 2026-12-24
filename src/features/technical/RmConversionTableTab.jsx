import NumberInput from '../../components/common/NumberInput';
import { useMemo, useState } from 'react';
import { Calculator, Dumbbell, Save, ShieldAlert } from 'lucide-react';
import {
  LIFT_DEFINITIONS,
  buildRmLoadTable,
  estimateOneRm,
  extractAthleteBenchmarks,
} from './rmTableModel';
import StrengthPrescriptionGuide from './StrengthPrescriptionGuide';

export default function RmConversionTableTab({ currentAthlete, onSaveBenchmark }) {
  const [weight, setWeight] = useState('50');
  const [reps, setReps] = useState('5');
  const [isOlympic, setIsOlympic] = useState(false);
  const [target1Rm, setTarget1Rm] = useState('60');
  const [plateStep, setPlateStep] = useState(2.5);
  const [barKg, setBarKg] = useState(() => (currentAthlete?.sex === 'female' ? 15 : 20));
  const [saveLiftKey, setSaveLiftKey] = useState('squat');

  const est = useMemo(
    () => estimateOneRm({ weightKg: weight, reps, isOlympicLift: isOlympic }),
    [weight, reps, isOlympic]
  );
  const tableRows = useMemo(
    () => buildRmLoadTable(target1Rm, plateStep, barKg),
    [target1Rm, plateStep, barKg]
  );
  const benchmarks = useMemo(() => extractAthleteBenchmarks(currentAthlete), [currentAthlete]);

  return (
    <div className="space-y-4 text-xs num-precision">
      <section data-guide="rm-est" className="field-sheet space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
          <div className="flex items-center gap-1.5 font-bold text-ink">
            <Calculator className="h-4 w-4 text-track" />
            <span>用實際重量推估 1RM（Wathen）</span>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-muted">
            <input
              type="checkbox"
              checked={isOlympic}
              onChange={(e) => setIsOlympic(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#C83E2B]"
            />
            奧林匹克舉重（上搏／抓舉）
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="space-y-1">
            <span className="font-bold text-ink">實舉重量 (kg)</span>
            <NumberInput
              step="0.5"
              min="1"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="h-10 w-full rounded-xs border border-line bg-paper px-3 font-mono text-sm font-bold text-ink"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-ink">完成次數 (1–10 下)</span>
            <NumberInput
              min="1"
              max="20"
              value={reps}
              onChange={(e) => setReps(e.target.value)}
              className="h-10 w-full rounded-xs border border-line bg-paper px-3 font-mono text-sm font-bold text-ink"
            />
          </label>
          <div className="col-span-2 flex items-center justify-between gap-2 rounded-xs border border-line bg-paper px-3.5 py-2">
            {est.valid ? (
              <>
                <div>
                  <div className="text-[0.6875rem] text-muted">推估 1RM（Wathen）</div>
                  <div className="font-scoreboard text-2xl font-extrabold text-track">
                    {est.wathen} <span className="text-xs font-bold text-ink">kg</span>
                  </div>
                  <div className="text-[0.625rem] text-muted">{est.note}（Epley {est.epley} kg）</div>
                </div>
                <button
                  type="button"
                  onClick={() => setTarget1Rm(String(est.wathen))}
                  className="min-h-9 shrink-0 whitespace-nowrap rounded-xs bg-ink px-3 font-bold text-white hover:bg-ink/90"
                >
                  帶入配重表 ↓
                </button>
              </>
            ) : (
              <div className="flex items-start gap-2 font-bold text-track">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{est.reason}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <section data-guide="rm-table" className="field-sheet overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Dumbbell className="h-4 w-4 text-track" />
            <span className="font-bold text-ink">基準 1RM (kg)：</span>
            <NumberInput
              step="0.5"
              min="1"
              value={target1Rm}
              onChange={(e) => setTarget1Rm(e.target.value)}
              className="h-8 w-24 rounded-xs border border-ink/70 bg-surface px-2.5 font-mono text-sm font-bold text-ink"
            />
            {currentAthlete &&
              LIFT_DEFINITIONS.map((lk) => {
                const val = Number(benchmarks[lk.key]);
                if (!(val > 0)) return null;
                return (
                  <button
                    key={lk.key}
                    type="button"
                    onClick={() => {
                      setTarget1Rm(String(val));
                      setSaveLiftKey(lk.key);
                    }}
                    className="h-7 rounded-xs border border-line bg-surface px-2 text-[0.6875rem] font-bold text-ink hover:border-track"
                  >
                    {currentAthlete.name} {lk.label} {val}kg
                  </button>
                );
              })}
            {currentAthlete && onSaveBenchmark && Number(target1Rm) > 0 && (
              <div className="inline-flex items-center gap-1 pl-1">
                <select
                  value={saveLiftKey}
                  onChange={(e) => setSaveLiftKey(e.target.value)}
                  className="h-7 rounded-xs border border-line bg-surface px-1.5 text-[0.6875rem] font-bold text-ink"
                >
                  {LIFT_DEFINITIONS.map((lk) => (
                    <option key={lk.key} value={lk.key}>{lk.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onSaveBenchmark(saveLiftKey, Number(target1Rm))}
                  className="inline-flex h-7 items-center gap-1 rounded-xs bg-track px-2.5 text-[0.6875rem] font-bold text-white hover:bg-track-dark"
                >
                  <Save className="h-3 w-3" />存給這位選手
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <span className="text-muted">槓重：</span>
              {[20, 15].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBarKg(b)}
                  className={`h-7 rounded-xs border px-2 font-mono font-bold ${
                    barKg === b ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {b}kg
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-muted">進位：</span>
              {[2.5, 1].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setPlateStep(step)}
                  className={`h-7 rounded-xs border px-2 font-mono font-bold ${
                    plateStep === step ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {step} kg
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse whitespace-nowrap text-left">
            <thead>
              <tr className="border-b border-line bg-surface font-mono text-[0.625rem] text-muted">
                <th className="px-4 py-2">強度 %1RM</th>
                <th className="px-4 py-2">大約能做</th>
                <th className="px-4 py-2">屬於哪個訓練目標</th>
                <th className="px-4 py-2 text-right">精確值</th>
                <th className="px-4 py-2 text-right">實際配重（{plateStep}kg）</th>
                <th className="px-4 py-2 text-right">單邊掛片（{barKg}kg槓）</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tableRows.map((row) => (
                <tr key={row.pct} className="hover:bg-paper/60">
                  <td className="px-4 py-2 font-mono font-extrabold text-ink">{row.pct}%</td>
                  <td className="px-4 py-2 font-mono font-bold text-ink">{row.rmLabel}</td>
                  <td className="whitespace-normal px-4 py-2 text-muted">{row.goal}</td>
                  <td className="px-4 py-2 text-right font-mono text-muted">
                    {row.exactKg !== null ? `${row.exactKg} kg` : '--'}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-sm font-extrabold text-track">
                    {row.plateKg !== null ? `${row.plateKg} kg` : '--'}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-[0.6875rem] text-ink">
                    {row.perSideText}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div data-guide="rm-guide"><StrengthPrescriptionGuide base1Rm={target1Rm} plateStep={plateStep} /></div>
    </div>
  );
}
