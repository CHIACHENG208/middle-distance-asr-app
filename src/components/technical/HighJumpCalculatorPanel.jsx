import React, { useState } from 'react';
import HighJumpFootprintCalculator from './HighJumpFootprintCalculator';
import HighJumpTrainingPlan from './HighJumpTrainingPlan';
import HighJumpHeightTable from './HighJumpHeightTable';

const VIEWS = [
  { id: 'measure', label: '助跑丈量' },
  { id: 'train', label: '訓練步驟' },
  { id: 'table', label: '高度參考表' },
];

/** 跳高助跑：用腳印算入彎點、看訓練步驟、查原本的高度參考表 */
export default function HighJumpCalculatorPanel(props) {
  const [view, setView] = useState('measure');
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="跳高助跑" className="grid grid-cols-3 gap-1.5 sm:max-w-md">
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
      <div hidden={view !== 'measure'}>
        <HighJumpFootprintCalculator key={props.athlete?.id || 'none'} {...props} />
      </div>
      {view === 'train' && <HighJumpTrainingPlan />}
      {view === 'table' && <HighJumpHeightTable key={props.athlete?.id || 'none'} {...props} />}
    </div>
  );
}
