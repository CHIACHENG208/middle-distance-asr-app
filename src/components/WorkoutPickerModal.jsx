import { useMemo, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';
import { WORKOUT_TYPE_FILTERS, matchesTypeFilter, summarizeWorkoutPlan } from '../domain/workouts/workoutModel';
import { normalizeWorkoutToV2 } from '../domain/workouts/workoutAdapter';
import { blockLine } from '../features/workouts/blockSummary';
import { WORKOUT_ROLES, rolesOf, workoutsForRole } from '../domain/workouts/roles';

const PHASE_TEXT = { GPP: '一般準備', SPP: '專項準備', COMP: '比賽期' };
const TYPES = WORKOUT_TYPE_FILTERS.filter((f) => f.id !== 'light');
const chip = (on) => `min-h-9 shrink-0 rounded-xs border px-2.5 font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-track'}`;

/** 從課表庫選一份：從哪一段點進來，就先看那一段的課表 */
export default function WorkoutPickerModal({ dayLabel, periodLabel, workouts, currentWorkoutId, role: startRole = 'main', groupIds = [], trainingGroups = [], usage, onSelect, onCreateCustom, onClose }) {
  const [role, setRole] = useState(startRole);
  const [group, setGroup] = useState(groupIds.length === 1 ? groupIds[0] : 'all');
  const [type, setType] = useState('all');
  const [phase, setPhase] = useState('all');
  const [more, setMore] = useState(false);
  const [query, setQuery] = useState('');

  const rows = useMemo(() => workouts.map((w) => normalizeWorkoutToV2(w)), [workouts]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workoutsForRole(rows, role, { groupIds: group === 'all' ? groupIds : [group], usage }).filter((w) => {
      if (group !== 'all' && !(w.groupIds || w.group_ids || []).includes(group)) return false;
      if (!matchesTypeFilter(w, role === 'warmup' || role === 'cooldown' ? 'all' : type)) return false;
      if (phase !== 'all' && !(w.phases || []).includes(phase)) return false;
      return !q || `${w.code} ${w.name} ${w.structure?.standardText || ''} ${w.benefits || ''}`.toLowerCase().includes(q);
    });
  }, [rows, role, group, groupIds, usage, type, phase, query]);
  const roleLabel = WORKOUT_ROLES.find((r) => r.id === role)?.label;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 text-xs sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="選課表">
      <div className="field-sheet flex h-[92dvh] w-full max-w-2xl flex-col overflow-hidden sm:h-[85dvh]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface pl-4 pr-1 text-ink">
          <h2 className="min-w-0 truncate py-3 font-editorial-title text-base font-bold">選課表 <span className="font-mono text-xs font-normal text-muted">{dayLabel} {periodLabel}</span></h2>
          <button type="button" aria-label="關閉" onClick={onClose} className="icon-btn flex h-12 w-12 shrink-0 items-center justify-center text-muted hover:text-ink"><X className="h-5 w-5" /></button>
        </div>

        <div role="tablist" aria-label="用在哪一段" className="tab-bar flex shrink-0 border-b border-line bg-surface">
          {[...WORKOUT_ROLES, { id: 'all', label: '全部' }].map((r) => (
            <button key={r.id} type="button" role="tab" aria-selected={role === r.id} onClick={() => setRole(r.id)} className={`min-h-12 flex-1 border-b-2 text-sm font-bold ${role === r.id ? 'border-track text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{r.label}</button>
          ))}
        </div>

        <div className="shrink-0 space-y-2 border-b border-line bg-paper p-3">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input type="search" aria-label="搜尋課表" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="名稱、編號或內容" className="h-11 w-full rounded-xs border border-line bg-surface pl-8 pr-2 text-sm text-ink" />
            </div>
            {onCreateCustom && <button type="button" onClick={() => onCreateCustom(role)} className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark">新增{role === 'all' ? '課表' : roleLabel}</button>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select aria-label="組別" value={group} onChange={(e) => setGroup(e.target.value)} className="h-9 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink">
              <option value="all">全部組別</option>
              {trainingGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className={chip(false)}>篩選{type !== 'all' || phase !== 'all' ? '（已選）' : ''}<ChevronDown className={`ml-0.5 inline h-3.5 w-3.5 ${more ? 'rotate-180' : ''}`} /></button>
            <span className="ml-auto text-muted"><strong className="font-mono text-ink">{shown.length}</strong> 份，常用的在前</span>
          </div>
          {more && (
            <div className="space-y-1.5">
              {role !== 'warmup' && role !== 'cooldown' && <div className="pick-bar flex flex-wrap gap-1.5">{TYPES.map((f) => <button key={f.id} type="button" aria-pressed={type === f.id} onClick={() => setType(f.id)} className={chip(type === f.id)}>{f.label}</button>)}</div>}
              <div className="pick-bar flex flex-wrap gap-1.5">{[{ id: 'all' }, ...PHASE_OPTIONS].map((p) => <button key={p.id} type="button" aria-pressed={phase === p.id} onClick={() => setPhase(p.id)} className={chip(phase === p.id)}>{PHASE_TEXT[p.id] || '不限階段'}</button>)}</div>
            </div>
          )}
        </div>

        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto bg-surface">
          {shown.map((w) => {
            const on = w.id === currentWorkoutId;
            const light = rolesOf(w).every((r) => r === 'warmup' || r === 'cooldown');
            const groups = (w.groupIds || w.group_ids || []).map((id) => trainingGroups.find((g) => g.id === id)?.short_name || '').filter(Boolean);
            return (
              <li key={w.id}>
                <button type="button" aria-pressed={on} onClick={() => onSelect(w.id)} className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left ${on ? 'bg-track-tint' : 'hover:bg-paper'}`}>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2"><strong className="text-sm text-ink">{w.name}</strong><span className="font-mono text-muted">#{w.code}</span></span>
                    <span className="line-clamp-2 leading-relaxed text-muted">{light ? w.blocks.map(blockLine).join('、') : [w.structure?.standardText, w.structure?.restText].filter(Boolean).join('｜')}</span>
                  </span>
                  <span className="shrink-0 text-right text-muted">{light ? '' : GOAL_OPTIONS.find((g) => g.id === w.goal)?.short}<span className="block">{groups.length === trainingGroups.length ? '全隊' : groups.join('、')}</span><span className="block font-mono">約 {summarizeWorkoutPlan(w).estMinutes} 分</span></span>
                  {on && <Check aria-label="目前選的" className="h-4 w-4 shrink-0 text-track" />}
                </button>
              </li>
            );
          })}
          {!shown.length && (
            <li className="space-y-3 px-4 py-10 text-center text-muted">
              <p className="text-sm font-bold text-ink">沒有符合的課表</p>
              <button type="button" onClick={() => { setQuery(''); setType('all'); setPhase('all'); setGroup('all'); }} className="min-h-10 rounded-xs border border-line px-4 font-bold text-ink">清除篩選</button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
