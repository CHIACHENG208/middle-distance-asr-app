import React, { startTransition, useMemo, useState } from 'react';
import { useArrival } from '../hooks/useArrival';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';
import { useOptionalApp } from '../contexts/AppContext';
import TextTabs from './common/TextTabs';
import ReadinessHeaderCard from './monitor/ReadinessHeaderCard';
import PmcLoadPanel from './monitor/PmcLoadPanel';
import RecoveryDynamicsPanel from './monitor/RecoveryDynamicsPanel';
import GearInjuryPanel from './monitor/GearInjuryPanel';
import ScienceToolboxPanel from './monitor/ScienceToolboxPanel';
import WeekPlanList from './monitor/WeekPlanList';

const SUB_TABS = [
  { id: 'plan', label: '課表' },
  { id: 'dynamics', label: '身體' },
  { id: 'pmc', label: '負荷' },
  { id: 'gear', label: '傷痛和鞋子' },
  { id: 'toolbox', label: '計算工具' },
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
  const app = useOptionalApp();
  const [subTab, setSubTab] = useState('plan');
  const [loadMode, setLoadMode] = useState('srpe'); // A4：預設 sRPE 主軌；'auto' 才混入心率

  useArrival('monitor', (job) => job.tab && setSubTab(job.tab));

  const visibleTabs = useMemo(
    () => (uiMode === 'advanced' ? SUB_TABS : SUB_TABS.filter((t) => t.id !== 'toolbox')),
    [uiMode]
  );
  const effectiveSubTab =
    uiMode !== 'advanced' && subTab === 'toolbox' ? 'plan' : subTab;

  // 全隊名單已經算過同一位、同一種算法時直接拿來用，不重算
  const shared = app?.teamSnapshots?.find((x) => x.athlete === athlete)?.phys;
  const analytics = useMemo(
    () => (loadMode === 'srpe' && shared ? shared : computeFullAthleteAnalytics(athlete, { thresholds, loadMode })),
    [athlete, thresholds, loadMode, shared]
  );
  const urgent = Boolean(analytics.orchestratedReadiness?.isHardOverride || analytics.readinessEval?.isHardOverride);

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
      <TextTabs label="看這位選手的什麼" items={visibleTabs} value={effectiveSubTab} onChange={(id) => startTransition(() => setSubTab(id))} />

      {/* 狀態卡只在「身體」出現；需要停練的提醒不管在哪一頁都要看到 */}
      {(effectiveSubTab === 'dynamics' || urgent) && (
        <ReadinessHeaderCard
          analytics={analytics}
          readOnlyCoachFields={readOnlyCoachFields}
          onApplyFatigued={onApplyFatigued}
          onSyncGarmin={onSyncGarmin}
          isSyncing={isSyncing}
        />
      )}

      {effectiveSubTab === 'plan' && <WeekPlanList athlete={athlete} />}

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
