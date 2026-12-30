import { evaluateInput } from './evaluateInput';

/** 按下儲存時，把填好的格子分成「可以存的」和「格式不對、留在框內的」。只整理資料，不寫入 */
export function prepareBatchSave(setup, entries, athletes) {
  const { testType, testDate, timingSource, fps, surface } = setup;
  const prevSnapshots = [];
  const nextSnapshots = [];
  const cloudLogs = [];
  const remainingDraft = {};
  const nextFailed = {};

  for (const [athId, rawVal] of entries) {
    const ath = athletes.find((a) => a.id === athId);
    if (!ath) continue;
    const evalRes = evaluateInput(setup, ath, rawVal);
    if (!evalRes || !evalRes.ok) {
      // 格式不符的絕不清空！留在原框並記錄錯誤訊息
      remainingDraft[athId] = rawVal;
      nextFailed[athId] = evalRes?.error || '格式有誤';
      continue;
    }
    prevSnapshots.push(ath);
    const history = Array.isArray(ath.specialtyMetrics?.assessmentHistory)
      ? ath.specialtyMetrics.assessmentHistory
      : [];
    const newEntry = {
      date: testDate,
      testType,
      value: evalRes.numericValue,
      raw: rawVal,
      timingSource: testType === 'fly30m' ? timingSource : undefined,
    };
    const patchedBase = evalRes.patchAthlete(ath);
    const updated = {
      ...patchedBase,
      specialtyMetrics: {
        ...(patchedBase.specialtyMetrics || {}),
        assessmentHistory: [...history, newEntry],
      },
    };
    nextSnapshots.push(updated);
    cloudLogs.push({
      athleteId: ath.id,
      assessedAt: `${testDate}T08:00:00Z`,
      testType: testType.toUpperCase(),
      equipmentMeta: { timingSource, fps, surface },
      rawPayload: { raw: rawVal },
      computedMetrics: { value: evalRes.numericValue, summary: evalRes.displaySummary },
      isValid: true,
    });
  }
  return { prevSnapshots, nextSnapshots, cloudLogs, remainingDraft, nextFailed };
}
