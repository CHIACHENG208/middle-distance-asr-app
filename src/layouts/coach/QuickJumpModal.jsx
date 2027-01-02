import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ClipboardList, Dumbbell, FileText, Search, User, X } from 'lucide-react';
import { personPath } from '../../features/team-first/useFocusAthlete';
import { useAthletePanel } from '../../features/athlete-panel/AthletePanelHost';
import { useApp } from '../../contexts/AppContext';
import { useCopy } from '../../features/site-copy/useCopy';
import MovePictures from '../../features/workouts/components/MovePictures';
import { sendTo } from '../../utils/arrival';
import { buildQuickJumpResults, commonTasks, workoutsWithMove } from './quickJumpModel';

const ICON = { athlete: User, task: ArrowRight, page: FileText, workout: ClipboardList, more: ClipboardList, move: Dumbbell };
const KIND = { athlete: '選手', task: '要做的事', page: '頁面', workout: '課表', more: '課表', move: '動作' };

function Row({ item, on, onPick }) {
  const Icon = ICON[item.kind];
  const ref = useRef(null);
  useEffect(() => {
    if (on) ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [on]);
  return (
    <li>
      <button ref={ref} type="button" data-result={item.key} onClick={() => onPick(item)} className={`flex min-h-12 w-full items-center gap-2.5 px-4 py-2 text-left text-sm ${on ? 'bg-track-tint' : 'hover:bg-paper'}`}>
        <Icon className="h-4 w-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-ink">{item.title}</span>
          {item.sub && <span className="block truncate text-xs text-muted">{item.sub}</span>}
        </span>
        <span className="shrink-0 text-xs text-muted">{KIND[item.kind]}</span>
      </button>
    </li>
  );
}

/** 搜尋：找選手、頁面、課表、動作，也聽得懂要做的事。需要選人的，選完直接打開他的那一塊 */
export default function QuickJumpModal({ open, onClose }) {
  const app = useApp();
  const { athletes, trainingGroups, workouts, appConfig, coachProfile, setSelectedAthleteId } = app;
  const t = useCopy();
  const navigate = useNavigate();
  const panel = useAthletePanel();
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [step, setStep] = useState(null); // { task } 要選哪一位；{ move } 看這個動作

  const isPhysio = coachProfile?.role === 'physio';
  const isSuperAdmin = coachProfile?.role === 'super_admin';
  const customMoves = appConfig?.period_settings?.exercises;

  const results = useMemo(() => {
    if (!open) return [];
    const input = { query, athletes, trainingGroups, t };
    if (step?.task) return buildQuickJumpResults({ ...input, limit: Infinity }).filter((x) => x.kind === 'athlete');
    if (step?.move) return workoutsWithMove(step.move, workouts).map((w) => ({ kind: 'workout', key: `w-${w.id}`, id: w.id, title: w.name, sub: `#${w.code}` }));
    return buildQuickJumpResults({ ...input, workouts, customMoves, isPhysio, isSuperAdmin });
  }, [open, step, query, athletes, trainingGroups, workouts, customMoves, isPhysio, isSuperAdmin, t]);
  const missed = !step && Boolean(query.trim()) && results.length === 0;
  const rows = missed ? commonTasks({ isPhysio, isSuperAdmin }).map((task) => ({ kind: 'task', key: `t-${task.id}`, task, title: task.title, sub: task.sub })) : results;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCursor(0);
    setStep(null);
  }, [open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
  }, [open, step]);

  useEffect(() => {
    setCursor(0);
  }, [query, step]);

  if (!open) return null;

  const go = (to, job = {}) => {
    sendTo({ ...job, path: to.split('?')[0] });
    navigate(to);
  };

  const runTask = (task, athleteId = '') => {
    if (task.who && !athleteId) {
      setStep({ task });
      setQuery('');
      return;
    }
    const job = { page: task.page, spot: task.spot, press: task.press, tab: task.tab, add: task.add, only: task.only, athleteId };
    const athlete = athletes.find((a) => a.id === athleteId) || null;
    if (athlete) setSelectedAthleteId(athlete.id);
    onClose();
    if (task.who === 'watch') app.openSyncAuditDrawer(athlete.id);
    else if (task.who === 'consent') app.setConsentModalAthlete(athlete);
    else if (task.who === 'edit') {
      sendTo(job);
      app.setAthleteModalState({ open: true, athlete });
    } else if (task.who === 'proxy') go('/coach/overview', { page: 'overview', proxy: athlete.id });
    else if (task.who) go(task.who.replace('{id}', encodeURIComponent(athlete.id)), job);
    else if (task.tool === 'workout') app.setWorkoutEditorState({ open: true, workout: null });
    else if (task.tool === 'athlete') app.setAthleteModalState({ open: true, athlete: null });
    else if (task.tool === 'trash') app.setTrashDrawerOpen(true);
    else if (task.tool === 'install') app.handleInstallClick();
    else if (task.tool === 'push') go('/coach/overview', { page: 'overview', push: true });
    else go(task.to, job);
  };

  const selectItem = (item) => {
    if (!item) return;
    if (item.kind === 'task') {
      runTask(item.task, item.athleteId);
      return;
    }
    if (item.kind === 'move') {
      setStep({ move: item.move });
      return;
    }
    if (step?.task) {
      runTask(step.task, item.id);
      return;
    }
    if (item.kind === 'athlete') {
      setSelectedAthleteId(item.id);
      if (panel) panel.openPanel(item.id, athletes.map((a) => a.id));
      else navigate(personPath('/coach/monitor', item.id));
    } else if (item.kind === 'workout') app.setDetailState({ workoutId: item.id, team: true });
    else if (item.kind === 'more') go('/coach/workouts', { page: 'workouts', query: item.query });
    else navigate(item.to);
    onClose();
  };

  const back = () => {
    setStep(null);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return; // 注音選字時的 Enter 和上下鍵不算
    if (e.key === 'Escape') {
      if (step) back();
      else onClose();
    } else if (e.target !== inputRef.current) return; // 焦點在按鈕上時，Enter 按的是那顆按鈕
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => (rows.length ? (c + 1) % rows.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => (rows.length ? (c - 1 + rows.length) % rows.length : 0));
    } else if (e.key === 'Enter' && rows[cursor]) {
      e.preventDefault();
      selectItem(rows[cursor]);
    }
  };

  const square = 'icon-btn flex h-11 w-11 shrink-0 items-center justify-center rounded text-muted hover:bg-subtle hover:text-ink';
  return (
    <div className="no-print fixed inset-0 z-[75] flex items-start justify-center bg-ink/55 p-4 pt-16 sm:pt-24">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="搜尋"
        onKeyDown={handleKeyDown}
        className="relative z-10 flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-2xl"
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-line px-3.5 py-2.5">
          {step ? <button type="button" autoFocus={Boolean(step.move)} onClick={back} aria-label="回到搜尋" className={`${square} -ml-2`}><ArrowLeft className="h-4 w-4" /></button> : <Search className="h-4 w-4 shrink-0 text-muted" />}
          {step?.move ? <h2 className="min-w-0 flex-1 truncate text-base font-bold text-ink">{step.move.name}</h2> : (
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={step ? `${step.task.title}，找哪一位` : '搜尋選手、課表和要做的事'}
              placeholder={step ? '哪一位？打名字或座號' : '找選手、課表，或打「請假」'}
              className="h-11 w-full min-w-0 bg-transparent px-2 text-base text-ink outline-none placeholder:text-muted"
            />
          )}
          <button type="button" onClick={onClose} aria-label="關閉搜尋" className={`${square} -mr-2`}><X className="h-4 w-4" /></button>
        </div>

        <div className="min-h-0 overflow-y-auto sm:max-h-[28rem]">
          {step?.task && <p className="border-b border-line px-4 py-2.5 text-sm font-bold text-ink">{step.task.title}：選一位</p>}
          {step?.task && rows.length === 0 && <p className="px-4 py-5 text-sm text-ink">名單裡沒有「{query.trim()}」。打名字或座號的一部分也可以。</p>}
          {step?.move && (
            <div className="space-y-2.5 border-b border-line px-4 py-3 text-sm text-ink">
              {step.move.cue && <p>{step.move.cue}</p>}
              <MovePictures item={{ exerciseId: step.move.id, name: step.move.name }} />
              <p className="font-bold">{rows.length ? `用到這個動作的課表 ${rows.length} 份` : '還沒有課表用到這個動作。按「新增課表」，在「加內容」裡選得到。'}</p>
              {!rows.length && <button type="button" onClick={() => { onClose(); app.setWorkoutEditorState({ open: true, workout: null }); }} className="inline-flex min-h-11 items-center rounded-xs border border-line bg-surface px-4 font-bold">新增課表</button>}
            </div>
          )}
          {missed && (
            <div role="status" className="border-b border-line px-4 py-3 text-sm text-ink">
              <p className="font-bold">找不到「{query.trim()}」</p>
              <p className="mt-0.5 text-muted">改打短一點的詞，像請假、手錶、密碼，或選手的名字、座號、課表編號。下面是常用的幾件事。</p>
            </div>
          )}
          <ul className="divide-y divide-line/60">
            {rows.map((item, i) => <Row key={item.key} item={item} on={i === cursor} onPick={selectItem} />)}
          </ul>
        </div>
      </div>
    </div>
  );
}
