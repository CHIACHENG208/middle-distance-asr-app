import { useCallback, useEffect, useRef, useState } from 'react';
import {
  normalizeAthleteTelemetry,
  parseExternalCsvActivities,
} from '../engine/metricsEngine';
import {
  addTrainingLog,
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  saveDailyRedFlagLog,
  upsertAthlete,
} from '../services/supabaseClient';
import { insertPainEntries, updateAthleteSelfWellnessRpc } from '../services/athleteSelfService';

// #20：身體警訊未寫入雲端時的提示（依警訊等級與原因）
export function describeRedflagSaveFailure(redflagEval, permissionDenied = false) {
  const why = permissionDenied ? '（系統顯示尚未完成有效同意書）' : '（可能是網路不穩）';
  if (redflagEval?.hasHardOverride) return `身體不適回報未能送到雲端${why}，請立刻當面告訴教練`;
  if (redflagEval?.triageLevel === 'yellow') {
    return `緊繃／不適回報未能送到雲端${why}，請當面告訴教練或防護員`;
  }
  return `訓練回報已送出，但今日身體問卷未能送到雲端${why}，請告訴教練`;
}

// 選手自填 HRV／睡眠寫入是否失敗（未填寫或尚未建表不算失敗）
export function isWellnessWriteFailed(res) {
  if (!res) return false;
  if (res.__failed) return true;
  if (res.skipped || res.missing) return false;
  return res.ok === false;
}
import {
  buildCompletionKey,
  saveCloudSessionCompletion,
} from '../services/sessionCompletionService';
import { getWeekStartMonday } from '../utils/weeklySheetsEngine';
import { dropQueuedCheckin, enqueueOfflineMutation } from '../utils/offlineQueue';
import { confirmAction } from '../components/common/ConfirmDialog';
import { checkMarkRange, markQuestion, parseAthleticMark } from '../engine/seasonEngine';
import { isFinalSaveError, isOffline } from '../services/saveErrors';
import { withDeadline } from '../utils/deadline';
import {
  buildAthleteCheckinMutation,
  buildNewAthleteDraft,
} from '../features/checkin/checkinPayloadBuilder';
import { reportCloudWriteFailure } from '../services/cloudWriteMonitor';
import { evaluateLocalRedFlags } from '../engine/core/youthSafety';
import { computeCheckinTriage } from '../features/checkin/checkinTriage';
import { isFinalTrackingError, recordCheckin } from '../services/checkinTrackService';
import { applyCheckToAthlete, buildPreCheckRow } from '../features/checkin/dailyChecks';

export function useAthleteCheckins({
  initialCompletedSessions = {},
  athletes,
  setAthletes,
  setSelectedAthleteId,
  cloudStatus,
  persistAthleteSession,
  onQueueChanged,
  showToast,
  // 選手身分不能直接寫入 athletes 列（RLS 會擋），改寫 training_logs、紅旗與 v4_09 安全 RPC
  isAthleteSession = false,
  // 誰填的，登出後換人登入才不會送錯（utils/offlineQueue.js 的 queueOwnerOf）
  queueOwner = '',
}) {
  const queueUp = useCallback((item) => {
    enqueueOfflineMutation({ ...item, ...(queueOwner ? { owner: queueOwner } : {}) });
    onQueueChanged?.();
  }, [queueOwner, onQueueChanged]);

  const [completedSessions, setCompletedSessions] = useState(initialCompletedSessions);
  const completedRef = useRef(completedSessions);
  useEffect(() => {
    completedRef.current = completedSessions;
  }, [completedSessions]);

  const toggleSessionCompleted = useCallback(
    (athleteId, dayKey, sessionId, weekStart = getWeekStartMonday()) => {
      const key = buildCompletionKey(athleteId, weekStart, dayKey, sessionId);
      // 先算好再寫入；放在 setState 裡算，雲端可能收到還沒更新的值
      const cur = completedRef.current[key];
      const nextCompleted = !(typeof cur === 'object' ? Boolean(cur?.completed) : Boolean(cur));
      const nextSnapshot = {
        ...completedRef.current,
        [key]: nextCompleted
          ? { completed: true, weekStart, completedAt: new Date().toISOString() }
          : false,
      };
      completedRef.current = nextSnapshot;
      setCompletedSessions(nextSnapshot);

      const enqueueCompletion = () => {
        queueUp({
          type: 'completion',
          athleteId,
          dayKey,
          sessionId,
          completed: nextCompleted,
          weekStart,
        });
      };

      if (isSupabaseConfigured && cloudStatus === 'connected') {
        saveCloudSessionCompletion({
          athleteId,
          dayKey,
          sessionId,
          completed: nextCompleted,
          weekStart,
          fullMapSnapshot: nextSnapshot,
        }).catch(enqueueCompletion);
      } else {
        enqueueCompletion();
      }
    },
    [cloudStatus, queueUp]
  );

  const isSessionCompleted = useCallback(
    (athleteId, dayKey, sessionId, weekStart = getWeekStartMonday()) => {
      const val = completedSessions[buildCompletionKey(athleteId, weekStart, dayKey, sessionId)];
      return typeof val === 'object' ? Boolean(val?.completed) : Boolean(val);
    },
    [completedSessions]
  );

  const registerNewAthlete = useCallback(
    async (input) => {
      const trimmedName = String(input?.name || '').trim();
      if (!trimmedName) throw new Error('請輸入姓名');

      const duplicate = athletes.find(
        (a) => String(a.name || '').trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
        throw new Error(
          `名單中已有「${duplicate.name}」（${duplicate.grade || ''}），回上一頁點自己的名字登入就好，不用再註冊。`
        );
      }

      const draft = buildNewAthleteDraft(input);
      for (const pb of draft.personalBests || []) {
        const issue = checkMarkRange({ event: pb.event, value: parseAthleticMark(pb.mark, pb.event), raw: pb.mark, sex: draft.sex });
        if (issue && !(await confirmAction(markQuestion({ event: pb.event, issue })))) throw new Error(`${pb.event} 的成績改好再送出`);
      }
      let created = draft;
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        try {
          created = await upsertAthlete(draft);
        } catch (err) {
          if (!isSchemaMissingError(err)) throw err;
        }
      }

      setAthletes((prev) => [...prev, created]);
      setSelectedAthleteId(created.id);
      persistAthleteSession(created);
      showToast(`註冊好了，${created.name}`);
      return created;
    },
    [athletes, cloudStatus, setAthletes, setSelectedAthleteId, persistAthleteSession, showToast]
  );

  /** 記下幾點填的，和選手想跟教練說的話。回傳 false＝那句話沒有存到。教練代填不帶話 */
  const trackCheckin = useCallback(
    async (athleteId, { date, timing, note, byCoach = false }) => {
      if (isSupabaseConfigured && !isUuid(athleteId)) return true;
      try {
        await recordCheckin(athleteId, { date, timing, note, byCoach });
        return true;
      } catch (err) {
        if (isFinalTrackingError(err)) return !note;
        queueUp({ type: 'checkinMeta', athleteId, date, timing, note });
        return true;
      }
    },
    [queueUp]
  );

  /**
   * 存哪裡痛。回傳 'saved' 或 'queued'（沒網路，先存在手機，有網路自動傳）；
   * 重送也不會成功的（沒有同意書、資料表還沒建）照樣丟出錯誤，讓畫面講清楚。
   */
  const savePain = useCallback(
    async (athleteId, date, entries = []) => {
      if (!entries.length || !isSupabaseConfigured) return 'saved';
      try {
        if (isOffline()) throw new Error('沒有網路');
        await withDeadline(insertPainEntries(athleteId, date, entries));
        return 'saved';
      } catch (err) {
        if (isFinalSaveError(err)) throw err;
        queueUp({ type: 'pain', athleteId, date, entries });
        window.dispatchEvent(new CustomEvent('mdjh-pain-updated', { detail: { athleteId } }));
        return 'queued';
      }
    },
    [queueUp]
  );

  /** painQueued：哪裡痛已經先存在手機（沒網路），這份也直接排隊，不再等一次 */
  const submitAthleteCheckin = useCallback(
    async (athleteId, payload) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return;

      const { trainingLogPayload, updated, redflagEval, redflagPayload, wellnessSnapshot } =
        buildAthleteCheckinMutation(target, payload);

      setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

      let redflagSaved = true;
      let redflagDenied = false;
      let wellnessSaved = true;
      let bodyQueued = false;
      const painQueued = payload.painQueued === true;
      const hasWellness = isAthleteSession && Object.values(wellnessSnapshot).some((v) => v !== null);
      const queueWellness = () => queueUp({ type: 'wellness', athleteId: updated.id, date: trainingLogPayload.date, snapshot: wellnessSnapshot });
      let noteSaved = null; // null：還沒記幾點填的
      const track = () => trackCheckin(updated.id, { date: trainingLogPayload.date, timing: 'post', note: payload.note, byCoach: Boolean(payload.byCoach) });
      if (isSupabaseConfigured && isUuid(updated.id)) {
        try {
          if (painQueued || isOffline()) throw new Error('沒有網路');
          const main = Promise.all([
            addTrainingLog(updated.id, trainingLogPayload),
            isAthleteSession
              ? updateAthleteSelfWellnessRpc(updated.id, wellnessSnapshot).catch(() => ({ __failed: true }))
              : upsertAthlete(updated),
          ]);
          const [[, wellnessRes], rfRes, tracked] = await withDeadline(Promise.all([
            main,
            saveDailyRedFlagLog(updated.id, redflagPayload).catch((rfErr) => {
              if (isSchemaMissingError(rfErr)) return null;
              // 42501 = RLS 拒絕，最常見原因是尚未完成有效同意書
              if (!isFinalSaveError(rfErr)) return { __later: true };
              return { __failed: true, permissionDenied: rfErr?.code === '42501' };
            }),
            // 訓練紀錄存好才記幾點填的，不用再等身體問卷
            main.then(track),
          ]));
          // 同一天更早排隊的那份已經過期；裡面的留言這次沒重寫就補上
          const earlierNote = dropQueuedCheckin(trainingLogPayload.id);
          if (earlierNote && payload.note === undefined && !payload.byCoach) await trackCheckin(updated.id, { date: trainingLogPayload.date, timing: 'post', note: earlierNote });
          onQueueChanged?.();
          if (rfRes?.__later) {
            queueUp({ type: 'dailyCheck', athleteId: updated.id, row: redflagPayload });
            bodyQueued = true;
          }
          noteSaved = tracked;
          if (rfRes?.__failed) {
            redflagSaved = false;
            redflagDenied = Boolean(rfRes.permissionDenied);
          }
          if (isAthleteSession && isWellnessWriteFailed(wellnessRes)) {
            if (wellnessRes.__failed) queueWellness();
            else wellnessSaved = false;
          }
        } catch (err) {
          if (!isSchemaMissingError(err)) {
            const earlierNote = dropQueuedCheckin(trainingLogPayload.id);
            queueUp({
              type: 'checkin',
              athleteId: updated.id,
              log: trainingLogPayload,
              athletePatch: isAthleteSession ? undefined : updated,
              redflagLog: redflagPayload,
              note: payload.byCoach ? undefined : payload.note ?? earlierNote,
            });
            if (hasWellness) queueWellness();
            showToast(
              redflagEval.hasHardOverride
                ? '現在沒網路，哪裡痛還沒傳出去，直接跟教練說。填的都存在手機，有網路會自動傳'
                : '還沒上傳。填的都存在手機，有網路會自動傳',
              redflagEval.hasHardOverride ? 'error' : 'waiting'
            );
            return;
          }
        }
      }

      if (noteSaved === null) noteSaved = await track();

      if (bodyQueued) {
        showToast(
          redflagEval.hasHardOverride
            ? '訓練存好了，哪裡痛還沒上傳，直接跟教練說。有網路會自動傳'
            : '訓練存好了，身體狀況還沒上傳。存在手機，有網路會自動傳',
          redflagEval.hasHardOverride ? 'error' : 'waiting'
        );
        return;
      }

      if (!redflagSaved) {
        // #20：任何等級的身體警訊沒送到雲端都要明確告知，不只紅旗
        showToast(describeRedflagSaveFailure(redflagEval, redflagDenied), 'error');
        return;
      }

      if (!wellnessSaved) {
        showToast('回報送出了，但 HRV、心跳、睡眠沒有存到。等一下再送一次，或跟教練說', 'error');
        return;
      }

      if (!noteSaved && !redflagEval.hasHardOverride) {
        showToast('回報存好了，但想跟教練說的沒有存到，直接跟教練說', 'error');
        return;
      }

      showToast(
        redflagEval.hasHardOverride
          ? '記下來了。今天先不要跑跳，直接去跟教練說'
          : '回報存好了'
      );
    },
    [athletes, setAthletes, queueUp, showToast, isAthleteSession, trackCheckin]
  );

  /** 練前問卷：只寫每日身體問卷，不建立訓練紀錄 */
  const submitPreCheck = useCallback(
    async (athleteId, draft) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return;
      const flagEval = evaluateLocalRedFlags(draft.hasPain ? draft.redflags : {});
      const triage = computeCheckinTriage({ hasHardOverride: flagEval.hasHardOverride, hooper: draft.hooper });
      const row = buildPreCheckRow(draft, { ...triage, overrideAction: flagEval.overrideAction });
      setAthletes((prev) => prev.map((a) => (a.id === athleteId ? applyCheckToAthlete(a, row) : a)));

      if (isSupabaseConfigured && isUuid(athleteId)) {
        try {
          if (isOffline()) throw new Error('沒有網路');
          await withDeadline(saveDailyRedFlagLog(athleteId, row));
        } catch (err) {
          if (err?.code === '42501') {
            // 缺少有效同意書，重送也不會成功
            showToast(describeRedflagSaveFailure(flagEval, true), 'error');
            return;
          }
          queueUp({ type: 'precheck', athleteId, row });
          showToast(
            flagEval.hasHardOverride
              ? '現在沒網路，哪裡痛還沒傳出去，直接跟教練說。填的都存在手機，有網路會自動傳'
              : '還沒上傳。填的都存在手機，有網路會自動傳',
            flagEval.hasHardOverride ? 'error' : 'waiting'
          );
          return;
        }
      }
      await trackCheckin(athleteId, { date: row.logDate, timing: 'pre' });
      showToast(
        flagEval.hasHardOverride ? '記下來了。今天先不要跑跳，直接去跟教練說' : '存好了，教練會看到'
      );
    },
    [athletes, setAthletes, queueUp, showToast, trackCheckin]
  );

  const importAthleteCsvLogs = useCallback(
    async (athleteId, csvText) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return 0;
      const parsed = parseExternalCsvActivities(csvText);
      if (parsed.length === 0) {
        showToast('未能解析有效 CSV 紀錄，請確認欄位包含日期、距離或時間', 'error');
        return 0;
      }

      const updated = normalizeAthleteTelemetry({
        ...target,
        trainingLog: [...(target.trainingLog || []), ...parsed],
      });
      setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(updated.id)) {
        Promise.all(parsed.map((row) => addTrainingLog(updated.id, row))).catch(reportCloudWriteFailure('訓練紀錄'));
      }
      showToast(`已匯入 ${parsed.length} 筆 CSV 訓練紀錄`);
      return parsed.length;
    },
    [athletes, setAthletes, cloudStatus, showToast]
  );

  return {
    completedSessions,
    setCompletedSessions,
    toggleSessionCompleted,
    isSessionCompleted,
    registerNewAthlete,
    submitAthleteCheckin,
    submitPreCheck,
    savePain,
    importAthleteCsvLogs,
  };
}
