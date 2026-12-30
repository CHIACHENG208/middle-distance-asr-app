import {
  calcDropJumpRsi,
  calcHighJumpEfficiency,
  calcLongJumpEfficiency,
  calcLsiAndDirectionalAsym,
  calcRjt10_5,
  calcTripleJumpEfficiency,
  calcVerticalFV,
} from '../../engine/disciplines/jumpsMath';

// 欄位一律從空白開始：以前先填好範例數字，沒測直接按儲存就會存進假成績
export const EMPTY_SPECIALTY_FORM = {
  // 1. SJ F-V 兩點測驗
  fvLegM: '',
  fvStartM: '',
  fvH0Cm: '',
  fvExtKg: '',
  fvH1Cm: '',
  // 2. DJ RSI / ODH
  djTrials: [
    { boxHeightCm: 20, jumpCm: '', gctMs: '' },
    { boxHeightCm: 30, jumpCm: '', gctMs: '' },
    { boxHeightCm: 40, jumpCm: '', gctMs: '' },
    { boxHeightCm: 50, jumpCm: '', gctMs: '' },
  ],
  // 3. 10/5 RJT (格式：每行「跳高cm, 觸地ms」；第 0 跳自動捨棄)
  rjtRaw: '',
  rjtBaseline: '',
  // 4. LSI 單腳 3 跳平均
  lsiTolRaw: '',
  lsiSwlRaw: '',
  // 5. 專項轉換（跳遠 / 三級跳 / 跳高）
  convEvent: 'tj', // 'lj' | 'tj' | 'hj'
  ljDistM: '',
  ljT10Sec: '',
  ljBoardLossCm: '',
  tjHopM: '',
  tjStepM: '',
  tjJumpM: '',
  tjV10: '',
  hjBarM: '',
  hjCmjCm: '',
  hjAppCm: '',
};

function parseNumList(str) {
  return String(str || '')
    .split(/[,，/\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

/** 把填的數字換算成每一項測驗的結果，沒填或不合格的由各公式自己回報原因 */
export function evaluateSpecialtyForm(form, athlete, { fps, surface }) {
  // 深蹲跳兩點 F-V
  const fv = (() => {
    if (!athlete) return null;
    return calcVerticalFV({
      bodyWeightKg: athlete.weightKg,
      legLengthM: Number(form.fvLegM),
      startHeightM: Number(form.fvStartM),
      age: athlete.age || 15,
      protocol: 'SJ',
      equipment: { fps, surface, mode: fps >= 240 ? 'manual_240' : 'ai_60hz' },
      loads: [
        { extMassKg: 0, jumpHeightM: Number(form.fvH0Cm) / 100 },
        { extMassKg: Number(form.fvExtKg), jumpHeightM: Number(form.fvH1Cm) / 100 },
      ],
    });
  })();

  // 下落跳
  const dj = calcDropJumpRsi(
    form.djTrials
      .filter((t) => Number(t.jumpCm) > 0 && Number(t.gctMs) > 0)
      .map((t) => ({
        boxHeightCm: Number(t.boxHeightCm),
        jumpHeightM: Number(t.jumpCm) / 100,
        gctSec: Number(t.gctMs) / 1000,
      }))
  );

  // 10/5 連續跳
  const rjt = (() => {
    const jumps = String(form.rjtRaw || '')
      .split(/\r?\n/)
      .map((line) => line.split(/[,，/\s]+/).map(Number))
      .filter((arr) => arr.length >= 2 && arr[0] > 0 && arr[1] > 0)
      .map(([hCm, gctMs]) => ({ jumpHeightM: hCm / 100, gctSec: gctMs / 1000 }));
    return calcRjt10_5(jumps, Number(form.rjtBaseline) > 0 ? Number(form.rjtBaseline) : null);
  })();

  // 單腳左右對稱
  const lsi = calcLsiAndDirectionalAsym({
    tolTrials: parseNumList(form.lsiTolRaw),
    swlTrials: parseNumList(form.lsiSwlRaw),
    metricType: 'height',
    isJumpsAthlete: (athlete?.groupId || 'jumps') === 'jumps',
  });

  // 跳遠轉換
  const lj = calcLongJumpEfficiency({
    distanceM: Number(form.ljDistM),
    t11_1Sec: Number(form.ljT10Sec),
    mss: athlete?.mssValue > 0 ? 30 / Number(athlete.mssValue) : null,
    sex: athlete?.sex || 'male',
    boardLossM: Number(form.ljBoardLossCm) / 100,
    fps,
  });

  // 三級跳三段
  const tj = calcTripleJumpEfficiency({
    hopM: Number(form.tjHopM),
    stepM: Number(form.tjStepM),
    jumpM: Number(form.tjJumpM),
    v10: Number(form.tjV10) || null,
  });

  // 跳高助跑增益
  const hj = calcHighJumpEfficiency({
    barHeightM: Number(form.hjBarM),
    bodyHeightM: Number(athlete?.heightCm) > 0 ? Number(athlete.heightCm) / 100 : null,
    cmjM: Number(form.hjCmjCm) / 100,
    approachJumpM: Number(form.hjAppCm) / 100,
  });

  return { fv, dj, rjt, lsi, lj, tj, hj };
}

/** 目前這一項要存什麼；不能存時回傳 { error } */
export function diagnosisOf(mode, convEvent, results, today) {
  const specPatch = {};
  let testType = 'SJ_FV_2PT';
  let computed = {};

  if (mode === 'fv') {
    if (!results.fv?.valid) {
      return { error: results.fv?.reason || '器材或年齡不符合，不能做這項測驗' };
    }
    testType = 'SJ_FV_2PT';
    computed = results.fv;
    specPatch.fvPctOpt = results.fv.fvPctOpt;
    specPatch.fvProfile = results.fv.label;
  } else if (mode === 'dj') {
    if (!results.dj?.odhCm) {
      return { error: '請輸入至少一組有效下落跳數據 (GCT ≤ 250ms)' };
    }
    testType = 'DJ_RSI';
    computed = { odhCm: results.dj.odhCm, bestRsi: results.dj.bestRsi, warning: results.dj.warning };
    specPatch.djOdhCm = results.dj.odhCm;
    specPatch.djBestRsi = results.dj.bestRsi;
  } else if (mode === 'rjt') {
    if (!results.rjt?.valid) {
      return { error: results.rjt?.warning || '有效跳躍不足 5 跳' };
    }
    testType = 'RJT_10_5';
    computed = results.rjt;
    specPatch.rjtRsi = results.rjt.rjtRsi;
    if (results.rjt.pctChange != null && results.rjt.pctChange < 0) {
      specPatch.rjtDropPct = Math.abs(results.rjt.pctChange);
      specPatch.rjtMdcExceeded = results.rjt.isRealChange;
    }
  } else if (mode === 'lsi') {
    if (!results.lsi?.valid) {
      return { error: results.lsi?.warning || '每腳請輸入 3 跳高度' };
    }
    testType = 'LSI';
    computed = results.lsi;
    specPatch.lsiPct = results.lsi.lsiPct;
    specPatch.asymDirPct = results.lsi.asymDirPct;
  } else if (mode === 'conv') {
    if (convEvent === 'lj') {
      if (!results.lj?.valid) {
        return { error: results.lj?.warning || '跳遠參數未通過驗證' };
      }
      testType = 'LJ_EFF';
      computed = results.lj;
      specPatch.ljV10 = results.lj.v10;
      specPatch.ljEfficiency = results.lj.eLj;
    } else if (convEvent === 'tj') {
      if (!results.tj?.valid) {
        return { error: '請輸入有效的三級跳三段距離' };
      }
      testType = 'TJ_EFF';
      computed = results.tj;
      specPatch.tjHopPct = results.tj.pHop;
      specPatch.tjStepPct = results.tj.pStep;
      specPatch.tjJumpPct = results.tj.pJump;
      specPatch.tjTotalM = results.tj.totalM;
      specPatch.tjMeasuredAt = today;
    } else {
      if (!results.hj?.valid) {
        return { error: '請輸入有效的跳高數據' };
      }
      testType = 'HJ_EFF';
      computed = results.hj;
      specPatch.hjApproachGainPct = results.hj.approachGainPct;
    }
  }
  return { testType, computed, specPatch };
}
