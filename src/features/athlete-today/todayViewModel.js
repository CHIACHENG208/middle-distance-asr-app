import { formatLoadRatio } from '../../engine/core/loadUnification';
import { formatHrvBand, formatHrvLatest } from '../../engine/core/hrvMonitor';

// E1：選手端用語（同一個行動建議，換成選手看得懂、不帶懲罰感的說法）
const ATHLETE_ACTION_COPY = {
  refer: { tone: 'track', headline: '今天先暫停跑跳', detail: '你說有地方痛。先休息，直接跟教練或防護員說。' },
  modify: { tone: 'sand', headline: '今天換個練法', detail: '避開會痛的地方，照教練給的練法練。' },
  reduce: { tone: 'sand', headline: '這幾天比較硬，今天練少一點', detail: '主課少練一點，多喝水、早點睡。' },
  watch: { tone: 'ink', headline: '照課表練', detail: '練的時候身體不對勁就停下來，跟教練說。' },
  checkin: { tone: 'ink', headline: '先花 20 秒回報', detail: '回報後教練才能幫你調整今天的課表。', isReportPrompt: true },
  normal: { tone: 'turf', headline: '狀態不錯，照課表練', detail: '照今天的秒數和重量練。' },
};

export function describePacingTone(fullPhysiology) {
  const da = fullPhysiology?.dailyAction;
  if (da && ATHLETE_ACTION_COPY[da.action]) {
    const copy = ATHLETE_ACTION_COPY[da.action];
    // 課表真的要改才說原因；照常練的日子只給教練看，選手看了只會擔心
    const why = ['refer', 'modify', 'reduce'].includes(da.action) && da.reasons?.[0] ? String(da.reasons[0]).replace(/（[^（）]*）$/, '') : '';
    return { ...copy, why };
  }
  const evalObj = fullPhysiology?.readinessEval || {};
  const score = Number(evalObj.readinessScore);

  if (evalObj.isHardOverride) {
    return {
      tone: 'track',
      headline: '今天先暫停跑跳',
      detail: '你說有地方痛。先休息，直接跟教練說。',
    };
  }
  if (evalObj.isAlert || (Number.isFinite(score) && score < 60)) {
    return {
      tone: 'sand',
      headline: '這幾天比較硬，今天放輕鬆',
      detail: '照減量的課表練，多喝水、多伸展。',
    };
  }
  if (Number.isFinite(score) && score >= 80) {
    return {
      tone: 'turf',
      headline: '狀態不錯，照課表練',
      detail: '照今天的秒數和重量練。',
    };
  }
  return {
    tone: 'ink',
    headline: '照課表練',
    detail: '練完記得填回報。',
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

/** 只說多還是少，數字的細節在「我的紀錄」 */
function loadWord(pmc) {
  if (formatLoadRatio(pmc) === '—') return '紀錄還不夠';
  if (pmc.acwr < 0.8) return '比平常少';
  if (pmc.acwr <= 1.3) return '和平常差不多';
  return pmc.acwr <= 1.5 ? '比平常多' : '突然加太多';
}

const HOOPER_WORD = { green: '不錯', amber: '有點累', red: '很累' };

export function summarizeAthleteStatus(athlete, fullPhysiology, ui = {}) {
  const pmc = fullPhysiology?.pmc || {};
  const hooper = fullPhysiology?.hooper || {};
  const hrv = fullPhysiology?.hrv || {};
  const items = [];

  if (ui.show_sleep !== false) {
    items.push({
      id: 'sleep',
      label: '昨晚睡眠',
      value: athlete?.sleep?.hours ? `${athlete.sleep.hours} 小時` : '還沒填',
      empty: !athlete?.sleep?.hours,
      sub: athlete?.sleep?.score
        ? `${athlete.sleep.score} 分`
        : hooper.hasData
          ? `自評 ${hooper.sleep ?? "—"}/5`
          : '填回報時一起填',
    });
  }

  if (fullPhysiology?.hasWearableData && ui.show_hrv !== false && hrv.hasMeasuredHrv !== false) {
    items.push({
      id: 'recovery',
      label: '早上 HRV',
      value: formatHrvLatest(hrv),
      sub: hrv.baselineReady ? `正常 ${formatHrvBand(hrv)}` : `平常值${formatHrvBand(hrv)}`,
    });
  } else {
    items.push({
      id: 'recovery',
      label: '身體恢復',
      value: hooper.hasData ? HOOPER_WORD[hooper.status] || '填好了' : '還沒填',
      empty: !hooper.hasData,
      sub: hooper.hasData ? '' : '填回報就會有',
    });
  }

  if (ui.show_acwr !== false) {
    items.push({
      id: 'load',
      label: '最近練的量',
      value: loadWord(pmc),
      sub: '',
      empty: formatLoadRatio(pmc) === '—',
    });
  } else {
    items.push({
      id: 'load',
      label: '上次練的量',
      value: pmc.primaryLoadSource === 'HR' ? `${pmc.latestTrimp || 0} AU` : `${pmc.latestSrpeLoad ?? '—'} AU`,
      empty: !(Number(pmc.primaryLoadSource === 'HR' ? pmc.latestTrimp : pmc.latestSrpeLoad) > 0),
      sub: pmc.primaryLoadSource === 'HR' ? '手錶' : '自己回報',
    });
  }

  return items;
}
