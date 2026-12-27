import { useState } from 'react';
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
    <section data-guide="shoes" className="field-sheet space-y-3 p-4">
      <div className="band-top flex items-center justify-between gap-2 py-0.5">
        <h2 className="text-base font-black text-ink">
          {t('athlete.gear.title')}
        </h2>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            disabled={missing}
            className="h-11 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink disabled:opacity-40"
          >
            {t('athlete.gear.addButton')}
          </button>
        )}
      </div>

      {missing && <p className="text-sm text-muted">現在還不能加，跟教練說一聲。</p>}
      {error && <p className="text-sm font-bold text-track">{error}</p>}

      {!loading && merged.length === 0 && !adding && (
        <p className="text-sm text-muted">{t('athlete.gear.empty')}</p>
      )}

      <ul className="divide-y divide-line">
        {merged.map((g) => {
          const pct = usagePct(g.distanceKm, g.maxKm);
          return (
            <li key={`${g.source}-${g.id}`} className="space-y-1.5 py-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-bold text-ink">{g.name}</span>
                <span className="shrink-0 text-xs text-muted">
                  {kindLabel(g.kind)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-xs bg-subtle">
                <div className={`h-full ${pct >= 85 ? 'bg-track' : 'bg-turf'}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="font-mono text-xs text-muted">
                跑了 {Math.round(g.distanceKm)} km，大概能穿 {g.maxKm} km{pct >= 85 ? '，該換了' : ''}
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
            showToast?.(`加了「${input.name}」`);
          }}
        />
      )}
    </section>
  );
}
