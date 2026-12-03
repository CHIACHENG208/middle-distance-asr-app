import React, { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Footprints,
  HeartPulse,
  Plus,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  calcDewPointAndHeatAdjust,
  calcMinettiGap,
  calcVdot,
  calcVdotZones,
  computeFullAthleteAnalytics,
  parseExternalCsvActivities,
} from '../engine/metricsEngine';
import { fmtPaceKm, formatSecForInput, parseTimeToSec } from '../engine/physiology';

const STATUS_DOT = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-rose-500',
};

const STATUS_PILL = {
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  red: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function MetricsDashboard({
  athlete,
  masMetrics,
  thresholds,
  readOnlyCoachFields = false,
  onUpdateAthlete,
  onApplyFatigued,
  onSyncGarmin,
  isSyncing = false,
  showToast,
}) {
  const analytics = computeFullAthleteAnalytics(athlete, { thresholds });
  const { pmc, hrv, karvonen, ef, heat, biomechanics, subjective, vdot, readinessEval } =
    analytics;

  // 子分頁：'pmc' | 'dynamics' | 'gear' | 'toolbox'
  const [subTab, setSubTab] = useState('pmc');

  // 新增單筆訓練紀錄狀態
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logSource, setLogSource] = useState('Garmin');
  const [logShoeId, setLogShoeId] = useState(analytics.athlete.gear?.[0]?.id || '');
  const [logNote, setLogNote] = useState('專項間歇 / 有氧訓練');
  const [logDistKm, setLogDistKm] = useState(8.5);
  const [logDur, setLogDur] = useState(45);
  const [logAvgHr, setLogAvgHr] = useState(156);
  const [logMaxHr, setLogMaxHr] = useState(178);
  const [logTempC, setLogTempC] = useState(22.5);
  const [logCr10, setLogCr10] = useState(6);
  const [logBorg, setLogBorg] = useState(15);
  const [logDoms, setLogDoms] = useState(subjective.doms);

  // 新增跑鞋狀態
  const [newShoeName, setNewShoeName] = useState('');
  const [newShoeType, setNewShoeType] = useState('trainer');
  const [newShoeMaxKm, setNewShoeMaxKm] = useState(700);

  // 新增傷病部位狀態
  const [newPartName, setNewPartName] = useState('');

  // 工具箱：溫濕度配速折減基準配速 & VDOT 來源
  const [heatTestPaceRaw, setHeatTestPaceRaw] = useState('3:40');
  const [vdotSource, setVdotSource] = useState('1500m');

  const csvInputRef = useRef(null);

  const updateField = (patch) => {
    onUpdateAthlete({
      ...analytics.athlete,
      ...patch,
    });
  };

  const handleAddDailyLog = (e) => {
    e.preventDefault();
    const distNum = Number(logDistKm) || 0;
    const newEntry = {
      id: `log-${Date.now()}`,
      date: logDate,
      source: logSource,
      shoeId: logShoeId || undefined,
      note: logNote.trim() || '日常訓練',
      distanceKm: distNum > 0 ? distNum : undefined,
      durationMin: Number(logDur) || 0,
      avgHr: Number(logAvgHr) || 0,
      maxHr: Number(logMaxHr) || undefined,
      tempC: Number.isFinite(Number(logTempC)) ? Number(logTempC) : undefined,
      cr10: Number(logCr10) || 0,
      borg: Number(logBorg) || 12,
      doms: Number(logDoms) || 1,
    };

    // 若選取跑鞋，自動累加該雙鞋里程
    const updatedGear = (analytics.athlete.gear || []).map((g) =>
      g.id === logShoeId && distNum > 0
        ? { ...g, distanceKm: Number((g.distanceKm + distNum).toFixed(1)) }
        : g
    );

    updateField({
      trainingLog: [...analytics.athlete.trainingLog, newEntry],
      gear: updatedGear,
      subjective: {
        borg: newEntry.borg,
        cr10: newEntry.cr10,
        durationMin: newEntry.durationMin,
        doms: newEntry.doms,
        avgHr: newEntry.avgHr,
      },
    });
    showToast?.('已新增訓練紀錄並更新 PMC 與跑鞋里程');
  };

  const handleDeleteLog = (id) => {
    updateField({
      trainingLog: analytics.athlete.trainingLog.filter((item) => item.id !== id),
    });
  };

  const handleInspectActivityDynamics = (row) => {
    const distM = (Number(row.distanceKm) || 0) * 1000;
    const durSec = (Number(row.durationMin) || 0) * 60;
    const estPaceSec =
      distM > 0 && durSec > 0
        ? Math.round(durSec / (distM / 1000))
        : analytics.athlete.biomechanics.paceSecPerKm;

    updateField({
      biomechanics: {
        ...analytics.athlete.biomechanics,
        paceSecPerKm: estPaceSec,
        cadenceSpm: row.cadenceSpm || analytics.athlete.biomechanics.cadenceSpm,
        gctMs: row.gctMs || analytics.athlete.biomechanics.gctMs,
        voCm: row.voCm || analytics.athlete.biomechanics.voCm,
        powerW: row.powerW || analytics.athlete.biomechanics.powerW,
      },
    });
    setSubTab('dynamics');
    showToast?.(`已載入「${row.note}」跑姿數據至動態剖析`);
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseExternalCsvActivities(text);
      if (parsed.length === 0) {
        showToast?.('未能解析有效紀錄，請確認 CSV 包含日期、時間或距離欄位', 'error');
        return;
      }
      updateField({
        trainingLog: [...analytics.athlete.trainingLog, ...parsed],
      });
      showToast?.(`已成功匯入 ${parsed.length} 筆活動紀錄並重算 PMC`);
    } catch {
      showToast?.('CSV 檔案讀取失敗', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddShoe = (e) => {
    e.preventDefault();
    if (!newShoeName.trim()) return;
    const nextGear = [
      ...(analytics.athlete.gear || []),
      {
        id: `shoe-${Date.now()}`,
        name: newShoeName.trim(),
        type: newShoeType,
        distanceKm: 0,
        maxKm: Number(newShoeMaxKm) || 600,
        status: 'active',
      },
    ];
    updateField({ gear: nextGear });
    setNewShoeName('');
  };

  const handleAddInjuryPart = (e) => {
    e.preventDefault();
    if (!newPartName.trim()) return;
    updateField({
      injuryStatus: [
        ...(analytics.athlete.injuryStatus || []),
        { part: newPartName.trim(), level: 'normal', note: '' },
      ],
    });
    setNewPartName('');
  };

  const gapCalc = calcMinettiGap(
    analytics.athlete.aerobicTest.gapActualPaceSec,
    analytics.athlete.aerobicTest.gapGradePct
  );

  const heatPaceSec = parseTimeToSec(heatTestPaceRaw) || 220;
  const heatCalc = calcDewPointAndHeatAdjust(
    analytics.athlete.environment.tempC,
    analytics.athlete.environment.humidityPct,
    heatPaceSec
  );

  const activeVdotData =
    vdotSource === '800m'
      ? vdot.vdot800
      : vdotSource === '1500m'
        ? vdot.vdot1500
        : calcVdotZones(
            calcVdot(
              analytics.athlete.masMethod === '3000m'
                ? 3000
                : analytics.athlete.masMethod === '2000m'
                  ? 2000
                  : analytics.athlete.masValue,
              analytics.athlete.masMethod === '6min' ? 360 : analytics.athlete.masValue
            )
          );

  const chartLogs = pmc.history.slice(-14);
  const maxLoad = Math.max(100, ...chartLogs.map((d) => Math.max(d.ctl, d.atl, d.trimp / 2)));

  const swcMinAxis = Math.max(20, hrv.mean60 - 2.2 * hrv.sd60);
  const swcMaxAxis = hrv.mean60 + 2.2 * hrv.sd60;
  const toSwcPct = (val) =>
    Math.max(2, Math.min(98, ((val - swcMinAxis) / (swcMaxAxis - swcMinAxis)) * 100));

  const gearMap = new Map((analytics.athlete.gear || []).map((g) => [g.id, g]));

  return (
    <div className="space-y-5">
      {/* ==================== 頂部：0–100 今日準備度綜合裁決卡（<60分才觸發警示） ==================== */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div
          className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
            readinessEval.isAlert
              ? 'bg-rose-50 border-rose-200'
              : readinessEval.verdictStatus === 'normal'
                ? 'bg-blue-50/70 border-blue-200'
                : 'bg-emerald-50/70 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-extrabold tabular-nums text-white shadow-sm ${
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
            <div>
              <div className="text-xs font-bold text-slate-500">
                今日訓練準備度綜合評估（{analytics.athlete.name} · 警示線 &lt;{' '}
                {readinessEval.alertLine ?? 60} 分）
              </div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900">
                {readinessEval.verdictLabel}
              </div>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                晨間 HRV {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}（個人通道{' '}
                {hrv.swcLow}–{hrv.swcHigh}）｜TSB {pmc.tsb >= 0 ? '+' : ''}
                {pmc.tsb}｜ACWR {pmc.acwr.toFixed(2)}｜露點 {heat.dewPointC}°C
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSyncGarmin && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={onSyncGarmin}
                className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? '同步 Garmin 中...' : '同步 Garmin 數據'}
              </button>
            )}
            {!readOnlyCoachFields && onApplyFatigued && readinessEval.isAlert && (
              <button
                type="button"
                onClick={onApplyFatigued}
                className="px-3.5 h-10 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
              >
                一鍵切換偏疲勞減量課表
              </button>
            )}
          </div>
        </div>

        {/* 4 項即時狀態指標條 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-100 tabular-nums text-xs">
          <div className="p-3.5">
            <div className="text-slate-500 font-semibold">HRV 個人化常模狀態</div>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}
            </div>
            <div className="text-[11px] text-slate-500">
              個人平均 {hrv.mean60} ms ± {hrv.halfWidth} ms
              {hrv.rolling7d ? `（7日均 ${hrv.rolling7d}）` : ''}
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-slate-500 font-semibold">TSB 疲勞平衡</div>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {pmc.tsb >= 0 ? '+' : ''}
              {pmc.tsb} AU
            </div>
            <div className="text-[11px] text-slate-500">{pmc.tsbLabel}</div>
          </div>
          <div className="p-3.5">
            <div className="text-slate-500 font-semibold">ACWR 急慢負荷比</div>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {pmc.acwr.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500">{pmc.acwrLabel}</div>
          </div>
          <div className="p-3.5">
            <div className="text-slate-500 font-semibold">睡眠與肌肉痠痛</div>
            <div className="text-base font-extrabold text-slate-900 mt-0.5">
              {analytics.athlete.sleep.hours
                ? `${analytics.athlete.sleep.score ? `${analytics.athlete.sleep.score} 分 · ` : ''}${analytics.athlete.sleep.hours}h`
                : '睡眠待同步'}
            </div>
            <div className="text-[11px] text-slate-500">DOMS 痠痛 {subjective.doms} / 5</div>
          </div>
        </div>

        {/* 僅低於警示線 (<60) 顯示紅底警示；60–79 僅以中性灰底列出觀察項 */}
        {readinessEval.alerts.length > 0 && (
          <div
            className={`px-4 py-3 border-t space-y-1 ${
              readinessEval.isAlert
                ? 'bg-rose-50/80 border-rose-200/80 text-rose-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {readinessEval.alerts.map((al, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs font-semibold">
                <AlertTriangle
                  className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                    readinessEval.isAlert ? 'text-rose-600' : 'text-slate-500'
                  }`}
                />
                <span className="font-extrabold">[{al.source}]</span>
                <span>{al.message}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 子模組切換導覽 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'pmc', label: '負荷與活動明細 (PMC)', icon: Activity },
          { id: 'dynamics', label: '恢復・有氧與跑姿動態', icon: Footprints },
          { id: 'gear', label: '傷病監控與裝備庫', icon: ShieldAlert },
          { id: 'toolbox', label: '科學工具箱 (GAP/露點/VDOT)', icon: Calculator },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`h-11 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== 子頁 1：PMC 與多源活動明細 ==================== */}
      {subTab === 'pmc' && (
        <div className="space-y-5">
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-slate-900">
                體能與疲勞管理模型 (PMC)：CTL / ATL / TSB / ACWR / TRIMP
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                {analytics.athlete.sex === 'female' ? '女性' : '男性'} Banister TRIMP 係數
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] font-bold text-slate-500">CTL 長期體能 (42d)</div>
                <div className="text-xl font-extrabold text-blue-700 mt-0.5">{pmc.ctl}</div>
                <div className="text-[11px] text-slate-500">
                  週變動 {pmc.weeklyCtlDelta >= 0 ? '+' : ''}
                  {pmc.weeklyCtlDelta} AU
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] font-bold text-slate-500">ATL 短期疲勞 (7d)</div>
                <div className="text-xl font-extrabold text-violet-700 mt-0.5">{pmc.atl}</div>
                <div className="text-[11px] text-slate-500">急性負荷 AU</div>
              </div>
              <div className={`rounded-xl border p-3 ${STATUS_PILL[pmc.tsbStatus]}`}>
                <div className="text-[11px] font-bold opacity-80">TSB 壓力平衡</div>
                <div className="text-xl font-extrabold mt-0.5">
                  {pmc.tsb >= 0 ? '+' : ''}
                  {pmc.tsb}
                </div>
                <div className="text-[11px] font-semibold truncate">{pmc.tsbLabel}</div>
              </div>
              <div className={`rounded-xl border p-3 ${STATUS_PILL[pmc.acwrStatus]}`}>
                <div className="text-[11px] font-bold opacity-80">ACWR 急慢負荷比</div>
                <div className="text-xl font-extrabold mt-0.5">{pmc.acwr.toFixed(2)}</div>
                <div className="text-[11px] font-semibold truncate">{pmc.acwrLabel}</div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-slate-900 text-white p-3">
                <div className="text-[11px] text-slate-300">最近單次 TRIMP</div>
                <div className="text-xl font-extrabold text-cyan-300 mt-0.5">{pmc.latestTrimp}</div>
                <div className="text-[11px] text-slate-400">心率訓練衝量 pts</div>
              </div>
            </div>

            {/* PMC 走勢圖 */}
            {chartLogs.length >= 2 && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] font-semibold text-slate-600">
                  <span className="flex items-center gap-1 font-bold text-slate-800">
                    <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                    近 {chartLogs.length} 筆紀錄 PMC 走勢（藍實線 CTL / 紫虛線 ATL / 灰柱單日 TRIMP）
                  </span>
                  <span>最新紀錄：{chartLogs[chartLogs.length - 1].date}</span>
                </div>
                <svg viewBox="0 0 600 130" className="w-full h-32 overflow-visible">
                  {chartLogs.map((d, i) => {
                    const x = 24 + (i / Math.max(1, chartLogs.length - 1)) * 552;
                    const barH = Math.min(95, (d.trimp / 2 / maxLoad) * 95);
                    return (
                      <g key={d.id || i}>
                        <rect
                          x={x - 7}
                          y={108 - barH}
                          width="14"
                          height={barH}
                          rx="2"
                          fill="#cbd5e1"
                        />
                        <text x={x} y="124" textAnchor="middle" fontSize="9" fill="#64748b">
                          {d.date.slice(5)}
                        </text>
                      </g>
                    );
                  })}
                  <polyline
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.5"
                    points={chartLogs
                      .map((d, i) => {
                        const x = 24 + (i / Math.max(1, chartLogs.length - 1)) * 552;
                        const y = 108 - (d.ctl / maxLoad) * 95;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                  <polyline
                    fill="none"
                    stroke="#7c3aed"
                    strokeWidth="2.5"
                    strokeDasharray="4 2"
                    points={chartLogs
                      .map((d, i) => {
                        const x = 24 + (i / Math.max(1, chartLogs.length - 1)) * 552;
                        const y = 108 - (d.atl / maxLoad) * 95;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                </svg>
              </div>
            )}

            {/* 登錄單次訓練與跨平台 CSV 匯入 */}
            <form
              onSubmit={handleAddDailyLog}
              className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900">
                  登錄訓練活動紀錄（自動更新 PMC 與跑鞋里程）
                </span>
                <div>
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    匯入 Garmin / Strava / Intervals.icu CSV
                  </button>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleImportCsv}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">日期</label>
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">距離 (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={logDistKm}
                    onChange={(e) => setLogDistKm(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">時間 (分)</label>
                  <input
                    type="number"
                    min="1"
                    value={logDur}
                    onChange={(e) => setLogDur(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">平均心率</label>
                  <input
                    type="number"
                    min="60"
                    max="220"
                    value={logAvgHr}
                    onChange={(e) => setLogAvgHr(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">CR-10 (0–10)</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={logCr10}
                    onChange={(e) => setLogCr10(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">DOMS (1–5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={logDoms}
                    onChange={(e) => setLogDoms(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <select
                  value={logSource}
                  onChange={(e) => setLogSource(e.target.value)}
                  className="h-9 px-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="手動登錄">來源：手動登錄</option>
                  <option value="Garmin">來源：Garmin</option>
                  <option value="COROS">來源：COROS</option>
                  <option value="Strava">來源：Strava</option>
                  <option value="Apple Watch">來源：Apple Watch</option>
                </select>

                <select
                  value={logShoeId}
                  onChange={(e) => setLogShoeId(e.target.value)}
                  className="h-9 px-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="">不指定鞋款</option>
                  {(analytics.athlete.gear || []).map((g) => (
                    <option key={g.id} value={g.id}>
                      鞋款：{g.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="課表內容說明"
                  className="col-span-2 sm:col-span-1 h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                />

                <button
                  type="submit"
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-4 h-9 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4" />
                  新增紀錄
                </button>
              </div>
            </form>
          </section>

          {/* 多源跑步活動明細表 */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  多源訓練活動明細（點擊任一列可載入跑姿動態剖析）
                </h3>
                <p className="text-xs text-slate-500">
                  支援 Garmin / COROS / Strava / Apple Watch 匯入紀錄與單次效率因子 (EF) 對照
                </p>
              </div>
              <span className="text-xs font-bold text-slate-500">
                共 {pmc.history.length} 筆紀錄
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-2">日期</th>
                    <th className="py-2 px-2">訓練內容 / 來源 · 鞋款</th>
                    <th className="py-2 px-2">距離 / 時間</th>
                    <th className="py-2 px-2">平均/最大心率</th>
                    <th className="py-2 px-2">跑姿動態</th>
                    <th className="py-2 px-2">TRIMP / sRPE</th>
                    <th className="py-2 px-2">CTL / TSB</th>
                    <th className="py-2 pl-2 text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {[...pmc.history]
                    .reverse()
                    .slice(0, 12)
                    .map((row) => {
                      const shoe = row.shoeId ? gearMap.get(row.shoeId) : null;
                      const paceText =
                        row.distanceKm && row.durationMin
                          ? fmtPaceKm((row.distanceKm * 1000) / (row.durationMin * 60))
                          : '--';
                      return (
                        <tr
                          key={row.id}
                          onClick={() => handleInspectActivityDynamics(row)}
                          className="border-b border-slate-100 hover:bg-blue-50/50 cursor-pointer transition"
                        >
                          <td className="py-2.5 pr-2 font-bold text-slate-800 whitespace-nowrap">
                            {row.date}
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="font-bold text-slate-900">{row.note}</div>
                            <div className="text-[11px] text-slate-500">
                              {row.source || '手動登錄'}
                              {shoe ? ` · ${shoe.name}` : ''}
                              {row.tempC !== undefined ? ` · ${row.tempC}°C` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <div className="font-bold text-slate-800">
                              {row.distanceKm ? `${row.distanceKm} km` : '--'} / {row.durationMin}m
                            </div>
                            <div className="text-[11px] text-slate-500">{paceText}</div>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <div className="font-semibold text-slate-800">
                              {row.avgHr} {row.maxHr ? `/ ${row.maxHr}` : ''} bpm
                            </div>
                            {row.sessionEf && (
                              <div className="text-[11px] text-emerald-700 font-semibold">
                                EF {row.sessionEf}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap text-[11px] text-slate-600">
                            {row.cadenceSpm ? `${row.cadenceSpm} spm` : '--'}
                            {row.gctMs ? ` · ${row.gctMs}ms` : ''}
                            {row.powerW ? ` · ${row.powerW}W` : ''}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span className="font-bold text-blue-700">{row.trimp}</span> /{' '}
                            <span>{row.srpeLoad}</span>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            {row.ctl} /{' '}
                            <span className="font-bold">
                              {row.tsb >= 0 ? '+' : ''}
                              {row.tsb}
                            </span>
                          </td>
                          <td
                            className="py-2.5 pl-2 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleDeleteLog(row.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                              title="刪除此筆紀錄"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== 子頁 2：晨間恢復、有氧效率與跑姿動態 ==================== */}
      {subTab === 'dynamics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 晨間 HRV / SWC / RHR / 睡眠 */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-extrabold text-slate-900">
                  晨間恢復監控：HRV (rMSSD) / SWC / RHR / 睡眠
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    今日 HRV (ms)
                  </label>
                  <input
                    type="number"
                    value={analytics.athlete.hrv.todayRmssd}
                    onChange={(e) =>
                      updateField({
                        hrv: { ...analytics.athlete.hrv, todayRmssd: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    今日 RHR (bpm)
                  </label>
                  <input
                    type="number"
                    value={analytics.athlete.hrv.todayRhr}
                    onChange={(e) =>
                      updateField({
                        hrv: { ...analytics.athlete.hrv, todayRhr: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    睡眠分數 (0–100)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={analytics.athlete.sleep.score}
                    onChange={(e) =>
                      updateField({
                        sleep: { ...analytics.athlete.sleep, score: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    睡眠時數 (h)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={analytics.athlete.sleep.hours}
                    onChange={(e) =>
                      updateField({
                        sleep: { ...analytics.athlete.sleep, hours: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">
                    SWC 常模通道：{hrv.swcLow} – {hrv.swcHigh} ms
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    Ln(rMSSD) = {hrv.lnRmssd}
                  </span>
                </div>
                <div className="relative h-6 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-emerald-400/50 border-x-2 border-emerald-600"
                    style={{
                      left: `${toSwcPct(hrv.swcLow)}%`,
                      width: `${Math.max(4, toSwcPct(hrv.swcHigh) - toSwcPct(hrv.swcLow))}%`,
                    }}
                  />
                  <div
                    className={`absolute top-1 bottom-1 w-3 -ml-1.5 rounded-full border-2 border-white shadow ${STATUS_DOT[hrv.hrvStatus]}`}
                    style={{ left: `${toSwcPct(hrv.todayRmssd)}%` }}
                  />
                </div>
                <div className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border ${STATUS_PILL[hrv.hrvStatus]}`}>
                  {hrv.hrvLabel}
                </div>
                <div className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border ${STATUS_PILL[hrv.rhrStatus]}`}>
                  靜息心率：{hrv.todayRhr} bpm（基準 {hrv.rhrBaseline} bpm｜{hrv.rhrLabel}）
                </div>
              </div>
            </section>

            {/* Karvonen HRR & EF / Pa:Hr% */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
              <h3 className="text-base font-extrabold text-slate-900">
                有氧效率 (EF / Pa:Hr%) 與 Karvonen 儲備心率五區
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>HRmax {analytics.hrMax} bpm</span>
                    <span className="text-blue-700">HRR {karvonen.hrr} bpm</span>
                  </div>
                  {karvonen.zones.map((z) => (
                    <div
                      key={z.id}
                      className="flex items-center justify-between text-[11px] py-0.5 border-b border-slate-200/60 last:border-b-0"
                    >
                      <span className="font-semibold text-slate-700">{z.name}</span>
                      <span className="font-bold text-slate-900">
                        {z.low}–{z.high}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-800">前後半段有氧解耦測試</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-slate-500">前半配速</label>
                      <input
                        type="text"
                        defaultValue={formatSecForInput(analytics.athlete.aerobicTest.half1PaceSec, 0)}
                        onBlur={(e) => {
                          const sec = parseTimeToSec(e.target.value);
                          if (sec > 60) {
                            updateField({
                              aerobicTest: { ...analytics.athlete.aerobicTest, half1PaceSec: sec },
                            });
                          }
                        }}
                        className="w-full h-8 px-2 rounded border border-slate-300 bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">前半心率</label>
                      <input
                        type="number"
                        value={analytics.athlete.aerobicTest.half1Hr}
                        onChange={(e) =>
                          updateField({
                            aerobicTest: {
                              ...analytics.athlete.aerobicTest,
                              half1Hr: Number(e.target.value) || 140,
                            },
                          })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-300 bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">後半配速</label>
                      <input
                        type="text"
                        defaultValue={formatSecForInput(analytics.athlete.aerobicTest.half2PaceSec, 0)}
                        onBlur={(e) => {
                          const sec = parseTimeToSec(e.target.value);
                          if (sec > 60) {
                            updateField({
                              aerobicTest: { ...analytics.athlete.aerobicTest, half2PaceSec: sec },
                            });
                          }
                        }}
                        className="w-full h-8 px-2 rounded border border-slate-300 bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">後半心率</label>
                      <input
                        type="number"
                        value={analytics.athlete.aerobicTest.half2Hr}
                        onChange={(e) =>
                          updateField({
                            aerobicTest: {
                              ...analytics.athlete.aerobicTest,
                              half2Hr: Number(e.target.value) || 145,
                            },
                          })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-300 bg-white font-bold"
                      />
                    </div>
                  </div>
                  <div className={`p-2 rounded-lg border ${STATUS_PILL[ef.status]}`}>
                    <div className="flex justify-between font-extrabold">
                      <span>EF {ef.overallEf}</span>
                      <span>解耦 {ef.paHrPct}%</span>
                    </div>
                    <div className="text-[10px] mt-0.5">{ef.label}</div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* 進階跑步動態與 Morin (2005) 正弦波下肢彈簧剛度 */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  進階跑步動態剖析（Morin 2005 正弦波下肢彈簧剛度 k_leg）
                </h3>
                <p className="text-xs text-slate-500">
                  身高 {analytics.athlete.heightCm} cm｜體重 {analytics.athlete.weightKg} kg｜臨界功率{' '}
                  {analytics.athlete.cpWatts} W
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">測試配速 (mm:ss)</label>
                <input
                  key={analytics.athlete.biomechanics.paceSecPerKm}
                  type="text"
                  defaultValue={formatSecForInput(analytics.athlete.biomechanics.paceSecPerKm, 0)}
                  onBlur={(e) => {
                    const sec = parseTimeToSec(e.target.value);
                    if (sec > 60) {
                      updateField({
                        biomechanics: { ...analytics.athlete.biomechanics, paceSecPerKm: sec },
                      });
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">步頻 (spm)</label>
                <input
                  type="number"
                  value={analytics.athlete.biomechanics.cadenceSpm}
                  onChange={(e) =>
                    updateField({
                      biomechanics: {
                        ...analytics.athlete.biomechanics,
                        cadenceSpm: Number(e.target.value) || 180,
                      },
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">觸地 GCT (ms)</label>
                <input
                  type="number"
                  value={analytics.athlete.biomechanics.gctMs}
                  onChange={(e) =>
                    updateField({
                      biomechanics: {
                        ...analytics.athlete.biomechanics,
                        gctMs: Number(e.target.value) || 200,
                      },
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">左腳觸地 (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={analytics.athlete.biomechanics.gctBalanceLeftPct}
                  onChange={(e) =>
                    updateField({
                      biomechanics: {
                        ...analytics.athlete.biomechanics,
                        gctBalanceLeftPct: Number(e.target.value) || 50,
                      },
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">垂直振幅 VO (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={analytics.athlete.biomechanics.voCm}
                  onChange={(e) =>
                    updateField({
                      biomechanics: {
                        ...analytics.athlete.biomechanics,
                        voCm: Number(e.target.value) || 8,
                      },
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">跑步功率 (W)</label>
                <input
                  type="number"
                  value={analytics.athlete.biomechanics.powerW}
                  onChange={(e) =>
                    updateField({
                      biomechanics: {
                        ...analytics.athlete.biomechanics,
                        powerW: Number(e.target.value) || 300,
                      },
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500">自動換算步幅 Stride</div>
                <div className="text-lg font-extrabold text-slate-900">{biomechanics.strideM} m</div>
                <div className="text-[11px] text-slate-500">步頻 {biomechanics.cadenceSpm} spm</div>
              </div>
              <div className={`p-3 rounded-xl border ${STATUS_PILL[biomechanics.vrStatus]}`}>
                <div className="text-[11px] font-bold">VR % 垂直步幅比</div>
                <div className="text-lg font-extrabold">{biomechanics.vrPct}%</div>
                <div className="text-[11px] font-semibold">{biomechanics.vrLabel}</div>
              </div>
              <div className="p-3 rounded-xl bg-violet-50 border border-violet-200">
                <div className="text-[11px] font-bold text-violet-800">LSS / k_leg 下肢剛度</div>
                <div className="text-lg font-extrabold text-violet-950">
                  {biomechanics.kLegKnM ? `${biomechanics.kLegKnM} kN/m` : '--'}
                </div>
                <div className="text-[11px] text-violet-700">
                  峰值力 {biomechanics.fMaxN ?? '--'} N｜滯空 {biomechanics.tfMs} ms
                </div>
              </div>
              <div className={`p-3 rounded-xl border ${STATUS_PILL[biomechanics.gctBalStatus]}`}>
                <div className="text-[11px] font-bold">觸地平衡 & 相對功率</div>
                <div className="text-sm font-extrabold">
                  {biomechanics.gctBalanceLeftPct}% / {biomechanics.gctBalanceRightPct}%
                </div>
                <div className="text-[11px] font-semibold">
                  {biomechanics.wPerKg} W/kg{biomechanics.pctCp ? ` (${biomechanics.pctCp}% CP)` : ''}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== 子頁 3：主觀感受・傷病部位與跑鞋裝備庫 ==================== */}
      {subTab === 'gear' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 主觀負荷與下肢傷病部位監控 */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              主觀疲勞與下肢重點部位狀態紀錄
            </h3>

            {/* Borg / CR-10 / DOMS */}
            <div className="grid grid-cols-2 gap-3 text-xs p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="flex justify-between font-semibold text-slate-600 mb-1">
                  <span>Borg 6–20</span>
                  <strong className="text-slate-900">{subjective.borg}</strong>
                </label>
                <input
                  type="range"
                  min="6"
                  max="20"
                  value={subjective.borg}
                  onChange={(e) =>
                    updateField({
                      subjective: { ...analytics.athlete.subjective, borg: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-blue-600"
                />
              </div>
              <div>
                <label className="flex justify-between font-semibold text-slate-600 mb-1">
                  <span>CR-10 強度</span>
                  <strong className="text-slate-900">{subjective.cr10} / 10</strong>
                </label>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={subjective.cr10}
                  onChange={(e) =>
                    updateField({
                      subjective: { ...analytics.athlete.subjective, cr10: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-blue-600"
                />
              </div>
              <div className="col-span-2">
                <label className="flex justify-between font-semibold text-slate-600 mb-1">
                  <span>DOMS 延遲性肌肉痠痛 (1–5)</span>
                  <span className="font-bold text-slate-800">{subjective.domsLabel}</span>
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        updateField({
                          subjective: { ...analytics.athlete.subjective, doms: d },
                        })
                      }
                      className={`h-9 rounded-lg font-extrabold border transition ${
                        subjective.doms === d
                          ? d >= 4
                            ? 'bg-rose-600 text-white border-rose-600'
                            : d === 3
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 部位狀態列表 */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">部位狀態監控（標記「疼痛限制」將連動排課警示）</div>
              {(analytics.athlete.injuryStatus || []).map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs"
                >
                  <span className="font-bold text-slate-800 w-32 shrink-0">{item.part}</span>
                  <select
                    value={item.level}
                    onChange={(e) => {
                      const next = analytics.athlete.injuryStatus.map((it, i) =>
                        i === idx ? { ...it, level: e.target.value } : it
                      );
                      updateField({ injuryStatus: next });
                    }}
                    className={`h-8 px-2 rounded-lg border font-bold outline-none ${
                      item.level === 'pain'
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : item.level === 'tight'
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <option value="normal">正常</option>
                    <option value="tight">緊繃注意</option>
                    <option value="pain">疼痛限制</option>
                  </select>
                  <input
                    type="text"
                    value={item.note || ''}
                    onChange={(e) => {
                      const next = analytics.athlete.injuryStatus.map((it, i) =>
                        i === idx ? { ...it, note: e.target.value } : it
                      );
                      updateField({ injuryStatus: next });
                    }}
                    placeholder="狀況說明或防護處置"
                    className="flex-1 min-w-[120px] h-8 px-2.5 rounded-lg border border-slate-200"
                  />
                </div>
              ))}

              <form onSubmit={handleAddInjuryPart} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newPartName}
                  onChange={(e) => setNewPartName(e.target.value)}
                  placeholder="新增監控部位（如 髂脛束、股四頭肌）"
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs"
                />
                <button
                  type="submit"
                  className="px-3 h-9 rounded-lg bg-slate-900 text-white text-xs font-bold"
                >
                  新增部位
                </button>
              </form>
            </div>
          </section>

          {/* 跑鞋與釘鞋里程管理庫 */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">跑鞋與田徑釘鞋里程管理庫</h3>
              <p className="text-xs text-slate-500">
                追蹤中底緩衝衰減與釘鞋使用壽命，於登錄訓練活動時自動累加里程
              </p>
            </div>

            <div className="space-y-2.5 tabular-nums">
              {(analytics.athlete.gear || []).map((shoe, idx) => {
                const pct = Math.min(100, Math.round((shoe.distanceKm / shoe.maxKm) * 100));
                const warn = pct >= 85;
                return (
                  <div
                    key={shoe.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                          {shoe.name}
                        </span>
                        <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                          {shoe.type === 'spike'
                            ? '田徑釘鞋'
                            : shoe.type === 'tempo'
                              ? '間歇／節奏鞋'
                              : '日常慢跑鞋'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateField({
                            gear: analytics.athlete.gear.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="移除鞋款"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className={warn ? 'text-rose-700 font-bold' : 'text-slate-600'}>
                        累積 {shoe.distanceKm} / {shoe.maxKm} km（{pct}%）
                        {pct >= 100 ? ' — 建議更換' : warn ? ' — 接近壽命上限' : ''}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = analytics.athlete.gear.map((g, i) =>
                              i === idx ? { ...g, distanceKm: Number((g.distanceKm + 5).toFixed(1)) } : g
                            );
                            updateField({ gear: next });
                          }}
                          className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-bold hover:bg-slate-100"
                        >
                          +5km
                        </button>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full ${
                          pct >= 90
                            ? 'bg-rose-600'
                            : pct >= 75
                              ? 'bg-amber-500'
                              : 'bg-blue-600'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddShoe}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
            >
              <div className="font-bold text-slate-700">新增鞋款</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newShoeName}
                  onChange={(e) => setNewShoeName(e.target.value)}
                  placeholder="鞋款名稱"
                  className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-semibold"
                />
                <select
                  value={newShoeType}
                  onChange={(e) => {
                    const t = e.target.value;
                    setNewShoeType(t);
                    setNewShoeMaxKm(t === 'spike' ? 160 : t === 'tempo' ? 450 : 700);
                  }}
                  className="h-9 px-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="trainer">日常慢跑鞋 (700km)</option>
                  <option value="tempo">間歇／節奏鞋 (450km)</option>
                  <option value="spike">田徑釘鞋 (160km)</option>
                </select>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700"
                >
                  加入裝備庫
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ==================== 子頁 4：科學工具箱 (GAP / 露點折減 / VDOT) ==================== */}
      {subTab === 'toolbox' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 工具 1：溫濕度露點配速折減計算器 */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Thermometer className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    溫濕度露點熱壓力與配速折減計算器
                  </h3>
                  <p className="text-xs text-slate-500">
                    依 Magnus 公式計算露點溫度，修正濕熱氣候下之閾值與長距離有氧配速
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    氣溫 (°C)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={analytics.athlete.environment.tempC}
                    onChange={(e) =>
                      updateField({
                        environment: {
                          ...analytics.athlete.environment,
                          tempC: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    相對濕度 (%)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="100"
                    value={analytics.athlete.environment.humidityPct}
                    onChange={(e) =>
                      updateField({
                        environment: {
                          ...analytics.athlete.environment,
                          humidityPct: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    原訂平地配速
                  </label>
                  <input
                    type="text"
                    value={heatTestPaceRaw}
                    onChange={(e) => setHeatTestPaceRaw(e.target.value)}
                    placeholder="3:40"
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold tabular-nums"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2 tabular-nums">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    計算露點溫度：<strong className="text-amber-300">{heatCalc.dewPointC}°C</strong>
                  </span>
                  <span className="text-cyan-300 font-bold">
                    建議折減 +{heatCalc.slowdownPct}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="text-[11px] text-slate-400">熱修正後等效配速</div>
                    <div className="text-xl font-extrabold text-white">
                      {heatCalc.adjustedPaceFormatted}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">對應每 400m 秒數</div>
                    <div className="text-xl font-extrabold text-cyan-300">
                      {heatCalc.adjusted400Split}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-300 pt-1">{heatCalc.label}</div>
              </div>
            </section>

            {/* 工具 2：Minetti GAP 坡度調整等效配速 */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Minetti (2002) 坡度等效配速計算器 (GAP)
                </h3>
                <p className="text-xs text-slate-500">
                  五次多項式代謝能量成本模型（適用 -25% 至 +25% 坡度）
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    坡道實跑配速 (mm:ss)
                  </label>
                  <input
                    type="text"
                    defaultValue={formatSecForInput(analytics.athlete.aerobicTest.gapActualPaceSec, 0)}
                    onBlur={(e) => {
                      const sec = parseTimeToSec(e.target.value);
                      if (sec > 60) {
                        updateField({
                          aerobicTest: { ...analytics.athlete.aerobicTest, gapActualPaceSec: sec },
                        });
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 font-extrabold tabular-nums"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-[11px] font-semibold text-slate-600 mb-1">
                    <span>坡度設定</span>
                    <strong className="text-slate-900">
                      {analytics.athlete.aerobicTest.gapGradePct >= 0 ? '+' : ''}
                      {analytics.athlete.aerobicTest.gapGradePct}%
                    </strong>
                  </label>
                  <input
                    type="range"
                    min="-25"
                    max="25"
                    step="1"
                    value={analytics.athlete.aerobicTest.gapGradePct}
                    onChange={(e) =>
                      updateField({
                        aerobicTest: {
                          ...analytics.athlete.aerobicTest,
                          gapGradePct: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full h-10 accent-blue-600"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2 tabular-nums">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>等效平地配速 (GAP)</span>
                  <span>能量成本倍率 ×{gapCalc.costFactor}</span>
                </div>
                <div className="text-2xl font-extrabold text-cyan-300">{gapCalc.gapFormatted}</div>
                <div className="text-[11px] text-slate-400">
                  代謝耗能 {gapCalc.costJ} J/kg/m（平地基準 3.60 J/kg/m）
                </div>
              </div>
            </section>
          </div>

          {/* 工具 3：VDOT 與 MAS/ASR 雙系統跨距對照 */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-slate-900">
                Daniels VDOT 與實測 MAS / ASR 雙系統配速對照
              </h3>
              <div className="flex items-center gap-1.5 text-xs">
                {[
                  { id: '1500m', label: '依 1500m 目標' },
                  { id: '800m', label: '依 800m 目標' },
                  { id: 'mas', label: '依有氧測驗' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setVdotSource(tab.id)}
                    className={`px-2.5 h-8 rounded-lg font-bold border transition ${
                      vdotSource === tab.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 tabular-nums">
              <div>
                <div className="text-[11px] text-slate-300">選定基準 VDOT</div>
                <div className="text-2xl font-extrabold text-amber-300">
                  {activeVdotData?.vdot ?? '--'}
                </div>
              </div>
              <div className="text-xs text-slate-200 space-y-0.5">
                <div>
                  800m VDOT：<strong>{vdot.vdot800?.vdot}</strong>｜1500m VDOT：
                  <strong>{vdot.vdot1500?.vdot}</strong>（跨距差{' '}
                  <span
                    className={
                      Math.abs(vdot.gapBetween800And1500) >= 5
                        ? 'text-rose-300 font-bold'
                        : 'text-emerald-300 font-bold'
                    }
                  >
                    {vdot.gapBetween800And1500 >= 0 ? '+' : ''}
                    {vdot.gapBetween800And1500}
                  </span>
                  ）
                </div>
                <div className="text-slate-400">
                  實測 MAS 配速：{fmtPaceKm(masMetrics.mas)}｜本系統巡航閾值 (85–89% MAS)：
                  {fmtPaceKm(masMetrics.mas * 0.89).replace('/km', '')}–
                  {fmtPaceKm(masMetrics.mas * 0.85)}
                </div>
              </div>
            </div>

            {activeVdotData && (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 tabular-nums">
                {['E', 'M', 'T', 'I', 'R'].map((zoneKey) => {
                  const z = activeVdotData[zoneKey];
                  const isT = zoneKey === 'T';
                  return (
                    <div
                      key={zoneKey}
                      className={`p-3 rounded-xl border ${
                        isT
                          ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-600">{z.label}</div>
                      <div className="text-sm font-extrabold text-slate-900 mt-1">{z.paceText}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">400m: {z.split400}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
