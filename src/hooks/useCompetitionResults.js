import { useCallback, useEffect } from 'react';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import {
  formatAthleticMark,
  isFieldDistanceEvent,
  isHigherBetterEvent,
  isWindAffectedEvent,
  normalizeEventKey,
  parseAthleticMark,
} from '../engine/seasonEngine';
import { inferGroupIdForEvent } from '../features/results/meetResultPasteParser';
import {
  fetchCompetitionResults,
  softDeleteCompetitionResultCloud,
  upsertCompetitionResultCloud,
  upsertCompetitionResultsBatchCloud,
} from '../services/competitionService';
import { isSupabaseConfigured, isUuid, upsertAthlete } from '../services/supabaseClient';
import { todayTaipei } from '../utils/taipeiDate';

function makeUuid(seedOffset = 0) {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `00000000-0000-4000-8000-${String(Date.now() + seedOffset).padStart(12, '0')}`;
}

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
    if (sessionRole === 'coach') {
      fetchCompetitionResults()
        .then((rows) => {
          if (Array.isArray(rows) && rows.length > 0) setCompetitionResults(rows);
        })
        .catch(() => {});
    }
  }, [sessionRole, setCompetitionResults]);

  const handleAddCompetitionResult = useCallback(
    async (rawEntry) => {
      const targetAth = athletes.find((a) => a.id === rawEntry.athleteId);
      if (!targetAth) return null;
      const evt = normalizeEventKey(rawEntry.event || targetAth.mainEvent || '100m');
      const val = parseAthleticMark(rawEntry.markRaw, evt);
      if (!val) {
        showToast('成績格式無法解析，請輸入如 11.42、4:15.30 或 6.18', 'error');
        return null;
      }
      const windNum =
        rawEntry.wind !== '' && rawEntry.wind !== null && rawEntry.wind !== undefined
          ? Number(rawEntry.wind)
          : null;

      const record = {
        id: rawEntry.id || makeUuid(),
        athlete_id: targetAth.id,
        athleteId: targetAth.id,
        meet_name: String(rawEntry.meetName || '正式賽會').trim(),
        meet_date: String(rawEntry.meetDate || todayTaipei()).slice(0, 10),
        event: evt,
        mark_raw: String(rawEntry.markRaw).trim(),
        mark_value: val,
        wind: Number.isFinite(windNum) ? windNum : null,
        place: String(rawEntry.place || '').trim(),
        round: String(rawEntry.round || '決賽').trim(),
        notes: String(rawEntry.notes || '').trim(),
      };

      setCompetitionResults((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
      await upsertCompetitionResultCloud(record).catch(() => {});

      const prevSpec = targetAth.specialtyMetrics || {};
      const prevCompList = Array.isArray(prevSpec.competitionResults) ? prevSpec.competitionResults : [];
      const nextCompList = [record, ...prevCompList.filter((r) => r.id !== record.id)].slice(0, 80);

      const windLegal = !isWindAffectedEvent(evt) || record.wind === null || record.wind <= 2.0;
      const isField = isFieldDistanceEvent(evt);
      const prevPbs = Array.isArray(targetAth.personalBests) ? [...targetAth.personalBests] : [];
      const pbIdx = prevPbs.findIndex((p) => normalizeEventKey(p.event) === evt);
      let brokePb = false;

      if (windLegal) {
        if (pbIdx === -1) {
          prevPbs.push({ event: evt, mark: formatAthleticMark(val, evt), date: record.meet_date });
          brokePb = true;
        } else {
          const oldVal = parseAthleticMark(prevPbs[pbIdx].mark, evt);
          if (!oldVal || (isField ? val > oldVal : val < oldVal)) {
            prevPbs[pbIdx] = {
              ...prevPbs[pbIdx],
              event: evt,
              mark: formatAthleticMark(val, evt),
              date: record.meet_date,
            };
            brokePb = true;
          }
        }
      }

      const updatedAth = normalizeAthleteTelemetry({
        ...targetAth,
        personalBests: prevPbs,
        specialtyMetrics: { ...prevSpec, competitionResults: nextCompList },
      });

      setAthletes((prev) => prev.map((a) => (a.id === targetAth.id ? updatedAth : a)));
      if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(targetAth.id)) {
        await upsertAthlete(updatedAth).catch(() => {});
      }

      showToast(
        brokePb
          ? `已登錄 ${targetAth.name} ${evt} ${formatAthleticMark(val, evt)} — 恭喜刷新個人最佳 PB！`
          : `已登錄 ${targetAth.name} 官方賽事成績（${record.meet_name}）`
      );
      return record;
    },
    [athletes, setAthletes, setCompetitionResults, cloudStatus, showToast]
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
          .map(
            (r) =>
              `${r.athlete_id || r.athleteId}::${String(r.meet_name || r.meetName || '').trim()}::${String(r.meet_date || r.meetDate || '').slice(0, 10)}::${normalizeEventKey(r.event)}::${String(r.round || '').trim()}::${String(r.mark_raw || r.markRaw || '').trim()}`
          )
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

        const prevSpec = targetAth.specialtyMetrics || {};
        const prevCompList = Array.isArray(prevSpec.competitionResults) ? prevSpec.competitionResults : [];
        const nextCompList = [rec, ...prevCompList.filter((r) => r.id !== rec.id)].slice(0, 120);

        const windLegal = !isWindAffectedEvent(evt) || rec.wind === null || rec.wind <= 2.0;
        const higherBetter = isHigherBetterEvent(evt);
        const prevPbs = Array.isArray(targetAth.personalBests) ? [...targetAth.personalBests] : [];
        const pbIdx = prevPbs.findIndex((p) => normalizeEventKey(p.event) === evt);
        if (windLegal) {
          if (pbIdx === -1) {
            prevPbs.push({ event: evt, mark: formatAthleticMark(val, evt), date: cleanMeetDate });
          } else {
            const oldVal = parseAthleticMark(prevPbs[pbIdx].mark, evt);
            if (!oldVal || (higherBetter ? val > oldVal : val < oldVal)) {
              prevPbs[pbIdx] = {
                ...prevPbs[pbIdx],
                event: evt,
                mark: formatAthleticMark(val, evt),
                date: cleanMeetDate,
              };
            }
          }
        }

        const updatedAth = normalizeAthleteTelemetry({
          ...targetAth,
          personalBests: prevPbs,
          specialtyMetrics: { ...prevSpec, competitionResults: nextCompList },
        });
        workingAthletes.set(targetAth.id, updatedAth);
        athByName.set(updatedAth.name, updatedAth);
      }

      if (newlyCreatedAthletes.length > 0 || touchedAthleteIds.size > 0) {
        const nextAthletesList = [
          ...athletes.map((a) => workingAthletes.get(a.id) || a),
          ...newlyCreatedAthletes.map((a) => workingAthletes.get(a.id) || a),
        ];
        setAthletes(nextAthletesList);

        if (isSupabaseConfigured && cloudStatus === 'connected') {
          for (const created of newlyCreatedAthletes) {
            const latest = workingAthletes.get(created.id) || created;
            if (isUuid(latest.id)) await upsertAthlete(latest).catch(() => {});
          }
          for (const aid of touchedAthleteIds) {
            if (newlyCreatedAthletes.some((c) => c.id === aid)) continue;
            const latest = workingAthletes.get(aid);
            if (latest && isUuid(latest.id)) await upsertAthlete(latest).catch(() => {});
          }
        }
      }

      if (newRecords.length > 0) {
        setCompetitionResults((prev) => [...newRecords, ...prev]);
        await upsertCompetitionResultsBatchCloud(newRecords).catch(() => {});
      }

      const parts = [`已匯入 ${newRecords.length} 筆成績`];
      if (newlyCreatedAthletes.length > 0) parts.push(`自動建檔 ${newlyCreatedAthletes.length} 位選手`);
      if (skippedDuplicateCount > 0) parts.push(`略過重複 ${skippedDuplicateCount} 筆`);
      if (unmatchedCount > 0) parts.push(`未配對 ${unmatchedCount} 筆`);
      showToast(parts.join('・'));

      return {
        importedCount: newRecords.length,
        createdAthletesCount: newlyCreatedAthletes.length,
        skippedDuplicateCount,
        unmatchedCount,
      };
    },
    [athletes, setAthletes, competitionResults, setCompetitionResults, trainingGroups, cloudStatus, showToast]
  );

  const handleDeleteCompetitionResult = useCallback(
    async (resultId, athleteId) => {
      const targetRec =
        competitionResults.find((r) => r.id === resultId) ||
        athletes
          .find((a) => a.id === athleteId)
          ?.specialtyMetrics?.competitionResults?.find((r) => r.id === resultId);
      if (!targetRec) return;

      const resolvedAthId = athleteId || targetRec.athlete_id || targetRec.athleteId;
      const targetAth = athletes.find((a) => a.id === resolvedAthId);

      setCompetitionResults((prev) => prev.filter((r) => r.id !== resultId));
      await softDeleteCompetitionResultCloud(resultId).catch(() => {});

      if (targetAth) {
        const prevSpec = targetAth.specialtyMetrics || {};
        const nextCompList = (prevSpec.competitionResults || []).filter((r) => r.id !== resultId);
        const updatedAth = normalizeAthleteTelemetry({
          ...targetAth,
          specialtyMetrics: { ...prevSpec, competitionResults: nextCompList },
        });
        setAthletes((prev) => prev.map((a) => (a.id === targetAth.id ? updatedAth : a)));
        if (isSupabaseConfigured && cloudStatus === 'connected' && isUuid(targetAth.id)) {
          await upsertAthlete(updatedAth).catch(() => {});
        }
      }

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
          await upsertCompetitionResultCloud(targetRec).catch(() => {});
          if (targetAth) {
            setAthletes((prev) =>
              prev.map((a) =>
                a.id === targetAth.id
                  ? normalizeAthleteTelemetry({
                      ...a,
                      specialtyMetrics: {
                        ...(a.specialtyMetrics || {}),
                        competitionResults: [
                          targetRec,
                          ...(a.specialtyMetrics?.competitionResults || []).filter(
                            (r) => r.id !== targetRec.id
                          ),
                        ],
                      },
                    })
                  : a
              )
            );
          }
        },
        redoFn: async () => {
          setCompetitionResults((prev) => prev.filter((r) => r.id !== resultId));
          await softDeleteCompetitionResultCloud(resultId).catch(() => {});
        },
      });
    },
    [competitionResults, setCompetitionResults, athletes, setAthletes, cloudStatus, trashApi, undoApi]
  );

  return {
    handleAddCompetitionResult,
    handleBatchImportCompetitionResults,
    handleDeleteCompetitionResult,
  };
}
