import { useMemo, useState } from 'react';
import { RefreshCw, Trophy, Watch } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { computeWeeklyCompliance } from '../../engine/analyticsEngine';
import { evaluateQualifyingGap } from '../../engine/seasonEngine';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { todayTaipei } from '../../utils/taipeiDate';
import {
  clearAthleteGarminKeySecure,
  saveAthleteGarminKeySecure,
  toggleAthleteWearableSyncSecure,
} from '../../services/garminSecretService';
import AthleteTodayChartsRow from '../../components/athlete/AthleteTodayChartsRow';
import AthleteCompetitionCard from '../../components/athlete/AthleteCompetitionCard';
import AthleteProfileDataCard from '../../components/athlete/AthleteProfileDataCard';
import PushNotificationCard from '../../components/athlete/PushNotificationCard';
import { useCopy } from '../../features/site-copy/useCopy';

const VIEW_TABS = [
  { id: 'all', label: '全部一覽' },
  { id: 'races', label: '賽事與成績' },
  { id: 'training', label: '訓練與負荷' },
  { id: 'profile', label: '個人資料' },
];

export default function AthleteRecordsPage() {
  const t = useCopy();
  const {
    currentAthlete,
    currentGroup,
    currentMetrics,
    fullPhysiology,
    competitionResults,
    activeConsentMap,
    consentSchemaReady,
    getAthleteWeeklySheet,
    workouts,
    appConfig,
    syncAthleteGarmin,
    syncingAthleteId,
    handleInlineUpdateAthlete,
    showToast,
  } = useApp();

  const [viewTab, setViewTab] = useState('all');
  const [showBindForm, setShowBindForm] = useState(false);
  const [icuId, setIcuId] = useState(currentAthlete?.intervalsAthleteId || '');
  const [icuKey, setIcuKey] = useState('');

  const ui = appConfig.athlete_ui;
  const weekStart = useMemo(() => getWeekStartMonday(todayTaipei()), []);
  const assignedSheet = useMemo(
    () => getAthleteWeeklySheet(currentAthlete?.id, weekStart),
    [getAthleteWeeklySheet, currentAthlete?.id, weekStart]
  );
  const compliance = useMemo(
    () => computeWeeklyCompliance(assignedSheet, currentAthlete?.trainingLog || [], currentAthlete, workouts, weekStart),
    [assignedSheet, currentAthlete, workouts, weekStart]
  );
  const mergedAthleteResults = useMemo(() => {
    const aid = currentAthlete?.id;
    const byId = new Map();
    const fromTable = (competitionResults || []).filter(
      (r) => r && (r.athlete_id === aid || r.athleteId === aid)
    );
    for (const r of [...fromTable, ...(currentAthlete?.specialtyMetrics?.competitionResults || [])]) {
      if (!r || r.deleted_at || r.deletedAt) continue;
      const key = r.id || `${r.meet_date || r.meetDate}-${r.event}-${r.mark_raw || r.markRaw}`;
      if (!byId.has(key)) byId.set(key, r);
    }
    return [...byId.values()];
  }, [competitionResults, currentAthlete?.id, currentAthlete?.specialtyMetrics?.competitionResults]);

  const qualGap = useMemo(
    () =>
      evaluateQualifyingGap({
        athlete: currentAthlete,
        event: currentAthlete?.mainEvent,
        results: mergedAthleteResults,
        standards: appConfig?.qualifying_standards,
      }),
    [currentAthlete, mergedAthleteResults, appConfig?.qualifying_standards]
  );

  const recentLogs = useMemo(
    () => [...(fullPhysiology?.pmc?.history || [])].reverse().slice(0, 15),
    [fullPhysiology?.pmc?.history]
  );
  const isBound = Boolean(currentAthlete?.hasGarminKey || currentAthlete?.intervalsApiKey);
  const isSyncing = syncingAthleteId === currentAthlete?.id;
  const wearableAllowed = !consentSchemaReady || Boolean(activeConsentMap?.[currentAthlete?.id]?.allow_wearable_sync);

  const handleSaveBind = async (e) => {
    e.preventDefault();
    if (!icuKey.trim()) return;
    if (!wearableAllowed) return showToast('家長同意書尚未勾選穿戴裝置同步授權', 'error');
    try {
      const res = await saveAthleteGarminKeySecure(currentAthlete.id, icuKey.trim(), icuId.trim() || '0');
      const finalIcuId = res?.intervalsAthleteId || icuId.trim() || '0';
      await handleInlineUpdateAthlete({
        ...currentAthlete,
        intervalsAthleteId: finalIcuId,
        hasGarminKey: Boolean(res?.hasKey),
        wearableSyncEnabled: true,
        intervalsApiKey: '',
      });
      setIcuId(finalIcuId === '0' ? '' : finalIcuId);
      setIcuKey('');
      setShowBindForm(false);
      showToast('已驗證並安全更新 Garmin 同步金鑰');
    } catch (err) {
      showToast(err?.message || '綁定失敗', 'error');
    }
  };

  const showRaces = viewTab === 'all' || viewTab === 'races';
  const showTraining = viewTab === 'all' || viewTab === 'training';
  const showProfile = viewTab === 'all' || viewTab === 'profile';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 border border-line bg-surface divide-x divide-line rounded-xs overflow-hidden text-xs">
        {VIEW_TABS.map((tab) => {
          const active = viewTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewTab(tab.id)}
              className={`h-9 px-1 font-bold transition truncate ${
                active
                  ? 'bg-ink text-white border-b-2 border-b-track'
                  : 'bg-surface text-ink hover:bg-subtle'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {showTraining && compliance.hasPlan && (
        <section className="field-sheet space-y-2 p-4 text-xs num-precision">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink">{t('athlete.records.weekProgress')}</span>
            <span className="font-mono font-bold text-track">{compliance.compliancePct ?? 0}% · {compliance.label}</span>
          </div>
          <div className="h-2 overflow-hidden rounded bg-subtle">
            <div className="h-full bg-track" style={{ width: `${Math.min(100, compliance.compliancePct || 0)}%` }} />
          </div>
          <div className="flex justify-between font-mono text-[0.6875rem] text-muted">
            <span>跑量 {compliance.actualKm}/{compliance.plannedKm} km</span>
            <span>負荷 {compliance.actualAu}/{compliance.plannedAu} AU</span>
          </div>
        </section>
      )}

      {showRaces && qualGap?.hasStandard && qualGap.bestMarkValue && (
        <section className="field-sheet space-y-2 p-4 text-xs num-precision">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-bold text-ink">
              <Trophy className="h-3.5 w-3.5 text-track" />
              {qualGap.event} 個人最佳 {qualGap.bestFormatted}
            </span>
            <span className={`font-mono font-bold ${qualGap.qualified ? 'text-turf' : 'text-track'}`}>
              {qualGap.gapText}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded bg-subtle">
            <div className={`h-full ${qualGap.qualified ? 'bg-turf' : 'bg-track'}`} style={{ width: `${qualGap.progressPct}%` }} />
          </div>
        </section>
      )}

      {showRaces && (
        <AthleteCompetitionCard
          athlete={currentAthlete}
          competitions={appConfig?.competitions || []}
          results={mergedAthleteResults}
          standards={appConfig?.qualifying_standards}
        />
      )}

      {showProfile && (
        <AthleteProfileDataCard
          athlete={currentAthlete}
          group={currentGroup}
          metrics={currentMetrics}
          results={mergedAthleteResults}
        />
      )}

      {showTraining && (
        <>
          <AthleteTodayChartsRow fullPhysiology={fullPhysiology} ui={ui} thresholds={appConfig.thresholds} />

          <section className="field-sheet overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5 text-xs">
              <span className="font-bold text-ink">{t('athlete.records.recentTitle')}</span>
              <span className="font-mono text-muted">{t('athlete.records.recentCount', { count: recentLogs.length })}</span>
            </div>
            {recentLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">{t('athlete.records.empty')}</div>
            ) : (
              <ul className="divide-y divide-line text-xs num-precision">
                {recentLogs.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate font-bold text-ink">{row.note || '訓練紀錄'}</div>
                      <div className="font-mono text-[0.6875rem] text-muted">
                        {row.date} · {row.durationMin} 分{row.distanceKm ? ` · ${row.distanceKm} km` : ''}
                        {row.avgHr > 0 ? ` · ${row.avgHr} bpm` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-track">
                      {row.srpeLoad ? `${row.srpeLoad} AU` : row.trimp ? `TRIMP ${row.trimp}` : '--'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {showProfile && <PushNotificationCard showToast={showToast} />}

      {showProfile && ui.allow_self_sync !== false && (
        <section className="field-sheet space-y-2.5 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-bold text-ink">
              <Watch className="h-4 w-4 text-track" />
              {t('athlete.records.garminTitle')}
            </span>
            {isBound ? (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const enabled = await toggleAthleteWearableSyncSecure(currentAthlete.id, !currentAthlete.wearableSyncEnabled);
                    await handleInlineUpdateAthlete({ ...currentAthlete, wearableSyncEnabled: enabled });
                  }}
                  className="h-8 rounded border border-line bg-paper px-2.5 font-bold text-ink"
                >
                  {currentAthlete.wearableSyncEnabled ? '同步開啟中' : '同步已暫停'}
                </button>
                <button
                  type="button"
                  disabled={isSyncing || !currentAthlete.wearableSyncEnabled}
                  onClick={() => syncAthleteGarmin(currentAthlete.id)}
                  className="inline-flex h-8 items-center gap-1 rounded bg-track px-3 font-bold text-white disabled:opacity-45"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  同步
                </button>
                <button
                  type="button"
                  onClick={() => setShowBindForm((v) => !v)}
                  className="h-8 rounded border border-line bg-surface px-2.5 font-bold text-ink hover:border-track"
                >
                  {showBindForm ? '收合更新' : '更新金鑰'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('確定要移除雲端手錶金鑰嗎？')) return;
                    await clearAthleteGarminKeySecure(currentAthlete.id);
                    await handleInlineUpdateAthlete({ ...currentAthlete, hasGarminKey: false, wearableSyncEnabled: false, intervalsApiKey: '' });
                  }}
                  className="h-8 rounded border border-line px-2 text-muted hover:text-track"
                >
                  移除
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setShowBindForm((v) => !v)} className="font-bold text-track hover:underline">
                {showBindForm ? '收合' : '綁定 Intervals.icu'}
              </button>
            )}
          </div>
          {showBindForm && (
            <form onSubmit={handleSaveBind} className="grid grid-cols-1 gap-2 border-t border-line pt-2.5 sm:grid-cols-3">
              <input value={icuId} onChange={(e) => setIcuId(e.target.value)} placeholder="Athlete ID（可留空自動偵測）" className="h-9 rounded border border-line bg-paper px-2.5 font-mono" />
              <input type="text" required value={icuKey} onChange={(e) => setIcuKey(e.target.value)} placeholder="Intervals.icu Developer API Key" className="h-9 rounded border border-line bg-paper px-2.5 font-mono" />
              <button type="submit" className="h-9 rounded bg-track font-bold text-white">{isBound ? '驗證並更新金鑰' : '驗證並儲存綁定'}</button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
