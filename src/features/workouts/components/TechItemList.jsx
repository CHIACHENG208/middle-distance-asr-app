import { Timer } from 'lucide-react';
import { barTextOf, isJumpItem, techDoseText, techRestText } from '../../../domain/workouts/jumpSession';
import { resolveGenderSpec } from '../../../domain/workouts/workoutFormatter';
import ApproachDiagram from './ApproachDiagram';
import FootPatternDiagram from './FootPatternDiagram';
import MovePictures from './MovePictures';

const tag = 'inline-flex min-h-7 items-center gap-1 rounded-xs border border-line bg-surface px-2 py-0.5 font-bold text-ink';

/** 專項技術的動作清單：量、桿高、休息排成一列標籤，下面接助跑圖或腳步圖 */
export default function TechItemList({ block, athlete, reduced = false }) {
  const items = (block.items || []).filter((it) => it.name);
  return (
    <ol className="divide-y divide-line/60">
      {items.map((it, i) => {
        const bar = barTextOf(it, athlete, reduced);
        const rest = techRestText(it);
        return (
          <li key={it.id || i} className="space-y-1.5 py-2.5 text-[0.6875rem] first:pt-0.5 last:pb-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <strong className="min-w-0 text-sm text-ink">{it.name}{resolveGenderSpec(it, athlete?.sex)}</strong>
              <span className={`shrink-0 text-sm font-extrabold ${isJumpItem(it, block) ? 'text-track' : 'text-ink'}`}>{techDoseText(it, reduced)}</span>
            </div>
            {it.cue && <p className="text-muted">{it.cue}</p>}
            {(bar || rest) && (
              <div className="flex flex-wrap gap-1.5">
                {bar && <span className={tag}>{bar}</span>}
                {rest && <span className={tag}><Timer className="h-3 w-3 shrink-0 text-track" />{rest}</span>}
              </div>
            )}
            <ApproachDiagram item={it} block={block} athlete={athlete} />
            <MovePictures item={it} block={block} athlete={athlete} drawn={Boolean(it.footPattern || it.exerciseId)} />
            {it.footPattern && <FootPatternDiagram pattern={it.footPattern} contacts={it.footPattern.steps?.length} athlete={athlete} />}
          </li>
        );
      })}
    </ol>
  );
}
