import { describe, expect, it } from 'vitest';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { METRICS_CATALOG } from '../../data/metricsCatalog';
import {
  calcBiomechanics,
  calcDewPointAndHeatAdjust,
  calcEfAndDecoupling,
  calcHrvSwc,
  calcKarvonenZones,
  calcMinettiGap,
  calcSubjectiveLoad,
  calcTanakaHrMax,
  calcTrimp,
  calcVdot,
  calcVdotZones,
  computeFullAthleteAnalytics,
  computeReadinessScore,
  evaluateReadinessSignals,
  parseExternalCsvActivities,
  simulatePmc,
} from '../metricsEngine';

describe('28 項運動科學高精度引擎與進階監控測試', () => {
  it('1. Banister TRIMP 男女分式公式精確計算', () => {
    // dHR = (165 - 50) / (200 - 50) = 115 / 150 = 0.766667
    const male = calcTrimp(60, 165, 50, 200, 'male');
    const female = calcTrimp(60, 165, 50, 200, 'female');

    const dHr = 115 / 150;
    expect(male).toBeCloseTo(60 * dHr * 0.64 * Math.exp(1.92 * dHr), 4);
    expect(female).toBeCloseTo(60 * dHr * 0.86 * Math.exp(1.67 * dHr), 4);
    expect(male).not.toBeCloseTo(female, 1);
  });

  it('2. PMC (CTL / ATL / TSB / ACWR) 連續時間指數衰減與紅燈閾值判讀', () => {
    const pmc = simulatePmc(
      [{ id: 't1', date: '2026-12-01', durationMin: 90, trimp: 220, cr10: 9 }],
      50,
      50
    );
    const k42 = 1 - Math.exp(-1 / 42);
    const k7 = 1 - Math.exp(-1 / 7);
    const expectedCtl = Number((50 + (220 - 50) * k42).toFixed(1));
    const expectedAtl = Number((50 + (220 - 50) * k7).toFixed(1));

    expect(pmc.ctl).toBe(expectedCtl);
    expect(pmc.atl).toBe(expectedAtl);
    expect(pmc.tsb).toBeCloseTo(expectedCtl - expectedAtl, 1);
    expect(pmc.acwr).toBeGreaterThan(1.3);
  });

  it('3. 有氧效率 EF 與心率漂移解耦率 Pa:Hr %', () => {
    const stable = calcEfAndDecoupling(240, 150, 242, 152);
    expect(stable.overallEf).toBeGreaterThan(1.6);
    expect(stable.paHrPct).toBeLessThan(3.5);
    expect(stable.status).toBe('green');

    const highDrift = calcEfAndDecoupling(240, 148, 255, 162);
    expect(highDrift.paHrPct).toBeGreaterThan(5.0);
    expect(highDrift.status).toBe('red');
  });

  it('4. Minetti (2002) 五次多項式 GAP 坡度等效配速校準', () => {
    const flat = calcMinettiGap(240, 0);
    expect(flat.costFactor).toBe(1);
    expect(flat.gapSecPerKm).toBe(240);

    // +10% 坡跑 6:00/km (360s/km) -> C_r(0.1) ≈ 5.9689 -> 係數 ≈ 1.658 -> GAP ≈ 217.1s (3:37.1/km)
    const up10 = calcMinettiGap(360, 10);
    expect(up10.costFactor).toBeCloseTo(1.658, 2);
    expect(up10.gapSecPerKm).toBeCloseTo(217.1, 0);

    const down10 = calcMinettiGap(240, -10);
    expect(down10.costFactor).toBeLessThan(1);
    expect(down10.gapSecPerKm).toBeGreaterThan(240);
  });

  it('5. Magnus 露點溫度與台灣濕熱配速折減計算', () => {
    const cool = calcDewPointAndHeatAdjust(14, 55, 220);
    expect(cool.dewPointC).toBeLessThan(10);
    expect(cool.slowdownPct).toBe(0);
    expect(cool.status).toBe('green');

    const humidHot = calcDewPointAndHeatAdjust(31, 82, 220);
    expect(humidHot.dewPointC).toBeGreaterThan(26);
    expect(humidHot.slowdownPct).toBeGreaterThanOrEqual(5);
    expect(humidHot.status).toBe('red');
  });

  it('6. Tanaka HRmax、Karvonen 五區心率與晨間 HRV 個人化寬容通道（滿 7 筆自動轉個人平均）', () => {
    const hrMax = calcTanakaHrMax(20);
    expect(hrMax).toBe(194);

    const karv = calcKarvonenZones(194, 44);
    expect(karv.hrr).toBe(150);
    expect(karv.zones).toHaveLength(5);
    expect(karv.zones[1].low).toBe(Math.round(44 + 150 * 0.59));

    // v4.2：未滿 14 筆實測時不使用任何預設基線，一律「建立中」、不發燈號
    const hrvNoBaseline = calcHrvSwc({ todayRmssd: 62, todayRhr: 51 }, 45, [], { todayKey: '2026-11-30' });
    expect(hrvNoBaseline.hrvStatus).toBe('pending');
    expect(hrvNoBaseline.swcLow).toBeNull();
    expect(hrvNoBaseline.rhrStatus).toBe('red'); // 實測 RHR 基線 45，今日 51 => +6

    // RHR 無實測基線且晨測不足 7 筆：不判讀
    const rhrPending = calcHrvSwc({ todayRhr: 70 }, null, [], { todayKey: '2026-11-30' });
    expect(rhrPending.rhrStatus).toBe('pending');
    expect(rhrPending.rhrDelta).toBeNull();

    // 滿 14 筆：以 ln(rMSSD) 建立個人範圍；7 日平均落在範圍內 => 綠燈
    const steady = Array.from({ length: 20 }, (_, i) => ({
      date: `2026-11-${String(i + 1).padStart(2, '0')}`,
      hrv_ms: [98, 100, 102, 99, 101][i % 5],
    }));
    const personalBand = calcHrvSwc({}, 48, steady, { todayKey: '2026-11-20' });
    expect(personalBand.baselineReady).toBe(true);
    expect(personalBand.mean60).toBeCloseTo(100, 0);
    expect(personalBand.swcLow).toBeLessThan(100);
    expect(personalBand.swcHigh).toBeGreaterThan(100);
    expect(personalBand.hrvStatus).toBe('green');

    // 最近 7 天整體下滑 => 7 日平均低於範圍，單日波動不會單獨觸發
    const dipping = steady.map((r, i) => (i >= 14 ? { ...r, hrv_ms: 80 } : r));
    const dip = calcHrvSwc({}, 48, dipping, { todayKey: '2026-11-20' });
    expect(['amber', 'red']).toContain(dip.hrvStatus);

    const singleDip = steady.map((r, i) => (i === 19 ? { ...r, hrv_ms: 80 } : r));
    expect(calcHrvSwc({}, 48, singleDip, { todayKey: '2026-11-20' }).hrvStatus).toBe('green');
  });

  it('7. Morin (2005) 正弦波下肢彈簧剛度 k_leg 與跑步生物力學', () => {
    const bio = calcBiomechanics(
      {
        paceSecPerKm: 190,
        cadenceSpm: 188,
        gctMs: 188,
        gctBalanceLeftPct: 50.1,
        voCm: 8.1,
        powerW: 340,
        strydLssOverride: null,
      },
      62,
      176,
      350
    );

    expect(bio.strideM).toBeGreaterThan(1.6);
    expect(bio.vrPct).toBeLessThan(6.5);
    expect(bio.kLegKnM).toBeGreaterThan(8);
    expect(bio.kLegKnM).toBeLessThan(18);
    expect(bio.wPerKg).toBeCloseTo(340 / 62, 2);
    expect(bio.pctCp).toBeCloseTo((340 / 350) * 100, 1);
  });

  it('8. 主觀負荷 sRPE/DOMS、VDOT、0-100 準備度連動與 28 項百科綁定完整性', () => {
    const subj = calcSubjectiveLoad({
      borg: 17,
      cr10: 8,
      durationMin: 60,
      doms: 4,
      avgHr: 142,
    });
    expect(subj.srpeLoad).toBe(480);
    expect(subj.domsStatus).toBe('red');
    expect(subj.hrBorgMismatch).toBe(true);

    const vdot1500 = calcVdot(1500, 240);
    const vdotZones = calcVdotZones(vdot1500);
    expect(vdotZones.vdot).toBeGreaterThan(60);
    expect(vdotZones.tPaceText).toContain('/km');

    const evalRes = evaluateReadinessSignals({
      pmc: { acwr: 1.56, tsb: -28 },
      hrv: { hrvStatus: 'red', todayRmssd: 58, swcLow: 65, rhrStatus: 'green', rhrDelta: 1 },
      subjective: subj,
      sleep: { score: 62, hours: 5.5 },
      injuryStatus: [{ part: '阿基里斯腱', level: 'pain', note: '壓痛' }],
    });
    expect(evalRes.suggestedReadiness).toBe('fatigued');
    expect(evalRes.readinessScore).toBeLessThan(60);
    expect(evalRes.isAlert).toBe(true);
    expect(evalRes.alerts.length).toBeGreaterThanOrEqual(4);

    // 驗證嚴格 60 分警示線：61 分平穩不發紅燈警示，59 分才觸發紅燈警示
    // 100 - 15(RHR+5) - 8(ACWR 1.35) - 6(TSB -18) - 10(DOMS 3) = 61 分
    const score61 = computeReadinessScore(
      {
        pmc: { acwr: 1.35, tsb: -18 },
        hrv: { hasMeasuredHrv: true, todayRmssd: 75, swcLow: 70, halfWidth: 10, rhrDelta: 5 },
        subjective: { doms: 3 },
        sleepHours: 7.5,
      },
      { readinessAlert: 60, acwrDanger: 1.5, acwrWarning: 1.3 }
    );
    expect(score61.score).toBe(61);
    expect(score61.isAlert).toBe(false);
    expect(score61.suggestedReadiness).toBe('normal');

    // 100 - 20(HRV drop) - 6(RHR+3) - 15(TSB -28) = 59 分 (< 60 觸發紅燈警示)
    const score59 = computeReadinessScore(
      {
        pmc: { acwr: 1.1, tsb: -28 },
        hrv: {
          hasMeasuredHrv: true,
          hrvStatus: 'amber',
          rolling7d: 63.8,
          todayRmssd: 63.8,
          swcLow: 70,
          halfWidth: 10,
          rhrDelta: 3,
        },
        subjective: { doms: 2 },
        sleepHours: 7.5,
      },
      { readinessAlert: 60, acwrDanger: 1.5, acwrWarning: 1.3 }
    );
    expect(score59.score).toBe(59);
    expect(score59.isAlert).toBe(true);
    expect(score59.suggestedReadiness).toBe('fatigued');

    // 驗證原 28 項 + v3.0 擴充全數指標（共 50 項）皆具備完整即時數值、項目分色與燈號
    expect(METRICS_CATALOG.length).toBeGreaterThanOrEqual(48);
    for (const rawAth of DEFAULT_ATHLETES) {
      const full = computeFullAthleteAnalytics(rawAth);
      for (const item of METRICS_CATALOG) {
        expect(item.discipline).toBeTruthy();
        const live = item.getLive(full);
        expect(live.value).toBeTruthy();
        expect(['green', 'amber', 'red', 'pending']).toContain(live.status);
      }
    }
  });

  it('9. 外部 CSV 活動匯入解析器支援公尺轉公里與單雙腳步頻自動判別', () => {
    const csv = [
      'Date,Title,Distance,Moving_Time,Average_Heartrate,Cadence,Power',
      '2026-12-01,"6x1000m 閾值間歇",10400,3120,166,93,332',
      '2026-12-02,晨間恢復慢跑,7.5,38:30,139,178,248',
    ].join('\n');

    const rows = parseExternalCsvActivities(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].distanceKm).toBe(10.4);
    expect(rows[0].durationMin).toBe(52);
    expect(rows[0].cadenceSpm).toBe(186); // 93 * 2 自動轉雙腳步頻
    expect(rows[1].distanceKm).toBe(7.5);
    expect(rows[1].durationMin).toBe(39);
    expect(rows[1].cadenceSpm).toBe(178);
  });
});

describe('v4.2 試驗版：PMC 逐日衰減與建立期', () => {
  it('休息日也會衰減，且未滿 28 天標示建立期、不判讀負荷變化', () => {
    const logs = [{ id: 'a', date: '2026-12-01', durationMin: 60, cr10: 6 }];
    const sameDay = simulatePmc(logs, 0, 0, 55, 200, 'male', { endDate: '2026-12-01' });
    const tenDaysLater = simulatePmc(logs, 0, 0, 55, 200, 'male', { endDate: '2026-12-11' });
    expect(tenDaysLater.atl).toBeLessThan(sameDay.atl);
    expect(tenDaysLater.daysOfData).toBe(11);
    expect(tenDaysLater.buildingPhase).toBe(true);
    expect(tenDaysLater.acwrStatus).toBe('pending');
  });
});
