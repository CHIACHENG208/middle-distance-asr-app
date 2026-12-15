import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, Table2, Target, Timer } from 'lucide-react';
import {
  COMBINED_DIVISIONS,
  DIVISION_ORDER,
  evaluateDivision,
  evenSplit,
  guessDivisionForAthlete,
} from '../../engine/combinedEvents';
import { normalizeEventKey } from '../../engine/seasonEngine';
import CombinedScoreTab from './CombinedScoreTab';
import CombinedTargetTab from './CombinedTargetTab';
import CombinedTableTab from './CombinedTableTab';

const MODES = [
  { id: 'score', label: '成績計分', icon: Calculator },
  { id: 'target', label: '目標配分反推', icon: Target },
  { id: 'table', label: '分數換算表', icon: Table2 },
];

const STORE_KEY = 'mdjh_combined_events_v1';
function loadStore() {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {}; // 無痕模式或被封鎖時從空白開始
  }
}
function saveStore(data) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(data));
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

// 全能運動計分與換算（技術分析頁的一個分頁）
export default function CombinedEventsPanel({ athlete, showToast }) {
  const stored = useMemo(loadStore, []);
  const [divisionId, setDivisionId] = useState(() => stored.divisionId || guessDivisionForAthlete(athlete));
  const [mode, setMode] = useState('score');
  const [handTiming, setHandTiming] = useState(Boolean(stored.handTiming));
  const [marksByDiv, setMarksByDiv] = useState(() => stored.marksByDiv || {});
  const [targetByDiv, setTargetByDiv] = useState(() => stored.targetByDiv || {});
  const [allocByDiv, setAllocByDiv] = useState(() => stored.allocByDiv || {});

  useEffect(() => {
    saveStore({ divisionId, handTiming, marksByDiv, targetByDiv, allocByDiv });
  }, [divisionId, handTiming, marksByDiv, targetByDiv, allocByDiv]);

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
            <div className="font-mono text-[0.625rem] font-bold uppercase tracking-widest text-muted">
              World Athletics Combined Events Scoring
            </div>
            <h2 className="text-lg font-bold">全能運動計分與換算</h2>
            <p className="text-[0.6875rem] text-muted">項目順序與器材依全中運田徑技術手冊；分數依國際田總全能計分表。</p>
          </div>
          <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-xs border border-line bg-paper px-3 py-2 text-xs font-medium">
            <input type="checkbox" checked={handTiming} onChange={(e) => setHandTiming(e.target.checked)} className="h-4 w-4 accent-track" />
            <Timer className="h-3.5 w-3.5 text-track" />
            手計時（短距離 +0.24 秒、400m +0.14 秒）
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DIVISION_ORDER.map((id) => {
            const d = COMBINED_DIVISIONS[id];
            const active = id === divisionId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setDivisionId(id)}
                aria-pressed={active}
                className={`rounded-xs border px-3 py-2 text-left ${active ? 'border-track bg-track text-white' : 'border-line bg-paper text-ink hover:border-ink'}`}
              >
                <div className="text-sm font-bold">{d.name}</div>
                <div className={`font-mono text-[0.6875rem] ${active ? 'text-white/85' : 'text-muted'}`}>
                  {d.events.map((e) => e.short).join('・')}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                aria-pressed={active}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xs border px-3 text-xs font-bold ${active ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-paper'}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
      </section>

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
  );
}
