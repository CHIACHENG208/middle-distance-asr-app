import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Edit3,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  Redo2,
  RefreshCw,
  Search,
  Undo2,
} from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';

export default function AthleteActions({ onOpenQuickJump }) {
  const {
    currentAthlete,
    fullPhysiology,
    canUndo,
    canRedo,
    lastUndoLabel,
    lastRedoLabel,
    undo,
    redo,
    syncingAthleteId,
    syncAthleteGarmin,
    openSyncAuditDrawer,
    setAthleteModalState,
    setConsentModalAthlete,
    setLayoutStudioOpen,
  } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const isCurrentSyncing = syncingAthleteId === currentAthlete?.id;

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  const runAndClose = (fn) => {
    setMenuOpen(false);
    fn();
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onOpenQuickJump}
        className="inline-flex h-7 items-center gap-1.5 rounded bg-white/10 px-2.5 text-[0.6875rem] font-medium text-white/85 hover:bg-white/20"
        title="快速找選手或跳轉頁面 (⌘K / Ctrl+K)"
      >
        <Search className="h-3 w-3 text-split" />
        <span className="hidden sm:inline">找選手</span>
        <kbd className="hidden rounded bg-white/15 px-1 font-mono text-[0.625rem] text-white/75 md:inline">
          ⌘K
        </kbd>
      </button>

      <span
        className={`inline-flex h-7 items-center whitespace-nowrap rounded px-2.5 font-mono text-[0.6875rem] font-bold ${
          fullPhysiology.readinessEval.isAlert
            ? 'border border-white/30 bg-track text-white'
            : fullPhysiology.readinessEval.verdictStatus === 'normal'
              ? 'border border-white/20 bg-white/15 text-white'
              : 'border border-white/20 bg-turf text-white'
        }`}
      >
        {/* E1：顯示每日行動建議；分數降為輔助資訊（未經驗證的加權） */}
        {fullPhysiology.dailyAction
          ? `今日：${fullPhysiology.dailyAction.label}`
          : `狀態 ${fullPhysiology.readinessEval.readinessScore}/100`}
      </span>

      <div className="hidden items-center rounded border border-white/15 bg-white/10 p-0.5 sm:inline-flex">
        <button
          type="button"
          disabled={!canUndo}
          onClick={undo}
          title={canUndo ? `復原：${lastUndoLabel}` : '尚無可復原步驟'}
          className="inline-flex h-6 items-center px-1.5 text-white/90 hover:bg-white/15 disabled:opacity-35"
        >
          <Undo2 className="h-3 w-3" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={redo}
          title={canRedo ? `重做：${lastRedoLabel}` : '尚無可重做步驟'}
          className="inline-flex h-6 items-center px-1.5 text-white/90 hover:bg-white/15 disabled:opacity-35"
        >
          <Redo2 className="h-3 w-3" />
        </button>
      </div>

      <div ref={menuRef} className="relative">
        <button
          type="button"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
          className="inline-flex h-7 items-center gap-1 rounded border border-white/25 bg-white/10 px-2.5 text-[0.6875rem] font-bold text-white hover:bg-white/20"
        >
          <span>選手工具</span>
          <ChevronDown className="h-3 w-3" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-9 z-50 w-48 overflow-hidden rounded-lg border border-line bg-surface py-1 text-xs text-ink shadow-xl">
            <button
              type="button"
              onClick={() => runAndClose(() => setAthleteModalState({ open: true, athlete: currentAthlete }))}
              className="flex w-full items-center gap-2 px-3 py-2 text-left font-medium hover:bg-paper"
            >
              <Edit3 className="h-3.5 w-3.5 text-muted" />
              編輯選手資料
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => setConsentModalAthlete(currentAthlete))}
              className="flex w-full items-center gap-2 px-3 py-2 text-left font-medium hover:bg-paper"
            >
              <KeyRound className="h-3.5 w-3.5 text-muted" />
              同意書與個資管理
            </button>
            <button
              type="button"
              disabled={isCurrentSyncing}
              onClick={() => runAndClose(() => syncAthleteGarmin(currentAthlete.id))}
              className="flex w-full items-center gap-2 px-3 py-2 text-left font-medium hover:bg-paper disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-track ${isCurrentSyncing ? 'animate-spin' : ''}`} />
              {isCurrentSyncing ? '同步手錶中…' : '同步 Garmin 手錶'}
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => openSyncAuditDrawer(currentAthlete.id))}
              className="flex w-full items-center gap-2 px-3 py-2 text-left font-medium hover:bg-paper"
            >
              <FileCheck2 className="h-3.5 w-3.5 text-muted" />
              手錶匯入檢核表
            </button>
            <div className="my-1 border-t border-line" />
            <button
              type="button"
              onClick={() => runAndClose(() => setLayoutStudioOpen(true))}
              className="flex w-full items-center gap-2 px-3 py-2 text-left font-medium hover:bg-paper"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-muted" />
              版面與字體調整
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
