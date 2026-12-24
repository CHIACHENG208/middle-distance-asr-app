import React, { useState } from 'react';
import HighJumpPresetPlanner from './HighJumpPresetPlanner';
import HighJumpFootprintCalculator from './HighJumpFootprintCalculator';
import HighJumpTrainingPlan from './HighJumpTrainingPlan';
import HighJumpTeamMarks from './HighJumpTeamMarks';
import HighJumpHeightTable from './HighJumpHeightTable';
import { TAKEOFF_PLAN } from '../../data/highJumpTakeoffPlan';

const VIEWS = [
  { id: 'measure', label: '步點與節奏' },
  { id: 'train', label: '助跑訓練' },
  { id: 'takeoff', label: '起跳訓練' },
  { id: 'table', label: '高度參考表' },
];

/** 跳高：9／11 步的標記與節奏、助跑訓練、起跳訓練、原本的高度參考表；有影片時才用腳印細算 */
export default function HighJumpCalculatorPanel(props) {
  const [view, setView] = useState('measure');
  const id = props.athlete?.id || 'none';
  return (
    <div className="space-y-4">
      <div data-guide="hj-modes" role="tablist" aria-label="跳高" className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:max-w-xl">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={`h-11 rounded-xs border text-sm font-bold ${view === v.id ? 'bg-ink text-white border-ink' : 'bg-surface text-ink border-line hover:bg-subtle'}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      {/* 換選手時重新帶入那個人的資料，不留上一位的數字 */}
      <div hidden={view !== 'measure'} className="space-y-4">
        <HighJumpPresetPlanner key={id} {...props} />
        <div data-guide="hj-team"><HighJumpTeamMarks athletes={props.athletes} currentId={id} onSelect={props.onSelectAthlete} /></div>
        <details className="field-sheet p-4 text-sm">
          <summary className="cursor-pointer font-bold text-ink">進階：有影片或腳印數據時，用腳印細算（可不用）</summary>
          <div className="mt-4"><HighJumpFootprintCalculator key={id} {...props} /></div>
        </details>
      </div>
      {view === 'train' && <div data-guide="hj-plan"><HighJumpTrainingPlan /></div>}
      {view === 'takeoff' && <div data-guide="hj-plan"><HighJumpTrainingPlan key="takeoff" plan={TAKEOFF_PLAN} /></div>}
      {view === 'table' && <div data-guide="hj-table"><HighJumpHeightTable key={id} {...props} /></div>}
    </div>
  );
}
