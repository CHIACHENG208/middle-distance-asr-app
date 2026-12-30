import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, Lock } from 'lucide-react';
import { DAYS_OF_WEEK, makeSessionSlot, makeTrainingBlock } from '../../data/defaultWeeklyPlan';
import WorkoutPickerModal from '../../components/WorkoutPickerModal';
import { isKey } from '../../engine/core/periodization/weekPlanner';
import { labelOfStart, startOf } from '../../engine/core/periodization/planReader';
import { nameOfAll, titleOfItems } from '../../engine/core/periodization/suggestions';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { resolvePlanWorkout } from '../../domain/workouts/planBlocks';
import { isSuppOnly, movesFromText } from '../../domain/workouts/moves';
import { isLightWorkout, roleOfCategory, rolesOf, usageOf, workoutsForRole } from '../../domain/workouts/roles';
import SessionEditor from './SessionEditor';

const keyOf = (s) => `${s.day}-${s.start}`;
const PRESET = {
  main: { category: 'main', mode: 'workout', workoutId: null },
  warmup: { category: 'warmup', mode: 'custom', customTitle: '動態熱身＋馬克操＋漸速跑', distanceM: 2000, durationMin: 18, intensityType: 'low' },
  strength: { category: 'strength', mode: 'custom', customTitle: '', durationMin: 20, intensityType: 'strength' },
  cooldown: { category: 'cooldown', mode: 'workout', workoutId: 'cd-easy' },
  aux: { category: 'aux', mode: 'custom', customTitle: '', durationMin: 15, intensityType: 'low' },
};

/** 一堂課在總表上的兩行字；有判讀結果用判讀，沒有就用教練寫的 */
function summaryOf(items, session, workoutMap) {
  const blocks = (session?.blocks || []).filter((b) => !['warmup', 'cooldown'].includes(b.category));
  const written = blocks.map((b) => resolvePlanWorkout(b, workoutMap)?.name || b.customTitle?.trim()).filter(Boolean);
  // 拉力帶、推牆這類補強不算一堂訓練，但教練要看得到有排
  const extra = blocks.map((b) => resolvePlanWorkout(b, workoutMap)).filter((w) => isSuppOnly(w?.blocks)).map((w) => w.name);
  if (items.length) return { title: titleOfItems(items), detail: [nameOfAll(items), ...extra].join('＋') };
  if (blocks.some((b) => b.category === 'main' && b.mode === 'workout' && !b.workoutId)) return { title: '還沒選主課', detail: '' };
  const only = (session?.blocks || []).map((b) => b.customTitle?.trim()).filter(Boolean).join('＋');
  // 主課還空著時直說，不拿熱身或收操當標題
  return { title: written.join('＋') || (blocks.some((b) => b.mode === 'workout' && !b.workoutId) || !only ? '還沒選主課' : only), detail: '' };
}

/** 一週總表：七天一次看完，點一堂就在原地展開操作 */
export default function WeekBoard({ planner, plan, weekStart, athletes, workouts, onChangePlan, onOpenCreateCustomWorkout, onSaveWorkout, showToast, weeklySheets = [], trainingGroups = [] }) {
  const [openKey, setOpenKey] = useState(null);
  const [picker, setPicker] = useState(null);
  const openRow = useRef(null);
  // 手機上展開後把那堂課捲到最上面，操作按鈕才看得到
  useEffect(() => {
    if (openKey && window.innerWidth < 1024) openRow.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [openKey]);
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const { slots, contents } = planner.board;
  const usage = useMemo(() => usageOf(weeklySheets), [weeklySheets]);
  const groupIds = useMemo(() => [...new Set(athletes.map((a) => a.groupId || 'distance'))], [athletes]);
  const [warmups, cooldowns] = useMemo(() => ['warmup', 'cooldown'].map((role) => workoutsForRole(workouts, role, { groupIds, usage }).filter((w) => isLightWorkout(rolesOf(w))).slice(0, 4)), [workouts, groupIds, usage]);
  // 輔助訓練的快速按鈕：平常的補強，最常用的在前面
  const supps = useMemo(() => workoutsForRole(workouts, 'aux', { groupIds, usage }).filter((w) => isSuppOnly(w.blocks)).slice(0, 6), [workouts, groupIds, usage]);
  // 加熱身：直接放這一組最常用的一份，再自己換
  const presetOf = (cat) => (cat === 'warmup' && warmups[0] ? { category: 'warmup', mode: 'workout', workoutId: warmups[0].id } : PRESET[cat]);

  const mutateDay = (day, fn) => onChangePlan({ ...plan, days: plan.days.map((d, i) => (i === day ? fn(d) : d)) });
  const setSessions = (day, fn) => mutateDay(day, (d) => {
    const sessions = fn(d.sessions || []).sort((a, b) => startOf(a).localeCompare(startOf(b)));
    return { ...d, sessions, sessionCount: sessions.length, restNote: sessions.length ? '' : d.restNote || '休息' };
  });
  const patchSession = (slot, fn) => setSessions(slot.day, (list) => list.map((s) => (s.id === slot.id ? fn(s) : s)));
  const sessionOf = (slot) => (slot.exists ? (plan.days[slot.day]?.sessions || []).find((s) => s.id === slot.id) || null : null);

  const addSession = (day, start, over = {}) => {
    const { blocks, ...rest } = makeSessionSlot({ periodLabel: labelOfStart(start) }, 0, 1);
    setSessions(day, (list) => [...list, { ...rest, startTime: start, lenMin: 60, auto: false, blocks, ...over }]);
    setOpenKey(`${day}-${start}`);
  };
  const addToDay = (day) => {
    const used = slots.filter((s) => s.day === day).map((s) => s.start);
    const start = (day >= 5 ? ['14:00', '07:00', '17:00'] : ['07:00', '16:00', '18:30']).find((t) => !used.includes(t));
    if (start) addSession(day, start);
  };
  const pickWorkout = (workoutId, target = picker) => {
    const { slot, blockIndex } = target;
    const chosen = { mode: 'workout', workoutId, content: null, insight: null, plan: null };
    const put = (blocks) => {
      const at = blockIndex ?? blocks.findIndex((b) => b.category === 'main');
      // 從「換一堂」進來：主課換成選的課，原本系統配的輔助課拿掉，熱身收操和備註留著
      if (blockIndex === undefined) {
        const rest = blocks.filter((b, i) => i === at || !b.plan);
        const main = makeTrainingBlock({ category: 'main', ...chosen });
        return at < 0 ? [...rest, main] : rest.map((b) => (b === blocks[at] ? { ...main, note: b.note } : b));
      }
      return blocks.map((b, i) => (i === at ? { ...b, ...chosen } : b));
    };
    if (slot.exists) patchSession(slot, (s) => ({ ...s, auto: false, blocks: put(s.blocks) }));
    else addSession(slot.day, slot.start, { lenMin: slot.lenMin, blocks: put(makeSessionSlot({}, 0, 1).blocks) });
    setPicker(null);
  };

  return (
    <section data-guide="board" className="wk-board text-xs" aria-label="一週課表">
      <ul className="space-y-2.5">
        {DAYS_OF_WEEK.map((d, day) => {
          const own = slots.map((s, i) => ({ ...s, i })).filter((s) => s.day === day);
          const rest = !own.length;
          return (
            <li key={d.key} className="sm:flex">
              <div className="flex items-center justify-between pl-2 pr-1 sm:w-24 sm:shrink-0 sm:flex-col sm:items-start sm:justify-start sm:py-2">
                <span className="text-sm font-bold text-ink">{d.label} <span className="font-scoreboard text-sm font-semibold text-muted">{addDaysToDateKey(weekStart, day).slice(5).replace('-', '/')}</span></span>
                <button type="button" aria-label={`${d.label}加一堂`} onClick={() => addToDay(day)} className="link-text inline-flex min-h-10 items-center gap-0.5 px-2 font-bold text-muted hover:text-track sm:-ml-2">＋加一堂</button>
              </div>
              <div className={`min-w-0 flex-1 overflow-hidden ${rest ? 'wk-empty' : 'glass-sheet divide-y divide-line'}`}>
                {rest && <input type="text" aria-label={`${d.label}休息備註`} value={plan.days[day]?.restNote || ''} onChange={(e) => mutateDay(day, (x) => ({ ...x, restNote: e.target.value }))} placeholder="休息" className="h-11 w-full bg-transparent px-3 text-muted" />}
                {own.map((slot) => {
                  const session = sessionOf(slot);
                  const items = contents[slot.i];
                  const key = keyOf(slot);
                  const open = openKey === key;
                  const clash = planner.conflicts.has(slot.i);
                  const text = session ? summaryOf(items, session, workoutMap) : null;
                  return (
                    <div key={slot.id || key} ref={open ? openRow : null} data-tone={clash ? 'clash' : items?.some(isKey) ? 'hard' : text ? 'easy' : undefined} className="wk-row">
                      <button type="button" aria-expanded={open} onClick={() => setOpenKey(open ? null : key)} className={`flex min-h-12 w-full items-center gap-3 px-3 text-left ${text ? 'py-2.5' : 'py-1'}`}>
                        <span className={`w-10 shrink-0 whitespace-nowrap font-scoreboard text-base ${text ? 'font-bold text-ink' : 'font-semibold text-muted'}`}>{slot.start}</span>
                        {text ? (
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <strong className="text-base leading-snug text-ink">{text.title}</strong>
                              {items.some(isKey) && <span className="rounded-xs border border-track/35 bg-track-tint px-1 font-bold text-track">高強度</span>}
                              {session && !session.auto && items.length > 0 && <Lock aria-label="已固定" className="h-3 w-3 text-muted" />}
                              {clash && <span className="inline-flex items-center gap-0.5 font-bold text-track"><AlertTriangle className="h-3 w-3" />間隔不夠</span>}
                            </span>
                            {text.detail && <span className="block leading-relaxed text-muted">{text.detail}</span>}
                          </span>
                        ) : <span className="flex-1 text-muted">還沒排，點這裡選一堂</span>}
                        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                      {open && (
                        <SessionEditor
                          planner={planner} index={slot.i} slot={slot} session={session} athletes={athletes} workouts={workouts} workoutMap={workoutMap} onSaveWorkout={onSaveWorkout}
                          onPatchSession={(patch) => {
                            patchSession(slot, (s) => ({ ...s, ...patch }));
                            if (patch.startTime) setOpenKey(`${day}-${patch.startTime}`);
                          }}
                          onPatchBlocks={(fn) => patchSession(slot, (s) => ({ ...s, auto: false, blocks: fn(s.blocks).map((b) => (typeof b === 'string' ? makeTrainingBlock(presetOf(b)) : b)) }))}
                          onRemove={() => {
                            setSessions(day, (list) => list.filter((s) => s.id !== slot.id));
                            setOpenKey(null);
                            showToast?.('已刪掉這堂，按「復原」可以拿回來');
                          }}
                          onCreateBlank={() => addSession(day, slot.start, { lenMin: slot.lenMin })}
                          onApply={(changes) => {
                            planner.apply(changes);
                            setOpenKey(null);
                          }}
                          onMove={(m) => {
                            planner.apply(m.changes);
                            setOpenKey(keyOf(m.slot));
                          }}
                          onOpenPicker={(blockIndex) => setPicker({ slot, blockIndex: typeof blockIndex === 'number' ? blockIndex : undefined, label: d.label, currentId: session?.blocks?.[blockIndex]?.workoutId, role: roleOfCategory(session?.blocks?.[blockIndex]?.category) })}
                          warmups={warmups} cooldowns={cooldowns} supps={supps}
                          onSaveText={(blockIndex, blk) => {
                            const role = roleOfCategory(blk.category);
                            const ids = groupIds.length ? groupIds : ['distance'];
                            onOpenCreateCustomWorkout?.({
                              workout: { name: '', schemaVersion: 2, roles: [role], manualPlan: {}, phases: ['GPP', 'SPP', 'COMP'], groupIds: ids, group_ids: ids, structure: {}, blocks: [{ id: `blk-${Date.now().toString(36)}`, type: 'moves', title: role === 'cooldown' ? '收操' : '熱身動作', fatigueRule: 'keep', items: movesFromText(blk.customTitle) }] },
                              onSaved: (id) => pickWorkout(id, { slot, blockIndex }),
                            });
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
      <label className="mt-4 block px-2 font-bold text-ink">本週重點 <span className="font-normal text-muted">選手看得到，可不填</span>
        <input type="text" value={plan.phaseNote || ''} onChange={(e) => onChangePlan({ ...plan, phaseNote: e.target.value })} placeholder="例如：週三下雨改室內核心" className="mt-1.5 h-11 w-full rounded-xs border border-line bg-surface px-3 font-normal text-ink" />
      </label>
      {picker && (
        <WorkoutPickerModal
          dayLabel={picker.label} periodLabel={picker.slot.start} workouts={workouts} currentWorkoutId={picker.currentId}
          trainingGroups={trainingGroups} role={picker.role} groupIds={groupIds} usage={usage}
          onSelect={(id) => pickWorkout(id)}
          onCreateCustom={(role) => { const target = picker; setPicker(null); onOpenCreateCustomWorkout?.({ roles: role === 'all' ? null : [role], onSaved: (id) => pickWorkout(id, target) }); }}
          onClose={() => setPicker(null)}
        />
      )}
    </section>
  );
}
