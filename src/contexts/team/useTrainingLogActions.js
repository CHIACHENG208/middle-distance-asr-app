import { useCallback } from 'react';
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';
import {
  addTrainingLog,
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  upsertAthlete,
} from '../../services/supabaseClient';
import { restoreTrainingLogCloud, softDeleteTrainingLogCloud } from '../../services/trashService';

/** 教練新增、刪除訓練紀錄，都能復原 */
export function useTrainingLogActions({
  athletes,
  setAthletes,
  cloudStatus,
  undoApi,
  trashApi,
  showToast,
}) {
  // BUG-P0-4：生理監控頁新增／刪除訓練紀錄直接同步 training_logs 表，並接入垃圾桶與 8 秒 Undo
  const handleAddManualTrainingLog = useCallback(
    async (athleteId, newLog, { updatedGear = null, updatedSubjective = null } = {}) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return null;

      let persistedLog = newLog;
      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
        try {
          const saved = await addTrainingLog(athleteId, newLog);
          if (saved) persistedLog = saved;
        } catch (err) {
          if (!isSchemaMissingError(err)) {
            showToast(`訓練紀錄雲端寫入異常：${err.message}`, 'error');
          }
        }
      }

      const updatedAthlete = normalizeAthleteTelemetry({
        ...target,
        trainingLog: [...(target.trainingLog || []), persistedLog].sort((a, b) =>
          String(a.date || '').localeCompare(String(b.date || ''))
        ),
        ...(updatedGear ? { gear: updatedGear } : {}),
        ...(updatedSubjective ? { subjective: updatedSubjective } : {}),
      });

      setAthletes((prev) => prev.map((a) => (a.id === athleteId ? updatedAthlete : a)));
      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
        upsertAthlete(updatedAthlete).catch(reportCloudWriteFailure('選手資料'));
      }

      undoApi.pushUndo({
        label: `已新增訓練紀錄（${persistedLog.date} ${persistedLog.note || ''}）`,
        undoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: (a.trainingLog || []).filter((l) => l.id !== persistedLog.id),
                  })
                : a
            )
          );
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await softDeleteTrainingLogCloud(athleteId, persistedLog).catch(reportCloudWriteFailure('刪除訓練紀錄'));
          }
        },
        redoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: [...(a.trainingLog || []), persistedLog].sort((x, y) =>
                      String(x.date || '').localeCompare(String(y.date || ''))
                    ),
                  })
                : a
            )
          );
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await restoreTrainingLogCloud(athleteId, persistedLog).catch(reportCloudWriteFailure('還原訓練紀錄'));
          }
        },
      });
      return persistedLog;
    },
    [athletes, cloudStatus, undoApi, showToast]
  );

  const handleDeleteTrainingLog = useCallback(
    async (athleteId, logId) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return;
      const targetLog = (target.trainingLog || []).find((l) => l.id === logId);
      if (!targetLog) return;

      setAthletes((prev) =>
        prev.map((a) =>
          a.id === athleteId
            ? normalizeAthleteTelemetry({
                ...a,
                trainingLog: (a.trainingLog || []).filter((l) => l.id !== logId),
              })
            : a
        )
      );

      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
        await softDeleteTrainingLogCloud(athleteId, targetLog).catch((err) => {
          if (!isSchemaMissingError(err)) {
            showToast(`刪除紀錄雲端同步異常：${err.message}`, 'error');
          }
        });
      }

      const trashEntry = trashApi.addToTrash({
        type: 'training_log',
        id: targetLog.id,
        label: `${target.name}・${targetLog.date || ''} ${targetLog.note || '訓練紀錄'}`,
        payload: { athleteId, log: targetLog },
      });

      undoApi.pushUndo({
        label: `已刪除訓練紀錄（${targetLog.date} ${targetLog.note || ''}）`,
        undoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: [...(a.trainingLog || []), targetLog].sort((x, y) =>
                      String(x.date || '').localeCompare(String(y.date || ''))
                    ),
                  })
                : a
            )
          );
          if (trashEntry?.trashKey) trashApi.removeFromTrash(trashEntry.trashKey);
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await restoreTrainingLogCloud(athleteId, targetLog).catch(reportCloudWriteFailure('還原訓練紀錄'));
          }
        },
        redoFn: async () => {
          setAthletes((prev) =>
            prev.map((a) =>
              a.id === athleteId
                ? normalizeAthleteTelemetry({
                    ...a,
                    trainingLog: (a.trainingLog || []).filter((l) => l.id !== logId),
                  })
                : a
            )
          );
          if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(athleteId)) {
            await softDeleteTrainingLogCloud(athleteId, targetLog).catch(reportCloudWriteFailure('刪除訓練紀錄'));
          }
        },
      });
    },
    [athletes, cloudStatus, trashApi, undoApi, showToast]
  );

  return { handleAddManualTrainingLog, handleDeleteTrainingLog };
}
