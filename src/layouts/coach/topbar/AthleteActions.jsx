import { Edit3, FileCheck2, KeyRound, LayoutDashboard, Redo2, RefreshCw, Undo2 } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import { readLayoutSettings } from '../layoutSettings';

// 頂部狀態條右半：準備度、負荷數值、復原重做，以及選手工具鈕
export default function AthleteActions() {
  const {
    currentAthlete,
    fullPhysiology,
    appConfig,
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
  const { headerDensity } = readLayoutSettings(appConfig);
  const isCurrentSyncing = syncingAthleteId === currentAthlete?.id;
  return (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar lg:flex-wrap lg:overflow-visible">
                <span
                  className={`shrink-0 min-h-[34px] lg:min-h-0 lg:h-7 inline-flex items-center px-2.5 py-0.5 rounded-xs font-mono font-extrabold whitespace-nowrap ${
                    fullPhysiology.readinessEval.isAlert
                      ? 'bg-track text-white border border-white/30'
                      : fullPhysiology.readinessEval.verdictStatus === 'normal'
                        ? 'bg-white/15 text-white border border-white/25'
                        : 'bg-turf text-white border border-white/25'
                  }`}
                >
                  準備度 {fullPhysiology.readinessEval.readinessScore}/100
                </span>

                {headerDensity === 'full' && (
                  <span className="hidden md:inline text-white/75 text-[11px] font-mono shrink-0">
                    CTL <strong className="text-white">{fullPhysiology.pmc.ctl}</strong> | ATL{' '}
                    <strong className="text-white">{fullPhysiology.pmc.atl}</strong> | ACWR{' '}
                    <strong className="text-white">{fullPhysiology.pmc.acwr.toFixed(2)}</strong> | HRV{' '}
                    <strong className="text-white">
                      {fullPhysiology.hrv.hasMeasuredHrv !== false
                        ? `${fullPhysiology.hrv.todayRmssd}ms`
                        : '--'}
                    </strong>
                  </span>
                )}

                {/* 全站復原／重做按鈕 (Ctrl/Cmd+Z) */}
                <div className="hidden sm:inline-flex items-center rounded-xs bg-white/10 border border-white/15 p-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={undo}
                    title={canUndo ? `復原 (Ctrl/Cmd+Z)：${lastUndoLabel}` : '尚無可復原步驟'}
                    className="inline-flex items-center gap-1 px-2 h-6 rounded-xs text-[11px] font-bold text-white/90 hover:bg-white/15 disabled:opacity-35 disabled:hover:bg-transparent"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span className="hidden xl:inline">復原</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canRedo}
                    onClick={redo}
                    title={canRedo ? `重做 (Ctrl/Cmd+Shift+Z)：${lastRedoLabel}` : '尚無可重做步驟'}
                    className="inline-flex items-center px-1.5 h-6 rounded-xs text-[11px] font-bold text-white/90 hover:bg-white/15 disabled:opacity-35 disabled:hover:bg-transparent"
                  >
                    <Redo2 className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isCurrentSyncing}
                  onClick={() => syncAthleteGarmin(currentAthlete.id)}
                  className="shrink-0 min-h-[34px] lg:min-h-0 lg:h-7 inline-flex items-center justify-center gap-1 px-2.5 rounded-xs bg-track hover:bg-track-dark text-white text-[11px] font-bold disabled:opacity-60 whitespace-nowrap"
                  title="透過 Intervals.icu 同步 Garmin 手錶活動與 HRV"
                >
                  <RefreshCw className={`w-3.5 h-3.5 lg:w-3 lg:h-3 ${isCurrentSyncing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">
                    {isCurrentSyncing ? '同步中...' : '同步手錶'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSyncAuditDrawer(currentAthlete.id)}
                  className="shrink-0 min-h-[34px] lg:min-h-0 lg:h-7 inline-flex items-center justify-center gap-1 px-2.5 lg:px-2 rounded-xs bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium whitespace-nowrap"
                  title="開啟手錶匯入明細與正確性檢核報告"
                >
                  <FileCheck2 className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-split" />
                  <span className="hidden xl:inline">檢核報告</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAthleteModalState({ open: true, athlete: currentAthlete })}
                  className="shrink-0 min-h-[34px] lg:min-h-0 lg:h-7 inline-flex items-center justify-center gap-1 px-2.5 lg:px-2 rounded-xs bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium whitespace-nowrap"
                  title="編輯選手個人資料、組別、PB 與 Intervals.icu 綁定"
                >
                  <Edit3 className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
                  <span className="hidden xl:inline">選手資料</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConsentModalAthlete(currentAthlete)}
                  className="shrink-0 min-h-[34px] lg:min-h-0 lg:h-7 inline-flex items-center justify-center gap-1 px-2.5 lg:px-2 rounded-xs bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium whitespace-nowrap"
                  title="法定代理人同意書、PIN 重設與離隊個資處置"
                >
                  <KeyRound className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-split" />
                  <span className="hidden xl:inline">同意書／個資</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLayoutStudioOpen(true)}
                  className="shrink-0 min-h-[34px] lg:min-h-0 lg:h-7 inline-flex items-center justify-center gap-1 px-2.5 rounded-xs border border-white/25 hover:bg-white/15 text-white text-[11px] font-bold whitespace-nowrap"
                  title="自訂工作區版面、字體方案、表格欄位與準備度門檻"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-split" />
                  <span className="hidden sm:inline">工作區／字體</span>
                </button>
              </div>
  );
}
