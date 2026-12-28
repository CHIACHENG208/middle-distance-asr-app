import { isMixedLine, libraryItem, pictureIdsOf } from '../movePictures';
import { DRILL_VISUAL_IDS } from '../drillVisual';
import { poseOf } from '../poseVisual';
import ApproachDiagram from './ApproachDiagram';
import DrillDiagram from './DrillDiagram';
import FootPatternDiagram from './FootPatternDiagram';
import PoseDiagram from './PoseDiagram';

const DISCIPLINE = { highjump: 'highJump', longjump: 'longJump', triplejump: 'tripleJump' };

function Picture({ id, block, athlete }) {
  if (poseOf(id)) return <PoseDiagram id={id} />;
  if (DRILL_VISUAL_IDS.includes(id)) return <DrillDiagram item={{ exerciseId: id }} block={block} athlete={athlete} />;
  const x = libraryItem(id);
  if (x?.footPattern) return <FootPatternDiagram pattern={x.footPattern} contacts={x.footPattern.steps.length} athlete={athlete} />;
  return <ApproachDiagram item={{ exerciseId: id, name: x.name, approachSteps: x.approach, noJump: x.noJump }} block={{ type: 'tech', discipline: DISCIPLINE[x.pattern], autoInjectTechMarks: true }} athlete={athlete} />;
}

/** 動作的圖。課表自己存了腳步或助跑步數的，由 drawn 告知已經畫過，不重複 */
export default function MovePictures({ item, block = null, athlete = null, drawn = false }) {
  const mixed = isMixedLine(item);
  const ids = pictureIdsOf(item).filter((id) => mixed || !drawn || poseOf(id) || DRILL_VISUAL_IDS.includes(id));
  if (!ids.length) return null;
  if (!mixed) return ids.map((id) => <Picture key={id} id={id} block={block} athlete={athlete} />);
  return (
    <details className="rounded-xs border border-line">
      <summary className="flex min-h-11 cursor-pointer items-center px-2.5 text-xs font-bold text-track">看圖（{ids.length} 張）</summary>
      <div className="space-y-2 px-2.5 pb-2.5">
        {ids.map((id) => (
          <div key={id} className="space-y-1">
            <div className="text-xs font-bold text-ink">{libraryItem(id)?.name || poseOf(id)?.title}</div>
            <Picture id={id} block={block} athlete={athlete} />
          </div>
        ))}
      </div>
    </details>
  );
}
