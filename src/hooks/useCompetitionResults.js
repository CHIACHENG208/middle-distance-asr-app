import { useCallback, useEffect } from 'react';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import {
  formatAthleticMark,
  isHigherBetterEvent,
  normalizeEventKey,
  parseAthleticMark,
} from '../engine/seasonEngine';
import {
  applyResultToAthlete,
  competitionDedupKey,
  makeUuid,
  removeResultFromAthlete,
  sameRaceRecord,
} from '../features/results/competitionRecordModel';
import {
  formatRelayNotes,
  isRelayEvent,
  resolveRelayMembers,
} from '../features/results/relayUtils';
import { inferGroupIdForEvent } from '../features/results/meetResultPasteParser';
import {
  fetchCompetitionResults,
  submitOwnResult,
  upsertCompetitionResultCloud,
  upsertCompetitionResultsBatchCloud,
} from '../services/competitionService';
import { isSupabaseConfigured, isUuid, upsertAthlete } from '../services/supabaseClient';
import { todayTaipei } from '../utils/taipeiDate';
import { CLOUD_FAIL_MSG, tryWrite, useDeleteCompetitionResult } from './useDeleteCompetitionResult';

export function useCompetitionResults({
  sessionRole,
  athletes,
  setAthletes,
  trainingGroups,
  competitionResults,
  setCompetitionResults,
  cloudStatus,
  trashApi,
  undoApi,
  showToast,
}) {
  useEffect(() => {
    if (sessionRole === 'coach' || sessionRole === 'athlete') {
      fetchCompetitionResults()
        .then((rows) => {
          if (Array.isArray(rows) && rows.length > 0) setCompetitionResults(rows);
        })
        .catch(() => {}); // 讀取失敗時保留本機快取，刻意不提示
    }
  }, [sessionRole, setCompetitionResults]);

  const handleAddCompetitionResult = useCallback(
    async (rawEntry) => {
      const targetAth = athletes.find((a) => a.id === rawEntry.athleteId);
      if (!targetAth) return null;
      const evt = normalizeEventKey(rawEntry.event || targetAth.mainEvent || '100m');
      const val = parseAthleticMark(rawEntry.markRaw, evt);
      if (!val) {
        showToast('看不懂這個成績，打成 11.42、4:15.30 或 6.18', 'error');
        return null;
      }
      const windNum =
        rawEntry.wind !== '' && rawEntry.wind !== null && rawEntry.wind !== undefined
          ? Number(rawEntry.wind)
          : null;

      const relay = isRelayEvent(evt);
      const relayAthIds = relay && Array.isArray(rawEntry.relayAthleteIds)
        ? [...new Set(rawEntry.relayAthleteIds.filter(Boolean))]
        : [];
      const relayMemberNames = relay
        ? resolveRelayMembers({
            relayMembers:
              Array.isArray(rawEntry.relayMembers) && rawEntry.relayMembers.length > 0
                ? rawEntry.relayMembers
                : relayAthIds
                    .map((id) => athletes.find((a) => a.id === id)?.name)
                    .filter(Boolean),
            notes: rawEntry.notes,
            fallbackName: targetAth.name,
          })
        : [];
      const finalNotes =
        relay && relayMemberNames.length > 0
          ? formatRelayNotes(relayMemberNames, rawEntry.notes)
          : String(rawEntry.notes || '').trim();

      const round = String(rawEntry.round || '決賽').trim();
      const own = sessionRole === 'athlete';
      // 比賽頁記同一場第二次是在改成績，不要變成兩筆
      const old = rawEntry.sameRace || own
        ? sameRaceRecord([...(competitionResults || []), ...(targetAth.specialtyMetrics?.competitionResults || [])], { athleteId: targetAth.id, meetName: rawEntry.meetName || '正式賽會', meetDate: rawEntry.meetDate || todayTaipei(), event: evt, round })
        : null;
      const record = {
        id: rawEntry.id || old?.id || makeUuid(),
        athlete_id: targetAth.id,
        athleteId: targetAth.id,
        meet_name: String(rawEntry.meetName || '正式賽會').trim(),
        meet_date: String(rawEntry.meetDate || todayTaipei()).slice(0, 10),
        event: evt,
        mark_raw: String(rawEntry.markRaw).trim(),
        mark_value: val,
        wind: Number.isFinite(windNum) ? windNum : null,
        place: String(rawEntry.place || '').trim(),
        round,
        notes: finalNotes,
        ...(relay && relayMemberNames.length > 0 ? { relayMembers: relayMemberNames } : {}),
      };

      if (own) {
        const res = await submitOwnResult(record).catch((err) => ({ ok: false, message: err?.message }));
        if (res.keptCoach) {
          showToast('教練已經記過這場成績了。如果不對，請跟教練說');
          return record;
        }
        if (!res.ok && !res.missing) {
          showToast('沒有傳出去，有網路後再存一次', 'error');
          return null;
        }
        const mine = { ...record, id: res.id || record.id, notes: '選手自己填' };
        setCompetitionResults((prev) => [mine, ...prev.filter((r) => r.id !== mine.id)]);
        showToast(res.missing ? '先存在這支手機，教練還看不到，請直接跟教練說' : `已記錄 ${evt} ${formatAthleticMark(val, evt)}，教練看得到`);
        return mine;
      }

      setCompetitionResults((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
      let failed = (await tryWrite(upsertCompetitionResultCloud(record))) ? 0 : 1;

      const targetIdsToUpdate =
        relay && relayAthIds.length > 0
          ? [...new Set([targetAth.id, ...relayAthIds])]
          : [targetAth.id];
      const updatedMap = new Map();
      let anyBrokePb = false;
      for (const aid of targetIdsToUpdate) {
        const found = athletes.find((a) => a.id === aid);
        if (!found) continue;
        const athObj = old ? removeResultFromAthlete(found, old, { higherBetter: isHigherBetterEvent(evt) }) : found;
        const { updatedAth, brokePb } = applyResultToAthlete(athObj, record, {
          higherBetter: isHigherBetterEvent(evt),
          listLimit: 80,
        });
        updatedMap.set(aid, updatedAth);
        if (brokePb) anyBrokePb = true;
      }

      setAthletes((prev) => prev.map((a) => updatedMap.get(a.id) || a));
      if (isSupabaseConfigured && cloudStatus === 'connected') {
        for (const [aid, updatedAth] of updatedMap.entries()) {
          if (isUuid(aid) && !(await tryWrite(upsertAthlete(updatedAth)))) failed += 1;
        }
      }

      if (failed) showToast(CLOUD_FAIL_MSG(failed), 'error');
      const displayTarget =
        relay && relayMemberNames.length > 1 ? relayMemberNames.join('・') : targetAth.name;
      showToast(
        anyBrokePb
          ? `${displayTarget} ${evt} ${formatAthleticMark(val, evt)}，最佳成績！`
          : `${displayTarget} ${evt} ${formatAthleticMark(val, evt)} 記好了`
      );
      return record;
    },
    [athletes, setAthletes, competitionResults, setCompetitionResults, cloudStatus, sessionRole, showToast]
  );

  const handleBatchImportCompetitionResults = useCallback(
    async (
      rawEntries = [],
      { meetName = '正式賽會', meetDate = todayTaipei(), autoCreateMissingAthletes = false } = {}
    ) => {
      const cleanMeetName = String(meetName || '正式賽會').trim();
      const cleanMeetDate = String(meetDate || todayTaipei()).slice(0, 10);
      const groupIds = trainingGroups.map((g) => g.id);

      const athByName = new Map();
      const workingAthletes = new Map();
      for (const a of athletes) {
        workingAthletes.set(a.id, a);
        const nm = String(a?.name || '').trim();
        if (nm) athByName.set(nm, a);
      }

      const existingKeys = new Set(
        (competitionResults || [])
          .filter((r) => r && !r.deleted_at && !r.deletedAt)
          .map(competitionDedupKey)
      );

      const newlyCreatedAthletes = [];
      const newRecords = [];
      const touchedAthleteIds = new Set();
      let skippedDuplicateCount = 0;
      let unmatchedCount = 0;

      for (let i = 0; i < rawEntries.length; i += 1) {
        const item = rawEntries[i];
        if (!item || item.status === 'skipped') continue;

        const evt = normalizeEventKey(item.event || '');
        const val = parseAthleticMark(item.markRaw, evt);
        if (!evt || !val) continue;

        let targetAth =
          (item.matchedAthleteId && workingAthletes.get(item.matchedAthleteId)) ||
          (item.athleteId && workingAthletes.get(item.athleteId)) ||
          athByName.get(String(item.athleteName || '').trim()) ||
          null;

        if (!targetAth && autoCreateMissingAthletes && item.athleteName) {
          const newId = makeUuid(i);
          targetAth = normalizeAthleteTelemetry({
            id: newId,
            name: String(item.athleteName).trim(),
            sex: item.sex === 'female' ? 'female' : 'male',
            grade: '隊員',
            classSeat: '',
            groupId: inferGroupIdForEvent(evt, groupIds),
            mainEvent: evt,
            personalBests: [],
            specialtyMetrics: { competitionResults: [] },
          });
          workingAthletes.set(newId, targetAth);
          athByName.set(targetAth.name, targetAth);
          newlyCreatedAthletes.push(targetAth);
          touchedAthleteIds.add(newId);
        }

        if (!targetAth) {
          unmatchedCount += 1;
          continue;
        }

        const roundStr = String(item.round || '決賽').trim();
        const markRawStr = String(item.markRaw || '').trim();
        const dedupKey = `${targetAth.id}::${cleanMeetName}::${cleanMeetDate}::${evt}::${roundStr}::${markRawStr}`;
        if (existingKeys.has(dedupKey)) {
          skippedDuplicateCount += 1;
          continue;
        }
        existingKeys.add(dedupKey);

        const windNum =
          item.wind !== '' && item.wind !== null && item.wind !== undefined && Number.isFinite(Number(item.wind))
            ? Number(item.wind)
            : null;

        const rec = {
          id: makeUuid(i + 1000),
          athlete_id: targetAth.id,
          athleteId: targetAth.id,
          meet_name: cleanMeetName,
          meet_date: cleanMeetDate,
          event: evt,
          mark_raw: markRawStr,
          mark_value: val,
          wind: windNum,
          place: String(item.place || '').trim(),
          round: roundStr,
          notes: String(item.notes || '').trim(),
        };
        newRecords.push(rec);
        touchedAthleteIds.add(targetAth.id);

        const { updatedAth } = applyResultToAthlete(targetAth, rec, {
          higherBetter: isHigherBetterEvent(evt),
          listLimit: 120,
        });
        workingAthletes.set(targetAth.id, updatedAth);
        athByName.set(updatedAth.name, updatedAth);

        // 接力項目：同步更新其他 3 位已建檔隊員的接力 PB（含完整 4 人名單）
        if (item.isRelay && Array.isArray(item.relayMembers) && item.relayMembers.length > 1) {
          for (const memberName of item.relayMembers) {
            const teammate = athByName.get(String(memberName || '').trim());
            if (!teammate || teammate.id === targetAth.id) continue;
            const { updatedAth: updatedMate } = applyResultToAthlete(
              teammate,
              { ...rec, relayMembers: item.relayMembers },
              { higherBetter: isHigherBetterEvent(evt), listLimit: 120 }
            );
            workingAthletes.set(teammate.id, updatedMate);
            athByName.set(updatedMate.name, updatedMate);
            touchedAthleteIds.add(teammate.id);
          }
        }
      }

      let batchFailed = 0;
      if (newlyCreatedAthletes.length > 0 || touchedAthleteIds.size > 0) {
        const nextAthletesList = [
          ...athletes.map((a) => workingAthletes.get(a.id) || a),
          ...newlyCreatedAthletes.map((a) => workingAthletes.get(a.id) || a),
        ];
        setAthletes(nextAthletesList);

        if (isSupabaseConfigured && cloudStatus === 'connected') {
          for (const created of newlyCreatedAthletes) {
            const latest = workingAthletes.get(created.id) || created;
            if (isUuid(latest.id) && !(await tryWrite(upsertAthlete(latest)))) batchFailed += 1;
          }
          for (const aid of touchedAthleteIds) {
            if (newlyCreatedAthletes.some((c) => c.id === aid)) continue;
            const latest = workingAthletes.get(aid);
            if (latest && isUuid(latest.id) && !(await tryWrite(upsertAthlete(latest)))) batchFailed += 1;
          }
        }
      }

      if (newRecords.length > 0) {
        setCompetitionResults((prev) => [...newRecords, ...prev]);
        if (!(await tryWrite(upsertCompetitionResultsBatchCloud(newRecords)))) batchFailed += 1;
      }

      const parts = [`已匯入 ${newRecords.length} 筆成績`];
      if (newlyCreatedAthletes.length > 0) parts.push(`新增 ${newlyCreatedAthletes.length} 位選手`);
      if (skippedDuplicateCount > 0) parts.push(`略過重複 ${skippedDuplicateCount} 筆`);
      if (unmatchedCount > 0) parts.push(`找不到選手 ${unmatchedCount} 筆`);
      showToast(parts.join('，'));
      if (batchFailed) showToast(CLOUD_FAIL_MSG(batchFailed), 'error');

      return {
        importedCount: newRecords.length,
        createdAthletesCount: newlyCreatedAthletes.length,
        skippedDuplicateCount,
        unmatchedCount,
      };
    },
    [athletes, setAthletes, competitionResults, setCompetitionResults, trainingGroups, cloudStatus, showToast]
  );

  const handleDeleteCompetitionResult = useDeleteCompetitionResult({ athletes, setAthletes, competitionResults, setCompetitionResults, cloudStatus, trashApi, undoApi, showToast });

  return {
    handleAddCompetitionResult,
    handleBatchImportCompetitionResults,
    handleDeleteCompetitionResult,
  };
}
