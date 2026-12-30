import { convertToFat, computeCmj3Avg } from '../../engine/core/noiseGate';
import { calcWathenE1rm, evaluateYouthRelativeStrength } from '../../engine/disciplines/strength';
import { GV_MIN_DAYS, calcGrowthVelocity } from '../../engine/core/youthSafety';
import { parseStrict3000mSec } from './batchTestingModel';

/**
 * 一格填的數字換算成可以存的成績；沒填回傳 null，格式不對回傳 { ok: false, error }。
 * setup：{ testType, testDate, timingSource, fps, surface }
 */
export function evaluateInput({ testType, testDate, timingSource, fps, surface }, ath, rawStr) {
  const clean = String(rawStr || '').trim();
  if (!clean) return null;

  if (testType === 'fly30m') {
    const sec = Number(clean);
    const conv = convertToFat({ rawSec: sec, distanceM: 30, startType: 'FLY', timingSource });
    if (!conv.valid) return { ok: false, error: conv.warning };
    const mss = Number((30 / conv.fatSec).toFixed(2));
    return {
      ok: true,
      numericValue: conv.fatSec,
      displaySummary: `${conv.fatSec}s (MSS ${mss} m/s)`,
      warning: conv.warning,
      patchAthlete: (a) => ({
        ...a,
        mssMethod: '30m_fly',
        mssValue: conv.fatSec,
        mssStatus: 'measured',
        mssTimingSource: timingSource,
        specialtyMetrics: { ...(a.specialtyMetrics || {}), fly30m: conv.fatSec },
      }),
    };
  }

  if (testType === 'mas3000m') {
    const parsed = parseStrict3000mSec(clean);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return {
      ok: true,
      numericValue: parsed.sec,
      displaySummary: `${parsed.normalized} (${parsed.sec}s)`,
      patchAthlete: (a) => ({
        ...a,
        masMethod: '3000m',
        masValue: parsed.sec,
        masStatus: 'measured',
      }),
    };
  }

  if (testType === 'rmSquat') {
    const m = clean.match(/^(\d+(?:\.\d+)?)\s*[xX×*]\s*(\d+)$/);
    let kg = Number(clean);
    let warn = null;
    if (m) {
      const res = calcWathenE1rm({ weightKg: Number(m[1]), reps: Number(m[2]), liftType: 'squat' });
      if (!res.valid) return { ok: false, error: res.warning };
      kg = res.e1rmKg;
      warn = `Wathen 估算 e1RM = ${kg} kg`;
    }
    if (!Number.isFinite(kg) || kg <= 0) return { ok: false, error: '請填重量 (kg) 或 重量x下數 (限 ≤10下)' };
    const rel = evaluateYouthRelativeStrength({ e1rmKg: kg, bodyWeightKg: ath.weightKg, age: ath.age });
    return {
      ok: true,
      numericValue: kg,
      displaySummary: `${kg} kg${rel.sRel ? ` (${rel.sRel}×BW)` : ''}`,
      warning: warn,
      patchAthlete: (a) => ({
        ...a,
        specialtyMetrics: { ...(a.specialtyMetrics || {}), rmSquat: kg },
      }),
    };
  }

  if (testType === 'rmClean') {
    if (/[xX×*]/.test(clean)) {
      return { ok: false, error: '上搏不用公式估算，請直接輸入動作標準的 1–3 下重量 (kg)' };
    }
    const kg = Number(clean);
    if (!Number.isFinite(kg) || kg <= 0) return { ok: false, error: '請輸入有效公斤數' };
    return {
      ok: true,
      numericValue: kg,
      displaySummary: `${kg} kg 實重`,
      patchAthlete: (a) => ({
        ...a,
        specialtyMetrics: { ...(a.specialtyMetrics || {}), rmClean: kg },
      }),
    };
  }

  if (testType === 'cmj3avg') {
    const parts = clean.split(/[,，/\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
    const res = computeCmj3Avg(parts, { fps, surface, mode: fps >= 240 ? 'manual_240' : 'ai_60hz' });
    if (!res.valid) return { ok: false, error: res.warning };
    return {
      ok: true,
      numericValue: res.avg,
      displaySummary: `3跳均 ${res.avg} cm (CV ${res.cvPct}%)`,
      warning: res.warning,
      patchAthlete: (a) => ({
        ...a,
        specialtyMetrics: { ...(a.specialtyMetrics || {}), cmjAvgCm: res.avg },
      }),
    };
  }

  if (testType === 'heightCm') {
    const h = Number(clean);
    if (!Number.isFinite(h) || h < 110 || h > 220) return { ok: false, error: '身高請填 110–220 cm' };
    const history = Array.isArray(ath.specialtyMetrics?.assessmentHistory)
      ? ath.specialtyMetrics.assessmentHistory
          .filter((item) => item && item.testType === 'heightCm' && Number(item.value) > 100 && item.date)
          .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      : [];
    const dayDiff = (d) =>
      Math.round((new Date(`${testDate}T12:00:00`) - new Date(`${d}T12:00:00`)) / 86400000);
    const earlier = history.filter((item) => String(item.date) < String(testDate));
    const prevEntry = earlier.filter((item) => dayDiff(item.date) >= GV_MIN_DAYS).slice(-1)[0] || null;
    const latestEarlier = earlier.slice(-1)[0] || null;
    const daysBetween = prevEntry ? dayDiff(prevEntry.date) : 0;
    const gv =
      prevEntry && daysBetween >= GV_MIN_DAYS
        ? calcGrowthVelocity({
            prevHeightCm: Number(prevEntry.value),
            currHeightCm: h,
            daysBetween,
            sex: ath.sex,
          })
        : null;
    return {
      ok: true,
      numericValue: h,
      displaySummary: gv?.valid
        ? `${h} cm（間隔 ${daysBetween} 天 · GV ${gv.gvCmPerYr} cm/yr${gv.isHighGrowth ? ' 高速生長!' : ''}）`
        : latestEarlier
          ? `${h} cm（距上次量測未滿 ${GV_MIN_DAYS} 天，暫不計算 GV）`
          : `${h} cm（第一次登錄，${GV_MIN_DAYS} 天後再量可計算 GV）`,
      warning: gv?.warning || null,
      patchAthlete: (a) => ({ ...a, heightCm: h }),
    };
  }

  return null;
}
