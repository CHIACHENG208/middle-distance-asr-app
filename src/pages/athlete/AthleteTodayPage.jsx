import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  HeartPulse,
  Moon,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  TrendingUp,
  Watch,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  getBlockCategoryLabel,
} from '../../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { getTodayDayKey } from '../../utils/weeklyAssigner';
import { useApp } from '../../contexts/AppContext';

export default function AthleteTodayPage() {
  const {
    currentAthlete,
    fullPhysiology,
    weeklyPlan,
    workouts,
    appConfig,
    syncAthleteGarmin,
    syncingAthleteId,
    openSyncAuditDrawer,
    handleInlineUpdateAthlete,
    toggleSessionCompleted,
    isSessionCompleted,
    showToast,
  } = useApp();

  const navigate = useNavigate();
  const [showBindForm, setShowBindForm] = useState(false);
  const [icuId, setIcuId] = useState(currentAthlete?.intervalsAthleteId || '');
  const [icuKey, setIcuKey] = useState(currentAthlete?.intervalsApiKey || '');

  const ui = appConfig.athlete_ui;
  const thresholds = appConfig.thresholds;
  const { pmc, hrv, heat, readinessEval } = fullPhysiology;

  const todayKey = useMemo(() => getTodayDayKey(), []);
  const todayMeta = DAYS_OF_WEEK.find((d) => d.key === todayKey) || DAYS_OF_WEEK[0];
  const todayPlan = useMemo(
    () => weeklyPlan.days.find((d) => d.dayKey === todayKey) || weeklyPlan.days[0],
    [weeklyPlan, todayKey]
  );

  const workoutMap = useMemo(
    () => new Map(workouts.map((w) => [w.id, w])),
    [workouts]
  );

  const isBound = Boolean(currentAthlete?.intervalsApiKey);
  const isSyncing = syncingAthleteId === currentAthlete?.id;

  const handleSaveBind = (e) => {
    e.preventDefault();
    if (!icuKey.trim()) return;
    handleInlineUpdateAthlete({
      ...currentAthlete,
      intervalsAthleteId: icuId.trim() || '0',
      intervalsApiKey: icuKey.trim(),
    });
    setShowBindForm(false);
    showToast('已儲存 Intervals.icu 綁定設定，現在可一鍵同步手錶');
  };

  // 近 14 日 PMC 圖表數據
  const chartLogs = pmc.history.slice(-14);
  const maxPmcAxis = Math.max(
    80,
    ...chartLogs.map((d) => Math.max(d.ctl, d.atl, (d.trimp || 0) / 1.8))
  );

  // HRV SWC 視覺軌道比例換算
  const swcMin = Math.max(20, hrv.mean60 - 2.2 * hrv.sd60);
  const swcMax = hrv.mean60 + 2.2 * hrv.sd60;
  const toSwcPct = (val) =>
    Math.max(2, Math.min(98, ((val - swcMin) / Math.max(1, swcMax - swcMin)) * 100));

  // ACWR 視覺儀表條（0.4 ~ 1.8 區間）
  const acwrMin = 0.4;
  const acwrMax = 1.8;
  const toAcwrPct = (val) =>
    Math.max(2, Math.min(98, ((val - acwrMin) / (acwrMax - acwrMin)) * 100));

  return (
    <div className="space-y-4">
      {/* ============================================================
          【第 1 順位】今日指派課表（熱身 ＋ 主課表 ＋ 個人配速換算）
         ============================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-extrabold text-slate-900">
              今日指派課表（{todayMeta.label}）
            </h1>
            <p className="text-[11px] text-slate-500">
              {weeklyPlan.title} · 已自動換算本人目標配速
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/athlete/checkin')}
            className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            練後回報
          </button>
        </div>

        {todayPlan.sessionCount === 0 || todayPlan.sessions.length === 0 ? (
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
            <div className="text-sm font-extrabold text-slate-800">今日安排為休息恢復日</div>
            <div className="text-xs text-slate-500">
              {todayPlan.restNote || '請注重睡眠、補水與伸展放鬆'}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {todayPlan.sessions.map((slot) => {
              const done = isSessionCompleted(currentAthlete.id, todayKey, slot.id);
              return (
                <div
                  key={slot.id}
                  className={`rounded-xl border p-3.5 space-y-2.5 transition ${
                    done
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded bg-slate-900 text-white">
                      {slot.periodLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSessionCompleted(currentAthlete.id, todayKey, slot.id)}
                      className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-lg text-xs font-bold border transition ${
                        done
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {done ? '已完成' : '標記完成'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(slot.blocks || []).map((blk) => {
                      const catLabel = getBlockCategoryLabel(blk);
                      const workout = blk.mode === 'workout' ? workoutMap.get(blk.workoutId) : null;
                      const rx = workout
                        ? calculateWorkoutPrescription(
                            currentAthlete,
                            workout,
                            blk.readiness || 'normal'
                          )
                        : null;

                      return (
                        <div
                          key={blk.id}
                          className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-800">
                              {catLabel}
                            </span>
                            {rx && (
                              <span className="text-[11px] font-bold text-blue-700 tabular-nums">
                                {rx.primarySegment.isNonPaceMode
                                  ? rx.primarySegment.formulaText
                                  : `400m ${rx.primarySegment.t400Text}`}
                              </span>
                            )}
                          </div>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                            {workout ? workout.name : blk.customTitle || '自訂訓練項目'}
                          </div>
                          {rx ? (
                            <div className="text-[11px] text-slate-600 tabular-nums space-y-1">
                              <div>結構：{rx.structureInfo.display}</div>
                              {!rx.primarySegment.isNonPaceMode && (
                                <div>
                                  200m {rx.primarySegment.t200Text}｜400m{' '}
                                  <strong className="text-blue-700">
                                    {rx.primarySegment.t400Text}
                                  </strong>
                                  ｜每公里 {rx.primarySegment.kmText}
                                </div>
                              )}
                              {rx.segments.some(
                                (s) => Array.isArray(s.exercises) && s.exercises.length > 0
                              ) && (
                                <ul className="pt-1 space-y-0.5 text-slate-700">
                                  {rx.segments
                                    .flatMap((s) => s.exercises || [])
                                    .map((ex, eIdx) => (
                                      <li key={eIdx}>• {ex}</li>
                                    ))}
                                </ul>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {blk.distanceM > 0 ? `${(blk.distanceM / 1000).toFixed(1)} km` : ''}
                              {blk.durationMin > 0 ? ` · 約 ${blk.durationMin} 分鐘` : ''}
                            </div>
                          )}
                          {blk.note && (
                            <div className="text-[11px] text-amber-800 bg-amber-50 px-2 py-1 rounded">
                              注意：{blk.note}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ============================================================
          【第 2 順位】可視化趨勢圖表（雙欄響應式：PMC 走勢 ＋ HRV/ACWR 儀表）
         ============================================================ */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* 圖表 A：近 14 日 PMC 體能 (CTL) / 疲勞 (ATL) / TRIMP 走勢圖 */}
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
                近 14 日體能與疲勞趨勢 (PMC)
              </h2>
            </div>
            <Link
              to="/athlete/analytics"
              className="inline-flex items-center gap-0.5 text-[11px] font-bold text-blue-600 hover:underline"
            >
              完整分析
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {chartLogs.length === 0 ? (
            <div className="h-36 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-xs text-slate-500">
              尚無歷史訓練紀錄，完成第一次回報後自動繪製趨勢
            </div>
          ) : (
            <div className="space-y-2">
              <svg viewBox="0 0 320 132" className="w-full h-36 select-none">
                {[0, 0.5, 1].map((r, idx) => {
                  const y = 108 - r * 88;
                  return (
                    <g key={idx}>
                      <line
                        x1="28"
                        y1={y}
                        x2="310"
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray={idx === 0 ? undefined : '3 3'}
                      />
                      <text
                        x="24"
                        y={y + 3}
                        textAnchor="end"
                        className="fill-slate-400 text-[9px] font-semibold"
                      >
                        {Math.round(maxPmcAxis * r)}
                      </text>
                    </g>
                  );
                })}

                {/* 單日 TRIMP 柱狀底圖 */}
                {chartLogs.map((d, idx) => {
                  const step = 282 / Math.max(1, chartLogs.length);
                  const cx = 28 + step * idx + step / 2;
                  const barW = Math.min(12, step * 0.55);
                  const h = Math.min(86, ((d.trimp || 0) / 1.8 / maxPmcAxis) * 88);
                  return (
                    <g key={d.id || idx}>
                      <rect
                        x={cx - barW / 2}
                        y={108 - h}
                        width={barW}
                        height={Math.max(1, h)}
                        rx="2"
                        fill="#e2e8f0"
                      />
                      {(idx === 0 || idx === chartLogs.length - 1 || idx % 3 === 0) && (
                        <text
                          x={cx}
                          y="123"
                          textAnchor="middle"
                          className="fill-slate-400 text-[8px] font-semibold"
                        >
                          {String(d.date || '').slice(5)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* CTL 長期體能折線 */}
                {chartLogs.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.2"
                    points={chartLogs
                      .map((d, idx) => {
                        const step = 282 / chartLogs.length;
                        const cx = 28 + step * idx + step / 2;
                        const cy = 108 - (d.ctl / maxPmcAxis) * 88;
                        return `${cx},${cy}`;
                      })
                      .join(' ')}
                  />
                )}

                {/* ATL 短期疲勞折線 */}
                {chartLogs.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#e11d48"
                    strokeWidth="2"
                    strokeDasharray="4 2"
                    points={chartLogs
                      .map((d, idx) => {
                        const step = 282 / chartLogs.length;
                        const cx = 28 + step * idx + step / 2;
                        const cy = 108 - (d.atl / maxPmcAxis) * 88;
                        return `${cx},${cy}`;
                      })
                      .join(' ')}
                  />
                )}
              </svg>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-blue-700">
                    <span className="w-3 h-0.5 bg-blue-600" />
                    CTL {pmc.ctl}
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-700">
                    <span className="w-3 h-0.5 bg-rose-600" />
                    ATL {pmc.atl}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />
                    TRIMP
                  </span>
                </div>
                <span className="text-slate-600">
                  TSB {pmc.tsb >= 0 ? '+' : ''}
                  {pmc.tsb}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 圖表 B：晨間 HRV (SWC 常模通道) 與 ACWR 視覺儀表條 */}
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 flex flex-col justify-between space-y-4 tabular-nums">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
              恢復通道與負荷平衡儀表
            </h2>
            <span className="text-[11px] text-slate-500">即時常模對照</span>
          </div>

          <div className="space-y-4">
            {/* HRV SWC 軌道條 */}
            {ui.show_hrv && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1">
                    <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                    晨間 HRV (SWC 常模)
                  </span>
                  <span
                    className={`font-extrabold ${
                      hrv.hrvStatus === 'red' ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {hrv.todayRmssd} ms
                  </span>
                </div>
                <div className="relative h-5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                  {/* SWC 理想通道色帶 */}
                  <div
                    style={{
                      left: `${toSwcPct(hrv.swcLow)}%`,
                      width: `${Math.max(8, toSwcPct(hrv.swcHigh) - toSwcPct(hrv.swcLow))}%`,
                    }}
                    className="absolute top-0 bottom-0 bg-emerald-200/90 border-x border-emerald-400"
                    title={`個人 SWC 基準通道：${hrv.swcLow}–${hrv.swcHigh} ms`}
                  />
                  {/* 今日 HRV 標記點 */}
                  <div
                    style={{ left: `${toSwcPct(hrv.todayRmssd)}%` }}
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow ${
                      hrv.hrvStatus === 'red' ? 'bg-rose-600' : 'bg-slate-900'
                    }`}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>低於下限 ({hrv.swcLow})</span>
                  <span className="font-bold text-emerald-700">
                    常模 {hrv.swcLow}–{hrv.swcHigh} ms
                  </span>
                  <span>高於上限 ({hrv.swcHigh})</span>
                </div>
              </div>
            )}

            {/* ACWR 急慢負荷比視覺色階儀表 */}
            {ui.show_acwr && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">急慢負荷比 (ACWR)</span>
                  <span
                    className={`font-extrabold ${
                      pmc.acwr > thresholds.acwr_danger
                        ? 'text-rose-600'
                        : pmc.acwr > thresholds.acwr_warning
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {pmc.acwr.toFixed(2)}
                  </span>
                </div>
                <div className="relative h-5 rounded-full overflow-hidden flex border border-slate-200">
                  <div
                    style={{ width: `${toAcwrPct(0.8)}%` }}
                    className="bg-slate-200"
                    title="低負荷減量區 (<0.80)"
                  />
                  <div
                    style={{ width: `${toAcwrPct(thresholds.acwr_warning) - toAcwrPct(0.8)}%` }}
                    className="bg-emerald-300"
                    title={`安全推進區 (0.80–${thresholds.acwr_warning})`}
                  />
                  <div
                    style={{
                      width: `${
                        toAcwrPct(thresholds.acwr_danger) - toAcwrPct(thresholds.acwr_warning)
                      }%`,
                    }}
                    className="bg-amber-300"
                    title={`警戒區 (${thresholds.acwr_warning}–${thresholds.acwr_danger})`}
                  />
                  <div className="flex-1 bg-rose-300" title={`高風險區 (>${thresholds.acwr_danger})`} />

                  {/* 指標針 */}
                  <div
                    style={{ left: `${toAcwrPct(pmc.acwr)}%` }}
                    className="absolute top-0 bottom-0 w-1 -translate-x-1/2 bg-slate-950 shadow"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>0.80 安全</span>
                  <span>警戒 {thresholds.acwr_warning}</span>
                  <span>危險 {thresholds.acwr_danger}</span>
                </div>
              </div>
            )}

            {!ui.show_hrv && !ui.show_acwr && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">
                目前由教練設定隱藏 HRV／ACWR 數值，請專注完成今日課表配速與練後主觀回報。
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============================================================
          【第 3 順位】今日訓練準備度與生理摘要（60分以下才觸發紅燈警示）
         ============================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div
          className={`p-4 flex items-center gap-3.5 ${
            readinessEval.isAlert
              ? 'bg-rose-50 border-b border-rose-200'
              : readinessEval.verdictStatus === 'normal'
                ? 'bg-blue-50/70 border-b border-blue-200'
                : 'bg-emerald-50/80 border-b border-emerald-200'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center text-white font-extrabold tabular-nums shrink-0 shadow-sm ${
              readinessEval.isAlert
                ? 'bg-rose-600'
                : readinessEval.verdictStatus === 'normal'
                  ? 'bg-blue-600'
                  : 'bg-emerald-600'
            }`}
          >
            <span className="text-xl leading-none">{readinessEval.readinessScore}</span>
            <span className="text-[10px] opacity-90 mt-0.5">/ 100</span>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500">
              今日訓練準備度綜合摘要（低於 {readinessEval.alertLine ?? 60} 分啟動減量警示）
            </div>
            <div className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
              {readinessEval.verdictLabel}
            </div>
            <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
              體能基準 CTL {pmc.ctl}｜疲勞平衡 TSB {pmc.tsb >= 0 ? '+' : ''}
              {pmc.tsb}｜DOMS {fullPhysiology.subjective.doms}/5
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-100 text-xs tabular-nums">
          {ui.show_acwr && (
            <div className="p-3">
              <div className="text-slate-500 font-semibold">ACWR 負荷比</div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {pmc.acwr.toFixed(2)}
              </div>
              <div className="text-[10px] text-slate-500">{pmc.acwrLabel}</div>
            </div>
          )}

          {ui.show_hrv && (
            <div className="p-3">
              <div className="text-slate-500 font-semibold flex items-center gap-1">
                <HeartPulse className="w-3 h-3 text-rose-500" />
                晨間 HRV
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}
              </div>
              <div className="text-[10px] text-slate-500">
                通道 {hrv.swcLow}–{hrv.swcHigh} ms
              </div>
            </div>
          )}

          {ui.show_sleep && (
            <div className="p-3">
              <div className="text-slate-500 font-semibold flex items-center gap-1">
                <Moon className="w-3 h-3 text-indigo-500" />
                昨晚睡眠
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {currentAthlete.sleep?.hours ? `${currentAthlete.sleep.hours} hr` : '待同步'}
              </div>
              <div className="text-[10px] text-slate-500">
                {currentAthlete.sleep?.score ? `品質 ${currentAthlete.sleep.score} 分` : '尚未回報'}
              </div>
            </div>
          )}

          {ui.show_trimp && (
            <div className="p-3">
              <div className="text-slate-500 font-semibold flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-500" />
                最近 TRIMP
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {pmc.latestTrimp} AU
              </div>
              <div className="text-[10px] text-slate-500">心率加權負荷</div>
            </div>
          )}
        </div>

        {/* 濕熱露點提醒 */}
        {heat.dewPointC >= thresholds.dew_point_alert && (
          <div className="px-4 py-2.5 bg-amber-50/90 border-t border-amber-200 flex items-center gap-2 text-xs text-amber-950 font-semibold">
            <Thermometer className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              環境露點 {heat.dewPointC}°C（超過警戒 {thresholds.dew_point_alert}°C）：{heat.label}
            </span>
          </div>
        )}

        {/* 準備度低於警示線（<60分）才顯示紅色警示；60–79分僅中性列示留意事項 */}
        {readinessEval.alerts.length > 0 && (
          <div
            className={`px-4 py-3 border-t space-y-1 ${
              readinessEval.isAlert
                ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {readinessEval.alerts.map((al, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-xs font-semibold">
                {readinessEval.isAlert ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                )}
                <span>{al.message}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ============================================================
          【第 4 順位】Garmin 手錶數據同步（精簡單行工具列置底＋檢核報告）
         ============================================================ */}
      {ui.allow_self_sync !== false && (
        <section className="rounded-xl bg-white border border-slate-200 shadow-sm px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <Watch className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="font-extrabold text-slate-900">Garmin 手錶同步</span>
              <span className="text-[11px] text-slate-500">
                {isBound
                  ? currentAthlete.lastGarminSyncAt
                    ? `上次：${currentAthlete.lastGarminSyncAt.slice(5, 16).replace('T', ' ')}`
                    : `已綁定 (${currentAthlete.intervalsAthleteId || '自動解析'})`
                  : '尚未綁定 Intervals.icu'}
              </span>
            </div>

            {isBound ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openSyncAuditDrawer(currentAthlete.id)}
                  className="px-2.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                >
                  檢核報告
                </button>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => syncAthleteGarmin(currentAthlete.id)}
                  className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? '同步中...' : '立即同步'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowBindForm((v) => !v)}
                className="px-3 h-8 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                {showBindForm ? '收合' : '綁定手錶'}
              </button>
            )}
          </div>

          {showBindForm && (
            <form onSubmit={handleSaveBind} className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <p className="text-[11px] text-slate-500">
                於 Intervals.icu 連結 Garmin Connect 後，至 Settings → Developer Settings 複製 API Key（Athlete ID 選填，留空會自動帶入本人帳號）：
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={icuId}
                  onChange={(e) => setIcuId(e.target.value)}
                  placeholder="Athlete ID (選填，如 i123456)"
                  className="h-9 px-3 rounded-lg border border-slate-300 font-mono outline-none focus:border-blue-500"
                />
                <input
                  type="password"
                  required
                  value={icuKey}
                  onChange={(e) => setIcuKey(e.target.value)}
                  placeholder="API Key"
                  className="h-9 px-3 rounded-lg border border-slate-300 font-mono outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700"
                >
                  儲存綁定
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
