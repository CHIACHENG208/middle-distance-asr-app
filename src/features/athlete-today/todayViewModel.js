import { formatLoadRatio } from '../../engine/core/loadUnification';
import { formatHrvBand } from '../../engine/core/hrvMonitor';

// E1：選手端用語（同一個行動建議，換成選手看得懂、不帶懲罰感的說法）
const ATHLETE_ACTION_COPY = {
  refer: { tone: 'track', headline: '今天先暫停跑跳', detail: '你回報了需要注意的部位，請先休息並當面告訴教練或防護員。' },
  modify: { tone: 'sand', headline: '今天換個練法', detail: '避開不舒服的部位，照教練給的替代課表練，一樣在進步。' },
  reduce: { tone: 'sand', headline: '這幾天比較硬，今天練少一點', detail: '主課表減量，多補水、早點睡，讓身體把訓練吸收進去。' },
  watch: { tone: 'ink', headline: '照課表練，注意身體感覺', detail: '有一點疲勞跡象，練的時候覺得不對就跟教練說。' },
  checkin: { tone: 'ink', headline: '先花 20 秒回報', detail: '回報後教練才能幫你調整今天的課表。', isReportPrompt: true },
  normal: { tone: 'turf', headline: '狀態不錯，照課表練', detail: '按今天的目標配速或配重執行即可。' },
};

export function describePacingTone(fullPhysiology) {
  const da = fullPhysiology?.dailyAction;
  if (da && ATHLETE_ACTION_COPY[da.action]) {
    const copy = ATHLETE_ACTION_COPY[da.action];
    const why = da.reasons?.[0] ? `（${da.reasons[0]}）` : '';
    return { ...copy, detail: `${copy.detail}${da.action === 'normal' ? '' : why}`, note: da.note || '' };
  }
  const evalObj = fullPhysiology?.readinessEval || {};
  const score = Number(evalObj.readinessScore);

  if (evalObj.isHardOverride) {
    return {
      tone: 'track',
      headline: '今天先暫停跑跳',
      detail: '已記錄局部身體不適，請先休息並當面告訴教練。',
    };
  }
  if (evalObj.isAlert || (Number.isFinite(score) && score < 60)) {
    return {
      tone: 'sand',
      headline: '這幾天比較硬，今天放輕鬆',
      detail: '身體疲勞偏高，建議照減量課表執行，多補水與伸展。',
    };
  }
  if (Number.isFinite(score) && score >= 80) {
    return {
      tone: 'turf',
      headline: '狀態不錯，照課表練',
      detail: '恢復狀況良好，按今天的目標配速或配重執行即可。',
    };
  }
  return {
    tone: 'ink',
    headline: '狀態平穩，維持節奏',
    detail: '照標準課表完成，練後記得回來填寫今日回報。',
  };
}

export function findImminentMeet(competitions = [], todayIso, windowDays = 3) {
  const baseMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (!Number.isFinite(baseMs)) return null;
  return (
    (Array.isArray(competitions) ? competitions : []).find((c) => {
      if (!c?.date) return false;
      const ms = Date.parse(`${String(c.date).slice(0, 10)}T00:00:00Z`);
      if (!Number.isFinite(ms)) return false;
      const diff = Math.round((ms - baseMs) / 86400000);
      return diff >= -1 && diff <= windowDays;
    }) || null
  );
}

export function summarizeAthleteStatus(athlete, fullPhysiology, ui = {}) {
  const pmc = fullPhysiology?.pmc || {};
  const hooper = fullPhysiology?.hooper || {};
  const hrv = fullPhysiology?.hrv || {};
  const items = [];

  if (ui.show_sleep !== false) {
    items.push({
      id: 'sleep',
      label: '昨日睡眠',
      value: athlete?.sleep?.hours ? `${athlete.sleep.hours} hr` : '尚未填寫',
      sub: athlete?.sleep?.score
        ? `${athlete.sleep.score} 分`
        : hooper.hasData
          ? `自評 ${hooper.sleep ?? "—"}/5`
          : '於填回報更新',
    });
  }

  if (fullPhysiology?.hasWearableData && ui.show_hrv !== false && hrv.hasMeasuredHrv !== false) {
    items.push({
      id: 'recovery',
      label: '晨間 HRV',
      value: `${hrv.todayRmssd} ms`,
      sub: hrv.baselineReady ? `正常 ${formatHrvBand(hrv)}` : `平常值${formatHrvBand(hrv)}`,
    });
  } else {
    items.push({
      id: 'recovery',
      label: '身心恢復',
      value: hooper.hasData ? `${hooper.total}/20` : '尚未填寫',
      sub: hooper.hasData ? hooper.label : '練後填寫 4 題回報',
    });
  }

  if (ui.show_acwr !== false) {
    items.push({
      id: 'load',
      label: '近期負荷變化',
      value: formatLoadRatio(pmc),
      sub: pmc.acwrLabel || '穩定追蹤',
    });
  } else {
    items.push({
      id: 'load',
      label: '最近負荷',
      value: pmc.primaryLoadSource === 'HR' ? `${pmc.latestTrimp || 0} AU` : `${pmc.latestSrpeLoad ?? '—'} AU`,
      sub: pmc.primaryLoadSource === 'HR' ? '手錶心率' : '主觀回報',
    });
  }

  return items;
}
