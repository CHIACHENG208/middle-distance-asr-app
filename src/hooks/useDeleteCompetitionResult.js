import { useCallback } from 'react';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import { isHigherBetterEvent, normalizeEventKey } from '../engine/seasonEngine';
import { removeResultFromAthlete } from '../features/results/competitionRecordModel';
import { softDeleteCompetitionResultCloud, upsertCompetitionResultCloud } from '../services/competitionService';
import { isSupabaseConfigured, isUuid, upsertAthlete } from '../services/supabaseClient';

// F2：雲端寫入不再靜默失敗。回傳 true／false，由呼叫端彙整後明確提示。
// 服務層在連線失敗時回傳 savedToTable:false（不丟錯），這裡一併視為失敗；未設定雲端（純本機模式）不算失敗。
export const tryWrite = (promise) =>
  Promise.resolve(promise).then(
    (res) => !(isSupabaseConfigured && (res === false || res?.savedToTable === false)),
    () => false
  );
export const CLOUD_FAIL_MSG = (n) => `有 ${n} 項資料未能寫入雲端（已保留在本機），請確認網路後重新整理檢查`;

/** 刪掉一筆比賽成績：最佳成績一起退回去，也可以復原 */
export function useDeleteCompetitionResult({ athletes, setAthletes, competitionResults, setCompetitionResults, cloudStatus, trashApi, undoApi, showToast }) {
  return useCallback(
    async (resultId, athleteId) => {
      const targetRec =
        competitionResults.find((r) => r.id === resultId) ||
        athletes
          .find((a) => a.id === athleteId)
          ?.specialtyMetrics?.competitionResults?.find((r) => r.id === resultId);
      if (!targetRec) return;

      const resolvedAthId = athleteId || targetRec.athlete_id || targetRec.athleteId;
      const targetAth = athletes.find((a) => a.id === resolvedAthId);

      // 接力同一筆成績掛在四個人身上，要一起拿掉
      const before = athletes.filter((a) => a.id === resolvedAthId || (a.specialtyMetrics?.competitionResults || []).some((r) => r.id === resultId));
      const higherBetter = isHigherBetterEvent(normalizeEventKey(targetRec.event));
      const writeAthletes = async (list) => {
        const byId = new Map(list.map((a) => [a.id, a]));
        // 只換成績和最佳，中間別人改的其他欄位不動
        setAthletes((prev) => prev.map((a) => {
          const next = byId.get(a.id);
          return next ? normalizeAthleteTelemetry({ ...a, personalBests: next.personalBests, specialtyMetrics: { ...(a.specialtyMetrics || {}), competitionResults: next.specialtyMetrics?.competitionResults || [] } }) : a;
        }));
        let failed = 0;
        if (isSupabaseConfigured && cloudStatus === 'connected') {
          for (const a of list) if (isUuid(a.id) && !(await tryWrite(upsertAthlete(a)))) failed += 1;
        }
        return failed;
      };

      setCompetitionResults((prev) => prev.filter((r) => r.id !== resultId));
      let delFailed = (await tryWrite(softDeleteCompetitionResultCloud(resultId))) ? 0 : 1;
      delFailed += await writeAthletes(before.map((a) => removeResultFromAthlete(a, targetRec, { higherBetter })));
      if (delFailed) showToast(CLOUD_FAIL_MSG(delFailed), 'error');

      const trashEntry = trashApi.addToTrash({
        type: 'competition_result',
        id: resultId,
        label: `${targetAth?.name || '選手'}・${targetRec.meet_name || ''} ${targetRec.event} ${targetRec.mark_raw}`,
        payload: { record: targetRec },
      });

      undoApi.pushUndo({
        label: `已刪除賽事成績（${targetAth?.name || ''} ${targetRec.event} ${targetRec.mark_raw}）`,
        undoFn: async () => {
          setCompetitionResults((prev) => [targetRec, ...prev.filter((r) => r.id !== targetRec.id)]);
          if (trashEntry?.trashKey) trashApi.removeFromTrash(trashEntry.trashKey);
          if (!(await tryWrite(upsertCompetitionResultCloud(targetRec)))) showToast(CLOUD_FAIL_MSG(1), 'error');
          if (await writeAthletes(before)) showToast(CLOUD_FAIL_MSG(1), 'error');
        },
        redoFn: async () => {
          setCompetitionResults((prev) => prev.filter((r) => r.id !== resultId));
          if (!(await tryWrite(softDeleteCompetitionResultCloud(resultId)))) showToast(CLOUD_FAIL_MSG(1), 'error');
          await writeAthletes(before.map((a) => removeResultFromAthlete(a, targetRec, { higherBetter })));
        },
      });
    },
    [competitionResults, setCompetitionResults, athletes, setAthletes, cloudStatus, trashApi, undoApi, showToast]
  );
}
