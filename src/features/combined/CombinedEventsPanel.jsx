import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, Table2, Target } from 'lucide-react';
import {
  COMBINED_DIVISIONS,
  DIVISION_ORDER,
  evaluateDivision,
  evenSplit,
  guessDivisionForAthlete,
} from '../../engine/combinedEvents';
import { normalizeEventKey } from '../../engine/seasonEngine';
import GlassTabs from '../../components/common/GlassTabs';
import CombinedLive from './live/CombinedLive';
import CombinedScoreTab from './CombinedScoreTab';
import CombinedTargetTab from './CombinedTargetTab';
import CombinedTableTab from './CombinedTableTab';

const MODES = [
  { id: 'live', label: '比賽中' },
  { id: 'history', label: '歷次成績' },
  { id: 'score', label: '算總分' },
  { id: 'target', label: '想拿幾分' },
  { id: 'table', label: '換算表' },
];

// 每位選手分開記。舊的 v1 沒有記是誰的，不帶進來
const STORE_KEY = 'mdjh_combined_events_v2';
function readAll() {
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}') || {};
  } catch {
    return {}; // 無痕模式或被封鎖時從空白開始
  }
}
export const loadStore = (athleteId) => readAll()[athleteId] || {};
export function saveStore(athleteId, data) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...readAll(), [athleteId]: data }));
  } catch {
    // 儲存失敗只影響「下次打開還記得」，不影響計算
  }
}

/** 從選手個人最佳（personalBests）帶入該組別各項成績 */
export function marksFromPersonalBests(athlete, divisionId) {
  const pbs = Array.isArray(athlete?.personalBests) ? athlete.personalBests : [];
  const byKey = new Map(pbs.filter((p) => p?.mark).map((p) => [normalizeEventKey(p.event), String(p.mark)]));
  const out = {};
  for (const e of COMBINED_DIVISIONS[divisionId].events) {
    if (byKey.has(e.eventKey)) out[e.id] = byKey.get(e.eventKey);
  }
  return out;
}

/** 試算：算總分、想拿幾分、換算表。換選手時整塊重新掛載，讀那一位自己的 */
function CombinedCalculator({ athlete, mode, showToast }) {
  const athleteId = athlete?.id || 'none';
  const stored = useMemo(() => loadStore(athleteId), [athleteId]);
  const [divisionId, setDivisionId] = useState(() => stored.divisionId || guessDivisionForAthlete(athlete));
  const [handTiming, setHandTiming] = useState(Boolean(stored.handTiming));
  const [marksByDiv, setMarksByDiv] = useState(() => stored.marksByDiv || {});
  const [targetByDiv, setTargetByDiv] = useState(() => stored.targetByDiv || {});
  const [allocByDiv, setAllocByDiv] = useState(() => stored.allocByDiv || {});

  useEffect(() => {
    saveStore(athleteId, { divisionId, handTiming, marksByDiv, targetByDiv, allocByDiv });
  }, [athleteId, divisionId, handTiming, marksByDiv, targetByDiv, allocByDiv]);

  const division = COMBINED_DIVISIONS[divisionId];
  const marks = marksByDiv[divisionId] || {};
  const target = Number(targetByDiv[divisionId]) || division.defaultTarget;
  const alloc = allocByDiv[divisionId] || evenSplit(divisionId, target);
  const evaluation = useMemo(() => evaluateDivision(divisionId, marks, handTiming), [divisionId, marks, handTiming]);

  const setMark = (id, value) =>
    setMarksByDiv((prev) => ({ ...prev, [divisionId]: { ...(prev[divisionId] || {}), [id]: value } }));

  const setAlloc = useCallback(
    (id, value) =>
      setAllocByDiv((prev) => ({
        ...prev,
        [divisionId]: {
          ...(prev[divisionId] || evenSplit(divisionId, target)),
          [id]: Math.max(0, Math.min(1300, Math.round(Number(value) || 0))),
        },
      })),
    [divisionId, target]
  );

  const setTarget = (value) => {
    const t = Math.max(0, Math.round(Number(value) || 0));
    setTargetByDiv((prev) => ({ ...prev, [divisionId]: t }));
    setAllocByDiv((prev) => ({ ...prev, [divisionId]: evenSplit(divisionId, t) }));
  };

  const pbMarks = useMemo(() => (athlete ? marksFromPersonalBests(athlete, divisionId) : {}), [athlete, divisionId]);
  const pbCount = Object.keys(pbMarks).length;
  const prefill = () => {
    setMarksByDiv((prev) => ({ ...prev, [divisionId]: { ...(prev[divisionId] || {}), ...pbMarks } }));
    showToast?.(`已帶入 ${athlete.name} 的 ${pbCount} 項個人最佳`);
  };

  return (
    <div className="space-y-4 text-ink">
      <section className="field-sheet space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">全能運動計分與換算</h2>
            <p className="text-[0.6875rem] text-muted">項目順序與器材依全中運田徑技術手冊；分數依國際田總全能計分表。</p>
          </div>
          <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-xs border border-line bg-paper px-3 py-2 text-xs font-medium">
            <input type="checkbox" checked={handTiming} onChange={(e) => setHandTiming(e.target.checked)} className="h-4 w-4 accent-track" />
            手計時（短距離 +0.24 秒、400m +0.14 秒）
          </label>
        </div>

        <div data-guide="ce-kind" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DIVISION_ORDER.map((id) => {
            const d = COMBINED_DIVISIONS[id];
            const active = id === divisionId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setDivisionId(id)}
                aria-pressed={active}
                className={`rounded-xs border px-3 py-2 text-left ${active ? 'border-ink bg-ink text-white' : 'border-line bg-paper text-ink hover:border-ink'}`}
              >
                <div className="text-sm font-bold">{d.name}</div>
                <div className={`font-mono text-[0.6875rem] ${active ? 'text-white/85' : 'text-muted'}`}>
                  {d.events.map((e) => e.short).join('・')}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div data-guide="ce-body">
      {mode === 'score' && (
        <CombinedScoreTab
          evaluation={evaluation}
          handTiming={handTiming}
          target={target}
          onMarkChange={setMark}
          onClear={() => setMarksByDiv((prev) => ({ ...prev, [divisionId]: {} }))}
          onPrefill={pbCount > 0 ? prefill : null}
          prefillLabel={athlete ? `帶入 ${athlete.name} 的個人最佳（${pbCount} 項）` : ''}
          athleteName={athlete?.name || ''}
        />
      )}
      {mode === 'target' && (
        <CombinedTargetTab
          division={division}
          target={target}
          alloc={alloc}
          handTiming={handTiming}
          evaluation={evaluation}
          onTargetChange={setTarget}
          onEvenSplit={() => setAllocByDiv((prev) => ({ ...prev, [divisionId]: evenSplit(divisionId, target) }))}
          onAllocChange={setAlloc}
        />
      )}
      {mode === 'table' && <CombinedTableTab division={division} handTiming={handTiming} />}
      </div>
    </div>
  );
}

// 全能（技術分析頁的一個分頁）
export default function CombinedEventsPanel({ athlete, onSelectAthlete, showToast }) {
  const [mode, setMode] = useState('live');
  return (
    <div className="space-y-4 text-ink">
      <GlassTabs guide="ce-mode" label="全能" items={MODES} value={mode} onChange={setMode} />
      {mode === 'live' || mode === 'history'
        ? <CombinedLive mode={mode} setMode={setMode} athlete={athlete} onSelectAthlete={onSelectAthlete} />
        : <CombinedCalculator key={athlete?.id || 'none'} athlete={athlete} mode={mode} showToast={showToast} />}
    </div>
  );
}
