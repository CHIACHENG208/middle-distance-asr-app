import { addTrainingLog, isUuid, saveDailyRedFlagLog, upsertAthlete } from '../../services/supabaseClient';
import { isFinalTrackingError, recordCheckin } from '../../services/checkinTrackService';
import { insertPainEntries, updateAthleteSelfWellnessRpc } from '../../services/athleteSelfService';
import { isFinalSaveError } from '../../services/saveErrors';
import { todayTaipei } from '../../utils/taipeiDate';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';
import { saveCloudSessionCompletion } from '../../services/sessionCompletionService';

/** 離線佇列補送時，每一種項目怎麼寫進雲端。丟出錯誤＝留在佇列下次再送 */
export function createOfflineHandlers({ isAthlete }) {
  // 補送時帶當初在手機上填的時間；重送也不會成功的（沒有同意書等）就不再重試
  const trackLater = (item, date, timing) =>
    recordCheckin(item.athleteId, { date, timing, note: item.note, offlineAt: item.enqueuedAt }).catch((err) => {
      if (!isFinalTrackingError(err)) throw err;
      if (item.note) reportCloudWriteFailure('想跟教練說的話')(err);
    });
  return {
    checkinMeta: (item) => trackLater(item, item.date, item.timing),
    checkin: async (item) => {
      if (!isUuid(item.athleteId)) return;
      try {
        await addTrainingLog(item.athleteId, item.log);
      } catch (err) {
        // 重送同一筆離線回報時唯一鍵會衝突，代表已寫入過，視為成功（不再重複寫入）
        if (err?.code !== '23505') throw err;
      }
      // 選手身分不寫 athletes 列；舊佇列項目也不再嘗試這一步，避免永遠卡在佇列裡
      // 教練代填帶的是整筆選手資料，隔天才補送時可能已經改過成績或資料，只送當天的，不拿舊的蓋新的
      if (item.athletePatch && !isAthlete && (!item.enqueuedAt || todayTaipei(new Date(item.enqueuedAt)) === todayTaipei())) {
        await upsertAthlete(item.athletePatch);
      }
      if (item.redflagLog) {
        // 失敗就往外拋，整筆留在佇列重試；原本在這裡吞掉錯誤，身體警訊會永久遺失
        try {
          await saveDailyRedFlagLog(item.athleteId, item.redflagLog);
        } catch (err) {
          if (err?.code !== '42501') throw err;
          // 缺少有效同意書，重送也不會成功；改為明確提示
          reportCloudWriteFailure('身體警訊回報')(err);
        }
      }
      await trackLater(item, item.log.date, 'post');
    },
    // 痛的地方。編號在填的時候就給了，重送不會變成兩筆
    pain: async (item) => {
      if (!isUuid(item.athleteId)) return;
      await insertPainEntries(item.athleteId, item.date, item.entries).catch((err) => {
        if (!isFinalSaveError(err)) throw err;
        reportCloudWriteFailure('哪裡痛')(err);
      });
    },
    // 練後回報存好了、只有身體狀況沒存到
    dailyCheck: async (item) => {
      await saveDailyRedFlagLog(item.athleteId, item.row).catch((err) => {
        if (err?.code !== '42501') throw err;
        reportCloudWriteFailure('身體警訊回報')(err);
      });
    },
    // HRV、心跳、睡眠：雲端只放今天的，過了那天就不補，免得舊數字蓋掉新的
    wellness: async (item) => {
      if (item.date !== todayTaipei()) return;
      await updateAthleteSelfWellnessRpc(item.athleteId, item.snapshot).catch((err) => {
        if (!isFinalSaveError(err)) throw err;
        reportCloudWriteFailure('HRV、心跳、睡眠')(err);
      });
    },
    precheck: async (item) => {
      try {
        await saveDailyRedFlagLog(item.athleteId, item.row);
      } catch (err) {
        if (err?.code !== '42501') throw err;
        reportCloudWriteFailure('練前問卷')(err);
      }
      await trackLater(item, item.row.logDate, 'pre');
    },
    completion: async (item) => {
      await saveCloudSessionCompletion({
        athleteId: item.athleteId,
        dayKey: item.dayKey,
        sessionId: item.sessionId,
        completed: item.completed,
        weekStart: item.weekStart,
      });
    },
  };
}
