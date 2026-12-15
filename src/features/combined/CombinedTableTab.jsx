import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { buildConversionCsv, buildConversionTable } from '../../engine/combinedEvents';

const STEPS = [100, 50, 10];
const RANGES = [
  { label: '100–1000', min: 100, max: 1000 },
  { label: '300–1200', min: 300, max: 1200 },
];

// 模式三：分數 ↔ 成績換算表，可下載 CSV（Excel 可直接開）
export default function CombinedTableTab({ division, handTiming }) {
  const [step, setStep] = useState(50);
  const [range, setRange] = useState(RANGES[0]);

  const rows = useMemo(
    () => buildConversionTable(division.id, { min: range.min, max: range.max, step, handTiming }),
    [division.id, range, step, handTiming]
  );

  const download = (fullStep) => {
    const csv = buildConversionCsv(division.id, {
      min: fullStep ? 1 : range.min,
      max: fullStep ? 1200 : range.max,
      step: fullStep ? 1 : step,
      handTiming,
    });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${division.name}換算表_${fullStep ? '每1分' : `每${step}分`}${handTiming ? '_手計' : '_電計'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pill = (active) =>
    `h-8 rounded-xs border px-2.5 font-mono text-xs ${active ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`;

  return (
    <section className="field-sheet overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper p-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-bold">級距</span>
          {STEPS.map((s) => (
            <button key={s} type="button" onClick={() => setStep(s)} className={pill(step === s)}>
              每 {s} 分
            </button>
          ))}
          <span className="ml-2 font-bold">範圍</span>
          {RANGES.map((r) => (
            <button key={r.label} type="button" onClick={() => setRange(r)} className={pill(range === r)}>
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => download(false)} className="inline-flex h-8 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 text-xs font-bold text-ink">
            <Download className="h-3.5 w-3.5" />
            下載目前表格
          </button>
          <button type="button" onClick={() => download(true)} className="inline-flex h-8 items-center gap-1 rounded-xs bg-track px-2.5 text-xs font-bold text-white">
            <Download className="h-3.5 w-3.5" />
            下載完整表（1–1200 每 1 分）
          </button>
        </div>
      </div>
      <p className="border-b border-line px-3 py-1.5 text-[0.6875rem] text-muted">
        徑賽為「拿到該分數最慢可接受的時間」，田賽為「拿到該分數最少需要的距離」。{handTiming ? '目前為手計時間（已依規定扣回加秒）。' : '目前為電計時間。'}
      </p>
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full border-collapse font-mono text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="bg-ink text-white">
              <th className="sticky left-0 bg-ink px-3 py-2 text-left">分數</th>
              {division.events.map((e) => (
                <th key={e.id} className="whitespace-nowrap px-3 py-2 text-right">
                  <div>{e.short}</div>
                  <div className="text-[0.625rem] font-normal text-white/65">{e.spec}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.points} className={r.points % 100 === 0 ? 'bg-paper font-bold' : 'bg-surface'}>
                <td className="sticky left-0 border-r border-line bg-inherit px-3 py-1.5 font-bold text-track">{r.points}</td>
                {r.cells.map((c) => (
                  <td key={c.eventId} className="whitespace-nowrap px-3 py-1.5 text-right text-ink">
                    {c.display}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
