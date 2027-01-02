import { useLocation, useSearchParams } from 'react-router-dom';
import { Menu, Redo2, Search, Undo2 } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import { useCopy } from '../../../features/site-copy/useCopy';
import GuideButton from '../../../features/guide/PageGuide';
import { activeTab } from '../../../features/guide/guideDom';
import { coachGuide } from '../../../features/guide/guideFor';
import { buildCoachNav } from '../coachNav';
import SectionTabs from '../sections/SectionTabs';
import { useCoachSections } from '../sections/useCoachSections';

const square = 'flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink hover:border-ink lg:h-10';

// 頂端只有一列：現在在哪個分頁、搜尋、復原。選手自己的數字放在他的個人頁，這裡不重複。
// 寬螢幕（oneRow）把子分頁也放進來，slotRef 是留給頁面放按鈕的位置
export default function CoachTopBar({ onOpenMenu, onOpenQuickJump, oneRow = false, slotRef }) {
  const { appConfig, canUndo, canRedo, lastUndoLabel, lastRedoLabel, undo, redo } = useApp();
  const t = useCopy();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const sections = buildCoachNav({ t, labels: appConfig?.custom_labels || {}, isSuperAdmin: true });
  const { active } = useCoachSections();
  const withTabs = oneRow && active?.items.length > 1;
  const title = sections.find((x) => x.items.some((i) => pathname.startsWith(i.to)))?.title || '明德田徑';
  return (
    <header className={`top-chrome no-print safe-top flex shrink-0 items-center justify-between gap-2 border-b border-line bg-paper px-3.5 pb-2 text-ink sm:px-4 lg:px-5 ${oneRow ? 'pt-2' : ''}`}>
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={() => onOpenMenu?.()} aria-label="開啟功能選單" className={`lg:hidden ${square}`}><Menu className="h-4 w-4" /></button>
        {withTabs ? <SectionTabs inline /> : <span className="truncate text-base font-bold">{title}</span>}
        <GuideButton watch={pathname} resolve={() => coachGuide({ pathname, tab: activeTab(), who: params.get('who') || '' })} />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {oneRow && <div ref={slotRef} className="flex items-center gap-1.5" />}
        {[['復原', canUndo, lastUndoLabel, undo, Undo2], ['重做', canRedo, lastRedoLabel, redo, Redo2]].map(([label, can, what, run, Icon]) => (can ? (
          <button key={label} type="button" onClick={() => run()} aria-label={label} title={`${label}：${what || ''}`} className={square}><Icon className="h-4 w-4" /></button>
        ) : null))}
        <button type="button" data-guide="quick" onClick={onOpenQuickJump} aria-label="搜尋選手、課表和要做的事" title="搜尋（⌘K）" className={square}><Search className="h-4 w-4 text-muted" /><span className="hidden sm:inline">搜尋</span></button>
      </div>
    </header>
  );
}
