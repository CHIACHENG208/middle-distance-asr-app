import { ArrowLeft, ChevronLeft, ChevronRight, Edit3, FileCheck2, KeyRound, RefreshCw } from 'lucide-react';
import MoreMenu from '../../components/common/MoreMenu';
import { useApp } from '../../contexts/AppContext';

const round = 'icon-btn flex h-11 w-9 sm:w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5';

/** 個人頁最上面唯一的一列：回全隊、是誰、換人、少用的動作。往下捲也看得到 */
export default function FocusBar({ athlete, athletes, groups, backLabel = '回全隊', onBack, onSwitch }) {
  const { setAthleteModalState, setConsentModalAthlete, syncAthleteGarmin, syncingAthleteId, openSyncAuditDrawer } = useApp();
  const order = groups.flatMap((g) => athletes.filter((a) => (a.groupId || 'distance') === g.id));
  const at = order.findIndex((a) => a.id === athlete.id);
  const step = (n) => order.length && onSwitch(order[(at + n + order.length) % order.length].id);
  const syncing = syncingAthleteId === athlete.id;
  return (
    <div data-guide="focus" data-guide-bar="top" className="no-print sticky top-0 z-30 flex items-center gap-2">
      <div className="liquid-glass relative flex min-w-0 flex-1 items-center gap-1 rounded-full p-1">
        <button type="button" onClick={onBack} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-sm sm:px-3.5 font-bold text-ink hover:bg-ink/5"><ArrowLeft className="h-4 w-4" /><span className="hidden sm:inline">{backLabel}</span></button>
        <button type="button" aria-label="上一位選手" onClick={() => step(-1)} className={`${round} ml-auto`}><ChevronLeft className="h-5 w-5" /></button>
        <select aria-label="換選手" value={athlete.id} onChange={(e) => onSwitch(e.target.value)} className="h-11 min-w-0 max-w-[15rem] flex-1 rounded-full bg-transparent px-0 text-center text-sm sm:px-2 sm:text-base font-bold text-ink outline-none">
          {groups.map((g) => {
            const own = athletes.filter((a) => (a.groupId || 'distance') === g.id);
            return own.length ? <optgroup key={g.id} label={g.name}>{own.map((a) => <option key={a.id} value={a.id}>{a.name} {a.mainEvent}</option>)}</optgroup> : null;
          })}
        </select>
        <button type="button" aria-label="下一位選手" onClick={() => step(1)} className={`${round} mr-auto`}><ChevronRight className="h-5 w-5" /></button>
      </div>
      <MoreMenu items={[
        { label: '編輯資料', icon: Edit3, onClick: () => setAthleteModalState({ open: true, athlete }) },
        { label: syncing ? '手錶同步中…' : '同步手錶', icon: RefreshCw, disabled: syncing, onClick: () => syncAthleteGarmin(athlete.id, 14) },
        { label: '手錶匯入檢查', icon: FileCheck2, onClick: () => openSyncAuditDrawer(athlete.id) },
        { label: '同意書和個資', icon: KeyRound, onClick: () => setConsentModalAthlete(athlete) },
      ]} />
    </div>
  );
}
