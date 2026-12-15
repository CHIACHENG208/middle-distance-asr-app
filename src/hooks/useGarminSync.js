import { useCallback, useState } from 'react';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import {
  fetchSyncAuditLogs,
  insertSyncAuditLog,
  isSupabaseConfigured,
  isUuid,
  updateTrainingLogByRef,
  upsertTrainingLogsBatch,
} from '../services/supabaseClient';
import {
  restoreTrainingLogCloud,
  softDeleteTrainingLogCloud,
} from '../services/trashService';
import {
  mergeSyncedGarminData,
  rawSyncRecordToAppLog,
  requestGarminSync,
} from '../lib/garminSyncService';
import { reportCloudWriteFailure } from '../services/cloudWriteMonitor';

export function useGarminSync({
  athletes,
  setAthletes,
  effectiveAthleteId,
  currentAthlete,
  appConfig,
  cloudStatus,
  handleInlineUpdateAthlete,
  pushUndo,
  addToTrash,
  removeFromTrash,
  showToast,
}) {
  const [syncingAthleteId, setSyncingAthleteId] = useState(null);
  const [syncAuditDrawerOpen, setSyncAuditDrawerOpen] = useState(false);
  const [activeSyncAuditReport, setActiveSyncAuditReport] = useState(null);
  const [syncAuditHistory, setSyncAuditHistory] = useState([]);

  const openSyncAuditDrawer = useCallback(
    async (athleteId = null) => {
      const targetId = athleteId || effectiveAthleteId;
      const target = athletes.find((a) => a.id === targetId) || currentAthlete;
      if (isSupabaseConfigured && cloudStatus === 'connected' && target && isUuid(target.id)) {
        try {
          const history = await fetchSyncAuditLogs(target.id, 10);
          setSyncAuditHistory(history);
          if (
            history.length > 0 &&
            (!activeSyncAuditReport || activeSyncAuditReport.athleteId !== target.id)
          ) {
            const first = history[0];
            setActiveSyncAuditReport({
              id: first.id,
              athleteId: target.id,
              athleteName: target.name,
              dateRange: first.date_range,
              syncedAt: first.synced_at,
              items: Array.isArray(first.items) ? first.items : [],
            });
          }
        } catch {
          // ignore
        }
      }
      if (!activeSyncAuditReport && target) {
        setActiveSyncAuditReport({
          athleteId: target.id,
          athleteName: target.name,
          dateRange: '',
          syncedAt: target.lastGarminSyncAt || null,
          items: [],
        });
      }
      setSyncAuditDrawerOpen(true);
    },
    [effectiveAthleteId, athletes, currentAthlete, cloudStatus, activeSyncAuditReport]
  );

  const syncAthleteGarmin = useCallback(
    async (athleteId, days = null, { openDrawer = null } = {}) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return { ok: false, error: '找不到選手資料' };

      if (!target.intervalsApiKey && !target.hasGarminKey) {
        showToast(
          `${target.name} 尚未填寫 Intervals.icu API Key，請先於選手資料綁定`,
          'error'
        );
        return { ok: false, missingCredentials: true };
      }

      const syncDays =
        Number(days) > 0 ? Number(days) : appConfig.watch_sync_rules?.default_sync_days || 14;
      const allowedActivityTypes = appConfig.watch_sync_rules?.allowed_activity_types;

      setSyncingAthleteId(target.id);
      try {
        const result = await requestGarminSync(target, { days: syncDays, allowedActivityTypes });
        const { addedCount, updatedCount, updatedAthlete } = mergeSyncedGarminData(target, result);
        await handleInlineUpdateAthlete(updatedAthlete);

        if (
          !result.persistedToCloud &&
          isSupabaseConfigured &&
          cloudStatus === 'connected' &&
          isUuid(target.id)
        ) {
          if (Array.isArray(result.activities) && result.activities.length > 0) {
            upsertTrainingLogsBatch(target.id, result.activities).catch(reportCloudWriteFailure('訓練紀錄'));
          }
          insertSyncAuditLog({
            athlete_id: target.id,
            date_range: result.dateRange || '',
            imported_count: result.importedCount ?? addedCount,
            updated_count: result.updatedCount ?? updatedCount,
            skipped_count: result.skippedCount ?? 0,
            warning_count: result.warningCount ?? 0,
            items: Array.isArray(result.auditItems) ? result.auditItems : [],
          }).catch(reportCloudWriteFailure('同步稽核紀錄'));
        }

        const report = {
          id: `sync-${Date.now()}`,
          athleteId: target.id,
          athleteName: target.name,
          dateRange: result.dateRange || `近 ${syncDays} 天`,
          syncedAt: result.syncedAt || new Date().toISOString(),
          items: Array.isArray(result.auditItems) ? result.auditItems : [],
        };
        setActiveSyncAuditReport(report);

        const shouldOpen =
          openDrawer !== null
            ? Boolean(openDrawer)
            : appConfig.watch_sync_rules?.auto_show_audit_drawer !== false;
        if (shouldOpen) setSyncAuditDrawerOpen(true);

        showToast(
          `${target.name} 同步完成：新增 ${addedCount} 筆、更新 ${updatedCount} 筆${
            result.skippedCount ? `、略過 ${result.skippedCount} 筆` : ''
          }`
        );
        return {
          ok: true,
          addedCount,
          updatedCount,
          syncedCount: result.syncedCount,
          auditItems: report.items,
        };
      } catch (err) {
        showToast(err.message || 'Garmin 同步失敗', 'error');
        return { ok: false, error: err.message };
      } finally {
        setSyncingAthleteId(null);
      }
    },
    [athletes, appConfig, cloudStatus, handleInlineUpdateAthlete, showToast]
  );

  const syncTeamGarmin = useCallback(
    async (days = null) => {
      const bound = athletes.filter((a) => Boolean(a.intervalsApiKey || a.hasGarminKey));
      if (bound.length === 0) {
        showToast('目前尚無選手綁定 Intervals.icu 金鑰，請先點擊選手「選手資料」完成綁定', 'error');
        return;
      }
      let totalAdded = 0;
      let successCount = 0;
      for (const ath of bound) {
        const res = await syncAthleteGarmin(ath.id, days, { openDrawer: false });
        if (res.ok) {
          successCount += 1;
          totalAdded += res.addedCount || 0;
        }
      }
      showToast(`全隊同步完成：成功 ${successCount}/${bound.length} 人，新增 ${totalAdded} 筆活動`);
    },
    [athletes, syncAthleteGarmin, showToast]
  );

  const handleRemoveAuditItems = useCallback(
    async (externalIds = []) => {
      if (!activeSyncAuditReport || externalIds.length === 0) return;
      const extSet = new Set(externalIds);
      const target = athletes.find((a) => a.id === activeSyncAuditReport.athleteId);
      const removedLogs = target
        ? (target.trainingLog || []).filter((l) => extSet.has(l.externalId) || extSet.has(l.id))
        : [];
      const trashEntries = [];

      if (target) {
        const nextLogs = (target.trainingLog || []).filter(
          (l) => !extSet.has(l.externalId) && !extSet.has(l.id)
        );
        const updated = normalizeAthleteTelemetry({ ...target, trainingLog: nextLogs });
        setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

        for (const lg of removedLogs) {
          const entry = addToTrash?.({
            type: 'training_log',
            id: lg.externalId || lg.id || `log-${Date.now()}`,
            title: `${target.name} · ${lg.note || lg.title || '訓練紀錄'}`,
            subtitle: `${lg.date || ''} · ${lg.distanceKm ? `${lg.distanceKm}km` : `${lg.durationMin || 0}min`}`,
            payload: { athleteId: target.id, log: lg },
          });
          if (entry) trashEntries.push(entry);
        }

        if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
          Promise.all(
            externalIds.map((extId) => softDeleteTrainingLogCloud(target.id, { externalId: extId }))
          ).catch(reportCloudWriteFailure('刪除訓練紀錄'));
        }
      }
      setActiveSyncAuditReport((prev) =>
        prev
          ? {
              ...prev,
              items: (prev.items || []).map((it) =>
                extSet.has(it.external_id) ? { ...it, status: 'removed' } : it
              ),
            }
          : prev
      );
      if (target && removedLogs.length > 0 && pushUndo) {
        pushUndo({
          label: `已將 ${removedLogs.length} 筆手錶紀錄移至垃圾桶`,
          undoFn: async () => {
            setAthletes((prev) =>
              prev.map((a) =>
                a.id === target.id
                  ? normalizeAthleteTelemetry({
                      ...a,
                      trainingLog: [...(a.trainingLog || []), ...removedLogs].sort((x, y) =>
                        String(x.date).localeCompare(String(y.date))
                      ),
                    })
                  : a
              )
            );
            trashEntries.forEach((e) => removeFromTrash?.(e.trashKey));
            if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
              await Promise.all(
                removedLogs.map((lg) => restoreTrainingLogCloud(target.id, lg).catch(reportCloudWriteFailure('還原訓練紀錄')))
              );
            }
          },
        });
      } else {
        showToast(`已從訓練紀錄移至垃圾桶（${externalIds.length} 筆）`);
      }
    },
    [activeSyncAuditReport, athletes, setAthletes, cloudStatus, addToTrash, removeFromTrash, pushUndo, showToast]
  );

  const handleEditAuditItem = useCallback(
    async (externalId, patch) => {
      if (!activeSyncAuditReport || !externalId) return;
      const target = athletes.find((a) => a.id === activeSyncAuditReport.athleteId);
      if (target) {
        const nextLogs = (target.trainingLog || []).map((l) =>
          l.externalId === externalId || l.id === externalId
            ? {
                ...l,
                note: patch.title ?? l.note,
                distanceKm: patch.distanceKm ?? l.distanceKm,
                durationMin: patch.durationMin ?? l.durationMin,
                avgHr: patch.avgHr ?? l.avgHr,
              }
            : l
        );
        const updated = normalizeAthleteTelemetry({ ...target, trainingLog: nextLogs });
        setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

        if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
          updateTrainingLogByRef(target.id, { externalId }, patch).catch(reportCloudWriteFailure('訓練紀錄'));
        }
      }
      setActiveSyncAuditReport((prev) =>
        prev
          ? {
              ...prev,
              items: (prev.items || []).map((it) =>
                it.external_id === externalId
                  ? {
                      ...it,
                      title: patch.title ?? it.title,
                      summary: {
                        ...it.summary,
                        distance_km: patch.distanceKm ?? it.summary?.distance_km,
                        duration_min: patch.durationMin ?? it.summary?.duration_min,
                        avg_hr: patch.avgHr || null,
                      },
                    }
                  : it
              ),
            }
          : prev
      );
      showToast('已更新該筆手錶紀錄數值');
    },
    [activeSyncAuditReport, athletes, setAthletes, cloudStatus, showToast]
  );

  const handleForceImportAuditItem = useCallback(
    async (auditItem) => {
      if (!activeSyncAuditReport || !auditItem) return;
      const target = athletes.find((a) => a.id === activeSyncAuditReport.athleteId);
      if (!target) return;

      const rawRec = auditItem.rawRecord || {
        athlete_id: target.id,
        external_id: auditItem.external_id,
        log_date: auditItem.date,
        source: 'Garmin',
        activity_type: auditItem.activity_type,
        title: auditItem.title,
        distance_km: auditItem.summary?.distance_km ?? 0,
        duration_min: auditItem.summary?.duration_min ?? 0,
        avg_hr: auditItem.summary?.avg_hr ?? null,
        hrv_ms: auditItem.summary?.hrv_ms ?? null,
      };

      const appLog = rawSyncRecordToAppLog(rawRec, target.subjective?.doms || 1);
      const exists = (target.trainingLog || []).some((l) => l.externalId === auditItem.external_id);
      const nextLogs = exists
        ? target.trainingLog
        : [...(target.trainingLog || []), appLog].sort((a, b) =>
            String(a.date).localeCompare(String(b.date))
          );

      const updated = normalizeAthleteTelemetry({ ...target, trainingLog: nextLogs });
      setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(target.id)) {
        upsertTrainingLogsBatch(target.id, [rawRec]).catch(reportCloudWriteFailure('訓練紀錄'));
      }

      setActiveSyncAuditReport((prev) =>
        prev
          ? {
              ...prev,
              items: (prev.items || []).map((it) =>
                it.external_id === auditItem.external_id ? { ...it, status: 'forced' } : it
              ),
            }
          : prev
      );
      showToast(`已強制匯入：${auditItem.title}`);
    },
    [activeSyncAuditReport, athletes, setAthletes, cloudStatus, showToast]
  );

  return {
    syncingAthleteId,
    syncAuditDrawerOpen,
    setSyncAuditDrawerOpen,
    activeSyncAuditReport,
    setActiveSyncAuditReport,
    syncAuditHistory,
    openSyncAuditDrawer,
    syncAthleteGarmin,
    syncTeamGarmin,
    handleRemoveAuditItems,
    handleEditAuditItem,
    handleForceImportAuditItem,
  };
}
