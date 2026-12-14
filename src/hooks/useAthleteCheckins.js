import { useCallback, useState } from 'react';
import { parseTimeToSec } from '../engine/physiology';
import { computeSessionLoad } from '../engine/loadEngine';
import {
  calcTanakaHrMax,
  calcTrimp,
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
import { evaluateLocalRedFlags } from '../engine/core/youthSafety';
import {
  buildCompletionKey,
  saveCloudSessionCompletion,
} from '../services/sessionCompletionService';
import { getWeekStartMonday } from '../utils/weeklySheetsEngine';
import { enqueueOfflineMutation } from '../utils/offlineQueue';
import { todayTaipei } from '../utils/taipeiDate';

export function useAthleteCheckins({
  initialCompletedSessions = {},
  athletes,
  setAthletes,
  setSelectedAthleteId,
  cloudStatus,
  persistAthleteSession,
  onQueueChanged,
  showToast,
}) {
  const [completedSessions, setCompletedSessions] = useState(initialCompletedSessions);

  const toggleSessionCompleted = useCallback(
    (athleteId, dayKey, sessionId, weekStart = getWeekStartMonday()) => {
      const key = buildCompletionKey(athleteId, dayKey, sessionId);
      let nextCompleted = false;
      let nextSnapshot = null;

      setCompletedSessions((prev) => {
        const cur = prev[key];
        const prevBool = typeof cur === 'object' ? Boolean(cur?.completed) : Boolean(cur);
        nextCompleted = !prevBool;
        nextSnapshot = {
          ...prev,
          [key]: nextCompleted
            ? { completed: true, weekStart, completedAt: new Date().toISOString() }
            : false,
        };
        return nextSnapshot;
      });

      if (isSupabaseConfigured && cloudStatus === 'connected') {
        saveCloudSessionCompletion({
          athleteId,
          dayKey,
          sessionId,
          completed: nextCompleted,
          weekStart,
          fullMapSnapshot: nextSnapshot,
        }).catch(() => {
          enqueueOfflineMutation({
            type: 'completion',
            athleteId,
            dayKey,
            sessionId,
            completed: nextCompleted,
            weekStart,
          });
          onQueueChanged?.();
        });
      } else {
        enqueueOfflineMutation({
          type: 'completion',
          athleteId,
          dayKey,
          sessionId,
          completed: nextCompleted,
          weekStart,
        });
        onQueueChanged?.();
      }
    },
    [cloudStatus, onQueueChanged]
  );

  const isSessionCompleted = useCallback(
    (athleteId, dayKey, sessionId) => {
      const val = completedSessions[buildCompletionKey(athleteId, dayKey, sessionId)];
      return typeof val === 'object' ? Boolean(val?.completed) : Boolean(val);
    },
    [completedSessions]
  );

  const registerNewAthlete = useCallback(
    async ({
      name,
      groupId = 'distance',
      grade = '國二',
      sex = 'male',
      age = 14,
      mainEvent = '1500m',
      pb1500m = '',
      pb3000m = '',
      specialtyMark = '',
    }) => {
      const trimmedName = String(name || '').trim();
      if (!trimmedName) throw new Error('請輸入姓名');

      // P0-3 防呆：阻擋與現有名單完全同名重複建檔
      const duplicate = athletes.find(
        (a) => String(a.name || '').trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
        throw new Error(
          `名單中已有「${duplicate.name}」（${duplicate.grade || ''}），請返回直接點選您的名字登入，勿重複建立帳號。`
        );
      }

      const parsed3000 = parseTimeToSec(pb3000m);
      const parsed1500 = parseTimeToSec(pb1500m);
      const masValue = parsed3000 > 300 ? parsed3000 : 720;
      const target1500Sec = parsed1500 > 180 ? parsed1500 : 300;
      const target800Sec = Math.round(target1500Sec * 0.52);

      const personalBests = [];
      if (groupId === 'distance') {
        if (pb1500m.trim()) {
          personalBests.push({ id: `pb-reg-1500-${Date.now()}`, event: '1500m', mark: pb1500m.trim() });
        }
        if (pb3000m.trim()) {
          personalBests.push({ id: `pb-reg-3000-${Date.now()}`, event: '3000m', mark: pb3000m.trim() });
        }
      } else if (specialtyMark.trim()) {
        personalBests.push({
          id: `pb-reg-spec-${Date.now()}`,
          event: mainEvent,
          mark: specialtyMark.trim(),
        });
      }

      const specialtyMetrics = {};
      if (groupId === 'sprint' && specialtyMark.trim()) {
        if (mainEvent === '100m') specialtyMetrics.pb100 = specialtyMark.trim();
        else if (mainEvent === '200m') specialtyMetrics.pb200 = specialtyMark.trim();
      } else if (groupId === 'jumps' && specialtyMark.trim()) {
        if (mainEvent === '跳高') specialtyMetrics.pbHighJump = specialtyMark.trim();
        else specialtyMetrics.pbLongJump = specialtyMark.trim();
      }

      const draft = normalizeAthleteTelemetry({
        id: `ath-${Date.now()}`,
        name: trimmedName,
        groupId,
        specialtyMetrics,
        grade,
        sex,
        age: Number(age) || (grade === '國一' ? 13 : grade === '國三' ? 15 : 14),
        mainEvent,
        masMethod: '3000m',
        masValue,
        mssMethod: '30m_fly',
        mssValue: sex === 'female' ? 4.2 : 3.8,
        mssStatus: 'estimated',
        target800Sec,
        target1500Sec,
        personalBests,
        notes: '新隊員自助註冊建立，30m 飛躍跑待補測。',
      });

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
      showToast(`已完成註冊並登入：${created.name}`);
      return created;
    },
    [athletes, cloudStatus, setAthletes, setSelectedAthleteId, persistAthleteSession, showToast]
  );

  const submitAthleteCheckin = useCallback(
    async (athleteId, payload) => {
      const target = athletes.find((a) => a.id === athleteId);
      if (!target) return;

      const distKm = Number(payload.distanceKm) || 0;
      const durationMin = Number(payload.durationMin) || 0;
      const avgHr = Number(payload.avgHr) > 50 ? Math.round(Number(payload.avgHr)) : 0;
      const cr10 = Number(payload.cr10) || 0;
      const doms = Number(payload.doms) || 1;
      const borg = Math.min(20, Math.max(6, Math.round(6 + cr10 * 1.4)));
      const hooperSleep = Number(payload.hooperSleep) >= 1 ? Number(payload.hooperSleep) : undefined;
      const hooperFatigue = Number(payload.hooperFatigue) >= 1 ? Number(payload.hooperFatigue) : undefined;
      const hooperStress = Number(payload.hooperStress) >= 1 ? Number(payload.hooperStress) : undefined;

      const hrMax = target.hrMaxMeasured || calcTanakaHrMax(target.age);
      const load = computeSessionLoad(
        { durationMin, avgHr, cr10 },
        calcTrimp,
        { rhr: target.rhrBaseline || 52, hrMax, sex: target.sex || 'male', loadMode: 'auto' }
      );

      const newLog = {
        id: `checkin-${Date.now()}`,
        date: payload.date || todayTaipei(),
        source: 'Manual',
        shoeId: payload.shoeId || undefined,
        shoeName: payload.shoeName || undefined,
        note: payload.title?.trim() || '選手回報訓練',
        distanceKm: distKm > 0 ? distKm : undefined,
        durationMin,
        avgHr,
        cr10,
        borg,
        doms,
        trimp: load.trimp > 0 ? load.trimp : undefined,
        srpeLoad: load.srpeLoad,
        effectiveLoad: load.effectiveLoad,
        loadSource: load.loadSource,
        hooperSleep,
        hooperFatigue,
        hooperStress,
        plyoPvl: Number(payload.plyoPvl) > 0 ? Number(payload.plyoPvl) : undefined,
        sprintHssd90: Number(payload.sprintHssd90) > 0 ? Number(payload.sprintHssd90) : undefined,
        sprintSel: Number(payload.sprintSel) > 0 ? Number(payload.sprintSel) : undefined,
        hrvMs: Number(payload.hrvMs) > 10 ? Number(payload.hrvMs) : undefined,
        sleepHours: Number(payload.sleepHours) > 0 ? Number(payload.sleepHours) : undefined,
      };

      const nextGear = (target.gear || []).map((g) => {
        const matched =
          (payload.shoeId && g.id === payload.shoeId) ||
          (payload.shoeName && g.name === payload.shoeName);
        return matched && distKm > 0
          ? { ...g, distanceKm: Number((g.distanceKm + distKm).toFixed(1)) }
          : g;
      });

      const nextHooper =
        hooperSleep || hooperFatigue || hooperStress
          ? {
              ...(target.hooper || {}),
              sleep: hooperSleep ?? target.hooper?.sleep ?? 2,
              fatigue: hooperFatigue ?? target.hooper?.fatigue ?? 2,
              doms,
              stress: hooperStress ?? target.hooper?.stress ?? 2,
              updatedAt: new Date().toISOString(),
            }
          : target.hooper || {};

      // BUG-P0-3：單次原子合併 specialtyMetrics.redflags，避免雙重呼叫舊閉包互蓋
      const hasRedflagsPayload = payload.redflags && typeof payload.redflags === 'object';
      const nextRedflags = hasRedflagsPayload
        ? { ...payload.redflags }
        : target.specialtyMetrics?.redflags || {};
      const redflagEval = evaluateLocalRedFlags(nextRedflags);
      const hooperTotal =
        (nextHooper.sleep || 2) +
        (nextHooper.fatigue || 2) +
        (nextHooper.doms || doms || 2) +
        (nextHooper.stress || 2);
      const triageLevel = redflagEval.hasHardOverride
        ? 'red'
        : hooperTotal >= 14
          ? 'yellow'
          : 'green';

      const updated = normalizeAthleteTelemetry({
        ...target,
        trainingLog: [...(target.trainingLog || []), newLog],
        gear: nextGear,
        hooper: nextHooper,
        hrv: {
          ...target.hrv,
          todayRmssd: Number(payload.hrvMs) > 10 ? Number(payload.hrvMs) : target.hrv?.todayRmssd,
          todayRhr: Number(payload.rhrBpm) > 30 ? Number(payload.rhrBpm) : target.hrv?.todayRhr,
        },
        sleep: {
          ...target.sleep,
          hours: Number(payload.sleepHours) > 0 ? Number(payload.sleepHours) : target.sleep?.hours,
        },
        subjective: { borg, cr10, durationMin, doms, avgHr },
        injuryStatus: Array.isArray(payload.injuryStatus) ? payload.injuryStatus : target.injuryStatus,
        specialtyMetrics: {
          ...(target.specialtyMetrics || {}),
          ...(hasRedflagsPayload ? { redflags: nextRedflags } : {}),
        },
      });

      setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

      const redflagPayload = {
        logDate: newLog.date,
        hooperRaw: {
          sleep: nextHooper.sleep,
          fatigue: nextHooper.fatigue,
          doms: nextHooper.doms,
          stress: nextHooper.stress,
        },
        hooperTotal,
        redflags: nextRedflags,
        triageLevel,
        overrideAction: redflagEval.overrideAction || null,
      };

      let redflagSaved = true;
      if (isSupabaseConfigured && isUuid(updated.id)) {
        try {
          const [, , rfRes] = await Promise.all([
            addTrainingLog(updated.id, newLog),
            upsertAthlete(updated),
            saveDailyRedFlagLog(updated.id, redflagPayload).catch((rfErr) => {
              if (isSchemaMissingError(rfErr)) return null;
              return { __failed: true };
            }),
          ]);
          if (rfRes?.__failed) redflagSaved = false;
        } catch (err) {
          if (!isSchemaMissingError(err)) {
            enqueueOfflineMutation({
              type: 'checkin',
              athleteId: updated.id,
              log: newLog,
              athletePatch: updated,
              redflagLog: redflagPayload,
            });
            onQueueChanged?.();
            showToast(
              redflagEval.hasHardOverride
                ? '訊號不穩，不適回報尚未送到雲端，請直接當面告訴教練'
                : '目前訊號不穩，已暫存於本機，恢復網路將自動補送',
              redflagEval.hasHardOverride ? 'error' : 'info'
            );
            return;
          }
        }
      }

      if (redflagEval.hasHardOverride && !redflagSaved) {
        showToast('身體不適回報未能寫入雲端，請立刻當面告訴教練', 'error');
        return;
      }

      showToast(
        redflagEval.hasHardOverride
          ? '已記錄身體不適，今天先不要跑跳，並請當面告訴教練'
          : '已送出今日訓練與身體狀態回報'
      );
    },
    [athletes, setAthletes, onQueueChanged, showToast]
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
        Promise.all(parsed.map((row) => addTrainingLog(updated.id, row))).catch(() => {});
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
    importAthleteCsvLogs,
  };
}
