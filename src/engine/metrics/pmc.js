/** 體能和疲勞模型（PMC）：TRIMP、CTL、ATL、TSB、ACWR */
import { computeSessionLoad } from '../loadEngine';
import { addDaysToDateKey } from '../../utils/taipeiDate';

/**
 * Banister TRIMP（男女分式版本）
 * Male:   t * dHR * 0.64 * exp(1.92 * dHR)
 * Female: t * dHR * 0.86 * exp(1.67 * dHR)
 */
export function calcTrimp(durationMin, avgHr, rhr, hrMax, sex = 'male') {
  const dur = Number(durationMin);
  if (!Number.isFinite(dur) || dur <= 0 || !Number.isFinite(avgHr) || hrMax <= rhr) {
    return 0;
  }
  const deltaHr = Math.max(0, Math.min(1, (avgHr - rhr) / (hrMax - rhr)));
  const a = sex === 'female' ? 0.86 : 0.64;
  const b = sex === 'female' ? 1.67 : 1.92;
  return dur * deltaHr * a * Math.exp(b * deltaHr);
}

const CROSS_SPORT = /^(Ride|VirtualRide|Swim|Walk|Hike)$/i;

const CROSS_SPORT_CAP = 180;

/**
 * 精確指數衰減 PMC 模擬器（CTL tau=42d, ATL tau=7d）
 */
export function simulatePmc(
  logs,
  initialCtl = 55,
  initialAtl = 55,
  rhr = 48,
  hrMax = 193,
  sex = 'male',
  options = {}
) {
  const loadMode = options?.loadMode === 'srpe' ? 'srpe' : 'auto';
  const kCtl = 1 - Math.exp(-1 / 42);
  const kAtl = 1 - Math.exp(-1 / 7);

  // v4.2 試驗版（A3）：起點預設 0，不再用 55 的任意起點；並改為「逐日」衰減，
  // 沒有紀錄的休息日也會正確衰減（原本只在有紀錄的日子更新）。
  const seeded = Number(initialCtl) > 0;
  let ctl = Number.isFinite(Number(initialCtl)) ? Number(initialCtl) : 0;
  let atl = Number.isFinite(Number(initialAtl)) ? Number(initialAtl) : 0;

  const sorted = [...(Array.isArray(logs) ? logs : [])]
    .filter((e) => /^\d{4}-\d{2}-\d{2}/.test(String(e?.date || '')))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let hrSessions = 0;
  let srpeSessions = 0;

  const loadsByEntry = sorted.map((entry) => {
    const load = computeSessionLoad(entry, calcTrimp, { rhr, hrMax, sex, loadMode });
    // 騎車、游泳、走路對跑步的負擔不同，一次最多算 180，免得一趟長途單車蓋過整週跑步（起始值）
    const crossOver = CROSS_SPORT.test(String(entry?.activityType || '')) && load.loadSource === 'HR' && Number(load.effectiveLoad) > CROSS_SPORT_CAP;
    const cappedEffective = crossOver ? CROSS_SPORT_CAP : load.effectiveLoad;
    if (load.loadSource === 'HR') hrSessions += 1;
    else if (cappedEffective > 0) srpeSessions += 1;
    return { ...load, effectiveLoad: cappedEffective };
  });
  const dailyLoad = new Map();
  sorted.forEach((entry, i) => {
    const key = String(entry.date).slice(0, 10);
    dailyLoad.set(key, (dailyLoad.get(key) || 0) + (Number(loadsByEntry[i].effectiveLoad) || 0));
  });

  const firstKey = sorted.length ? String(sorted[0].date).slice(0, 10) : null;
  const lastLogKey = sorted.length ? String(sorted[sorted.length - 1].date).slice(0, 10) : null;
  const requestedEnd = /^\d{4}-\d{2}-\d{2}$/.test(String(options?.endDate || '')) ? options.endDate : null;
  const endKey = requestedEnd && lastLogKey && requestedEnd > lastLogKey ? requestedEnd : lastLogKey;

  const dayState = new Map();
  const dayList = [];
  if (firstKey && endKey) {
    for (let key = firstKey; key <= endKey; key = addDaysToDateKey(key, 1)) {
      const load = dailyLoad.get(key) || 0;
      ctl = ctl + (load - ctl) * kCtl;
      atl = atl + (load - atl) * kAtl;
      dayState.set(key, { ctl, atl });
      dayList.push(key);
      if (dayList.length > 4000) break; // 安全上限
    }
  }
  const daysOfData = dayList.length;
  const buildingPhase = !seeded && daysOfData < 28;

  const history = [];
  sorted.forEach((entry, i) => {
    const load = loadsByEntry[i];
    const st = dayState.get(String(entry.date).slice(0, 10)) || { ctl, atl };
    const tsb = st.ctl - st.atl;
    const acwr = st.ctl > 0 ? st.atl / st.ctl : 0;

    // 只有連續跑步才計算有氧效率 EF；排除重訓／自行車與穿插走路休息把步頻拉垮 (<152 spm) 的間歇紀錄
    const distKm = Number(entry.distanceKm) || 0;
    const durMin = Number(entry.durationMin) || 0;
    const speedMpm = distKm > 0 && durMin > 0 ? (distKm * 1000) / durMin : 0;
    const isNonRun = /^(WeightTraining|Ride|VirtualRide|Swim|Walk)$/i.test(String(entry.activityType || ''));
    const cadOk = !(Number(entry.cadenceSpm) > 0) || Number(entry.cadenceSpm) >= 152;
    const sessionEf =
      !isNonRun && cadOk && speedMpm > 0 && Number(entry.avgHr) > 80
        ? Number((speedMpm / Number(entry.avgHr)).toFixed(2))
        : null;

    history.push({
      ...entry,
      distanceKm: distKm > 0 ? Number(distKm.toFixed(2)) : null,
      sessionEf,
      trimp: load.trimp,
      srpeLoad: load.srpeLoad,
      normalizedSrpe: load.normalizedSrpe,
      effectiveLoad: load.effectiveLoad,
      loadSource: load.loadSource,
      ctl: Number(st.ctl.toFixed(1)),
      atl: Number(st.atl.toFixed(1)),
      tsb: Number(tsb.toFixed(1)),
      acwr: Number(acwr.toFixed(2)),
    });
  });

  const lastEntry = history[history.length - 1];
  const lastRpeEntry = [...history].reverse().find((h) => h.srpeLoad !== null);
  const latest = {
    ctl: Number(ctl.toFixed(1)),
    atl: Number(atl.toFixed(1)),
    tsb: Number((ctl - atl).toFixed(1)),
    acwr: ctl > 0 ? Number((atl / ctl).toFixed(2)) : 0,
    trimp: lastEntry?.trimp ?? 0,
    srpeLoad: lastRpeEntry?.srpeLoad ?? null,
    effectiveLoad: lastEntry?.effectiveLoad ?? 0,
    loadSource: lastEntry?.loadSource ?? 'sRPE',
  };

  const weekAgoKey = endKey ? addDaysToDateKey(endKey, -7) : null;
  const weekAgo = weekAgoKey ? dayState.get(weekAgoKey) : null;
  const weeklyCtlDelta = weekAgo ? Number((latest.ctl - weekAgo.ctl).toFixed(1)) : 0;

  let acwrStatus = 'green';
  let acwrLabel = '負荷變化平穩 (0.80–1.30)';
  if (latest.acwr > 1.5) {
    acwrStatus = 'red';
    acwrLabel = '近期負荷大幅增加 (>1.50)';
  } else if (latest.acwr > 1.3) {
    acwrStatus = 'amber';
    acwrLabel = '近期負荷增加 (1.30–1.50)';
  } else if (latest.acwr < 0.8 && latest.ctl > 10) {
    acwrStatus = 'amber';
    acwrLabel = '近期負荷偏低 (<0.80)';
  }
  if (buildingPhase) {
    acwrStatus = 'pending';
    acwrLabel = `建立期（已累積 ${daysOfData}/28 天），負荷變化暫不判讀`;
  }

  let tsbStatus = 'green';
  let tsbLabel = '體能和疲勞差不多，可以正常練';
  if (latest.tsb < -25) {
    tsbStatus = 'red';
    tsbLabel = '太累了 (<-25)';
  } else if (latest.tsb < -12) {
    tsbStatus = 'amber';
    tsbLabel = '比較累，注意恢復';
  } else if (latest.tsb >= 5 && latest.tsb <= 20) {
    tsbStatus = 'green';
    tsbLabel = '疲勞退了，適合比賽';
  }
  if (buildingPhase) {
    tsbStatus = 'pending';
    tsbLabel = '紀錄還不夠，先不判斷';
  }

  const primaryLoadSource =
    loadMode === 'srpe' ? 'sRPE' : hrSessions > 0 ? 'HR' : 'sRPE';

  return {
    history,
    ctl: latest.ctl,
    atl: latest.atl,
    tsb: latest.tsb,
    acwr: latest.acwr,
    latestTrimp: latest.trimp,
    latestEffectiveLoad: latest.effectiveLoad ?? latest.trimp,
    latestSrpeLoad: latest.srpeLoad ?? null,
    loadMode,
    primaryLoadSource,
    hrSessions,
    srpeSessions,
    weeklyCtlDelta,
    daysOfData,
    buildingPhase,
    acwrStatus,
    acwrLabel,
    tsbStatus,
    tsbLabel,
  };
}
