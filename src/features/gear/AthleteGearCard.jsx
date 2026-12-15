import { useState } from 'react';
import { Footprints } from 'lucide-react';
import { useAthleteGear } from './useAthleteGear';
import { mergeGearList, SHOE_KINDS, usagePct } from './gearModel';
import ShoeAddForm from './ShoeAddForm';
import { useCopy } from '../site-copy/useCopy';

// 首頁的「我的鞋款」卡：看里程、直接新增鞋款，不必等教練
export default function AthleteGearCard({ athlete, showToast }) {
  const t = useCopy();
  const { rows, missing, loading, error, addShoe } = useAthleteGear(athlete?.id);
  const [adding, setAdding] = useState(false);

  if (!athlete) return null;
  const merged = mergeGearList({
    legacyGear: athlete.gear,
    athleteGear: rows,
    trainingLog: athlete.trainingLog,
  }).filter((g) => !g.retired);
  const kindLabel = (id) => SHOE_KINDS.find((k) => k.id === id)?.label || '其他';

  return (
    <section className="field-sheet space-y-3 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Footprints className="h-4 w-4 text-track" />
          {t('athlete.gear.title')}
        </h2>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            disabled={missing}
            className="h-8 rounded-xs border border-ink bg-paper px-3 text-xs font-bold text-ink disabled:opacity-40"
          >
            {t('athlete.gear.addButton')}
          </button>
        )}
      </div>

      {missing && <p className="text-xs text-muted">鞋款功能尚未啟用，請告訴教練。</p>}
      {error && <p className="text-xs font-bold text-track">{error}</p>}

      {!loading && merged.length === 0 && !adding && (
        <p className="text-xs text-muted">{t('athlete.gear.empty')}</p>
      )}

      <ul className="space-y-2">
        {merged.map((g) => {
          const pct = usagePct(g.distanceKm, g.maxKm);
          return (
            <li key={`${g.source}-${g.id}`} className="space-y-1 rounded-xs border border-line bg-surface p-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-bold text-ink">{g.name}</span>
                <span className="shrink-0 text-[0.6875rem] text-muted">
                  {kindLabel(g.kind)} · {g.source === 'coach' ? '教練建立' : '我新增'}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-xs bg-subtle">
                <div className={`h-full ${pct >= 85 ? 'bg-track' : 'bg-turf'}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="font-mono text-[0.6875rem] text-muted">
                {g.distanceKm.toFixed(1)} / {g.maxKm} km（{pct}%）
              </div>
            </li>
          );
        })}
      </ul>

      {adding && (
        <ShoeAddForm
          existingNames={merged.map((g) => g.name)}
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            await addShoe(input);
            setAdding(false);
            showToast?.(`已新增鞋款「${input.name}」`);
          }}
        />
      )}
    </section>
  );
}
