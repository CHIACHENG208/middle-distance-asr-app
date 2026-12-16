import { formatLoadRatio } from '../engine/core/loadUnification';
import React, { useMemo, useState } from 'react';
import { Activity, Calculator, Footprints, ShieldAlert } from 'lucide-react';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';
import ReadinessHeaderCard from './monitor/ReadinessHeaderCard';
import PmcLoadPanel from './monitor/PmcLoadPanel';
import RecoveryDynamicsPanel from './monitor/RecoveryDynamicsPanel';
import GearInjuryPanel from './monitor/GearInjuryPanel';
import ScienceToolboxPanel from './monitor/ScienceToolboxPanel';
import { TrackMasthead } from './ui/TrackPrimitives';

const SUB_TABS = [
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
        eyebrow="生理與負荷監控"
        title={`${athlete?.name || '選手'} 生理與負荷監控`}
        mark={athlete?.groupId === 'jumps' ? 'jump' : 'track'}
        metaRight={`READY ${analytics.readinessEval.scoreText}/100 · ACWR ${formatLoadRatio(analytics.pmc)}`}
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
          visibleTabs.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
        } border border-line bg-surface divide-x divide-y sm:divide-y-0 divide-line rounded-xs overflow-hidden`}
      >
        {visibleTabs.map((t) => {
          const Icon = t.icon;
          const active = effectiveSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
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
