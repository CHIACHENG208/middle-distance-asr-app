import React, { startTransition, useMemo, useState } from 'react';
import { Activity, Calculator, CalendarDays, Footprints, ShieldAlert } from 'lucide-react';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';
import { useOptionalApp } from '../contexts/AppContext';
import { DAYS_OF_WEEK } from '../data/defaultWeeklyPlan';
import { getWeekStartMonday } from '../utils/weeklySheetsEngine';
import { getTaipeiDayKey, todayTaipei } from '../utils/taipeiDate';
import AthletePlanBlock from './athlete/AthletePlanBlock';
import ReadinessHeaderCard from './monitor/ReadinessHeaderCard';
import PmcLoadPanel from './monitor/PmcLoadPanel';
import RecoveryDynamicsPanel from './monitor/RecoveryDynamicsPanel';
import GearInjuryPanel from './monitor/GearInjuryPanel';
import ScienceToolboxPanel from './monitor/ScienceToolboxPanel';
import { TrackMasthead } from './ui/TrackPrimitives';

const SUB_TABS = [
  { id: 'plan', label: '本週課表', icon: CalendarDays },
  { id: 'pmc', label: '負荷與活動明細 (PMC)', icon: Activity },
  { id: 'dynamics', label: '恢復・有氧與跑姿動態', icon: Footprints },
  { id: 'gear', label: '傷病監控與裝備庫', icon: ShieldAlert },
  { id: 'toolbox', label: '科學工具箱 (GAP/露點/VDOT)', icon: Calculator },
];

export default function MetricsDashboard({
  athlete,
  masMetrics,
  thresholds,
  uiMode = 'simple',
  chartPresets = {},
  onUpdateChartPresets,
  readOnlyCoachFields = false,
  onUpdateAthlete,
  onAddTrainingLog,
  onDeleteTrainingLog,
  onImportCsvLogs,
  onApplyFatigued,
  onSyncGarmin,
  isSyncing = false,
  showToast,
}) {
  const [subTab, setSubTab] = useState('pmc');
  const [loadMode, setLoadMode] = useState('srpe'); // A4：預設 sRPE 主軌；'auto' 才混入心率
  const appCtx = useOptionalApp();
  const today = useMemo(() => todayTaipei(), []);
  const todayKey = useMemo(() => getTaipeiDayKey(), []);
  const weekStart = useMemo(() => getWeekStartMonday(today), [today]);
  const workoutMap = useMemo(
    () => new Map((appCtx?.workouts || []).map((w) => [w.id, w])),
    [appCtx?.workouts]
  );
  const weeklySheet = useMemo(
    () => (athlete?.id && appCtx?.getAthleteWeeklySheet ? appCtx.getAthleteWeeklySheet(athlete.id, weekStart) : null),
    [athlete?.id, appCtx, weekStart]
  );

  const visibleTabs = useMemo(
    () => (uiMode === 'advanced' ? SUB_TABS : SUB_TABS.filter((t) => t.id !== 'toolbox')),
    [uiMode]
  );
  const effectiveSubTab =
    uiMode !== 'advanced' && subTab === 'toolbox' ? 'pmc' : subTab;

  const analytics = useMemo(
    () => computeFullAthleteAnalytics(athlete, { thresholds, loadMode }),
    [athlete, thresholds, loadMode]
  );

  const updateField = (patch) => {
    onUpdateAthlete({ ...analytics.athlete, ...patch });
  };

  const handleInspectActivityDynamics = (row) => {
    const distM = (Number(row.distanceKm) || 0) * 1000;
    const durSec = (Number(row.durationMin) || 0) * 60;
    const estPaceSec =
      distM > 0 && durSec > 0
        ? Math.round(durSec / (distM / 1000))
        : analytics.athlete.biomechanics.paceSecPerKm;

    updateField({
      biomechanics: {
        ...analytics.athlete.biomechanics,
        paceSecPerKm: estPaceSec,
        cadenceSpm: row.cadenceSpm || analytics.athlete.biomechanics.cadenceSpm,
        gctMs: row.gctMs || analytics.athlete.biomechanics.gctMs,
        voCm: row.voCm || analytics.athlete.biomechanics.voCm,
        powerW: row.powerW || analytics.athlete.biomechanics.powerW,
      },
    });
    setSubTab('dynamics');
    showToast?.(`已載入「${row.note}」跑姿數據至動態剖析`);
  };

  return (
    <div className="space-y-4">
      <TrackMasthead
        eyebrow="身體狀況與負荷"
        title={`${athlete?.name || '選手'} 身體狀況與負荷`}
        mark={athlete?.groupId === 'jumps' ? 'jump' : 'track'}
        metaRight={`狀態分 ${analytics.readinessEval.scoreText}/100`}
      />

      <ReadinessHeaderCard
        analytics={analytics}
        readOnlyCoachFields={readOnlyCoachFields}
        onApplyFatigued={onApplyFatigued}
        onSyncGarmin={onSyncGarmin}
        isSyncing={isSyncing}
      />

      <div
        className={`grid grid-cols-2 ${
          visibleTabs.length === 5 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
        } border border-line bg-surface divide-x divide-y sm:divide-y-0 divide-line rounded-xs overflow-hidden`}
      >
        {visibleTabs.map((t) => {
          const Icon = t.icon;
          const active = effectiveSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => startTransition(() => setSubTab(t.id))}
              className={`h-11 px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                active
                  ? 'bg-ink text-white border-b-2 border-b-track'
                  : 'bg-surface text-ink hover:bg-subtle'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {effectiveSubTab === 'plan' && (
        <section className="field-sheet p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-editorial-title text-base font-bold text-ink">
                {weeklySheet?.title || '本週課表'}
              </h3>
              <p className="text-xs text-muted">週起始：{weekStart}</p>
            </div>
          </div>
          {!weeklySheet?.payload?.days?.length ? (
            <p className="rounded-xs border border-dashed border-line bg-paper p-5 text-center text-xs text-muted">
              本週還沒有發布個人課表
            </p>
          ) : (
            <div className="space-y-3">
              {DAYS_OF_WEEK.map((d) => {
                const dayObj = weeklySheet.payload.days.find((x) => x.dayKey === d.key);
                const isToday = d.key === todayKey;
                return (
                  <div
                    key={d.key}
                    className={`rounded-xs border p-3 space-y-2.5 ${
                      isToday ? 'border-track bg-track-tint/30' : 'border-line bg-paper'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-black ${isToday ? 'text-track' : 'text-ink'}`}>
                        {d.label}{isToday ? '（今天）' : ''}
                      </span>
                      <span className="text-[0.6875rem] text-muted">
                        {dayObj?.sessions?.length ? `${dayObj.sessions.length} 節` : '休息'}
                      </span>
                    </div>
                    {dayObj?.sessions?.length ? (
                      dayObj.sessions.map((slot) => (
                        <div key={slot.id} className="space-y-2 border-t border-line/60 pt-2">
                          <div className="text-[0.6875rem] font-bold text-muted">{slot.periodLabel}</div>
                          {(slot.blocks || []).map((blk) => (
                            <AthletePlanBlock
                              key={blk.id}
                              blk={blk}
                              workoutMap={workoutMap}
                              athlete={athlete}
                            />
                          ))}
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-muted">{dayObj?.restNote || '休息日'}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {effectiveSubTab === 'pmc' && (
        <PmcLoadPanel
          key={analytics.athlete.id}
          analytics={analytics}
          loadMode={loadMode}
          onChangeLoadMode={setLoadMode}
          chartPresets={chartPresets}
          onUpdateChartPresets={onUpdateChartPresets}
          onUpdateField={updateField}
          onAddTrainingLog={onAddTrainingLog}
          onDeleteTrainingLog={onDeleteTrainingLog}
          onImportCsvLogs={onImportCsvLogs}
          onInspectDynamics={handleInspectActivityDynamics}
          showToast={showToast}
        />
      )}

      {effectiveSubTab === 'dynamics' && (
        <RecoveryDynamicsPanel
          key={analytics.athlete.id}
          analytics={analytics}
          onUpdateField={updateField}
        />
      )}

      {effectiveSubTab === 'gear' && (
        <GearInjuryPanel
          key={analytics.athlete.id}
          analytics={analytics}
          onUpdateField={updateField}
        />
      )}

      {effectiveSubTab === 'toolbox' && (
        <ScienceToolboxPanel
          key={analytics.athlete.id}
          analytics={analytics}
          masMetrics={masMetrics}
          onUpdateField={updateField}
          showToast={showToast}
        />
      )}
    </div>
  );
}
