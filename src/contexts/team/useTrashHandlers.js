import { useCallback } from 'react';
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';
import { upsertCompetitionResultCloud } from '../../services/competitionService';
import { isSupabaseConfigured, syncSheetAssignmentsDb } from '../../services/supabaseClient';
import {
  permanentDeleteAthleteCloud,
  permanentDeleteTrainingLogCloud,
  permanentDeleteWeeklySheetCloud,
  permanentDeleteWorkoutCloud,
  restoreAthleteCloud,
  restoreTrainingLogCloud,
  restoreWeeklySheetCloud,
  restoreWorkoutCloud,
} from '../../services/trashService';

/** 垃圾桶的還原和永久刪除：畫面和雲端一起處理 */
export function useTrashHandlers({
  cloudStatus,
  setAthletes,
  setWorkouts,
  setCompetitionResults,
  weeklySheetsApiRef,
}) {
  const handleRestoreTrashPayload = useCallback(
    async (entry) => {
      if (entry.type === 'athlete' && entry.payload) {
        const ath = normalizeAthleteTelemetry(entry.payload);
        setAthletes((prev) => (prev.some((a) => a.id === ath.id) ? prev : [...prev, ath]));
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreAthleteCloud(ath).catch(reportCloudWriteFailure('還原選手'));
        }
      } else if (entry.type === 'workout' && entry.payload) {
        setWorkouts((prev) =>
          prev.some((w) => w.id === entry.payload.id) ? prev : [...prev, entry.payload]
        );
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreWorkoutCloud(entry.payload).catch(reportCloudWriteFailure('還原課表'));
        }
      } else if (entry.type === 'weekly_sheet' && entry.payload?.sheet) {
        const { sheet, assignments = [] } = entry.payload;
        weeklySheetsApiRef.current?.restoreSheetSnapshot?.(sheet, assignments);
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreWeeklySheetCloud(sheet).catch(reportCloudWriteFailure('還原週課表'));
          await syncSheetAssignmentsDb(
            sheet.weekStart,
            sheet.id,
            assignments.map((a) => a.athleteId)
          ).catch(reportCloudWriteFailure('週課表指派'));
        }
      } else if (entry.type === 'training_log' && entry.payload?.athleteId && entry.payload?.log) {
        const { athleteId, log } = entry.payload;
        setAthletes((prev) =>
          prev.map((a) =>
            a.id === athleteId
              ? normalizeAthleteTelemetry({
                  ...a,
                  trainingLog: [...(a.trainingLog || []), log].sort((x, y) =>
                    String(x.date || '').localeCompare(String(y.date || ''))
                  ),
                })
              : a
          )
        );
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          await restoreTrainingLogCloud(athleteId, log).catch(reportCloudWriteFailure('還原訓練紀錄'));
        }
      } else if (entry.type === 'competition_result' && entry.payload?.record) {
        const rec = entry.payload.record;
        setCompetitionResults((prev) => (prev.some((r) => r.id === rec.id) ? prev : [rec, ...prev]));
        await upsertCompetitionResultCloud(rec).catch(reportCloudWriteFailure('賽事成績'));
      }
    },
    [cloudStatus]
  );

  const handlePermanentDeleteTrashPayload = useCallback(
    async (entry) => {
      if (!isSupabaseConfigured || cloudStatus !== 'connected') return;
      if (entry.type === 'athlete') {
        await permanentDeleteAthleteCloud(entry.id).catch(reportCloudWriteFailure('永久刪除'));
      } else if (entry.type === 'workout') {
        await permanentDeleteWorkoutCloud(entry.id).catch(reportCloudWriteFailure('永久刪除'));
      } else if (entry.type === 'weekly_sheet') {
        await permanentDeleteWeeklySheetCloud(entry.id).catch(reportCloudWriteFailure('永久刪除'));
      } else if (entry.type === 'training_log' && entry.payload?.athleteId) {
        await permanentDeleteTrainingLogCloud(entry.payload.athleteId, entry.payload.log).catch(reportCloudWriteFailure('永久刪除'));
      }
    },
    [cloudStatus]
  );

  return { handleRestoreTrashPayload, handlePermanentDeleteTrashPayload };
}
