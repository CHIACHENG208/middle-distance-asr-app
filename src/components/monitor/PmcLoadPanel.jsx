import { toNumberOrNull } from '../../utils/nullableNumber';
import { formatLoadRatio } from '../../engine/core/loadUnification';
import React, { useRef, useState } from 'react';
import { Plus, ShieldAlert, TrendingUp, Upload } from 'lucide-react';
import { parseExternalCsvActivities } from '../../engine/metricsEngine';
import { PVL_DAILY_CAPS } from '../../engine/core/ewmaLoad';
import { todayTaipei } from '../../utils/taipeiDate';
import PmcActivityTable from './PmcActivityTable';

const STATUS_PILL = {
  green: 'bg-turf-tint text-turf border-turf/35',
  amber: 'bg-sand-tint text-sand border-sand/35',
  red: 'bg-track-tint text-track border-track/35',
  pending: 'bg-subtle text-muted border-line',
};

export default function PmcLoadPanel({
  analytics,
  loadMode = 'auto',
  onChangeLoadMode,
  chartPresets = {},
  onUpdateChartPresets,
  onUpdateField,
  onAddTrainingLog,
  onDeleteTrainingLog,
  onImportCsvLogs,
  onInspectDynamics,
  showToast,
}) {
  const { pmc, subjective } = analytics;
  const csvInputRef = useRef(null);

  const [logDate, setLogDate] = useState(() => todayTaipei());
  const [logSource, setLogSource] = useState(analytics.hasWearableData ? 'Garmin' : '手動登錄');
  const [logShoeId, setLogShoeId] = useState(analytics.athlete.gear?.[0]?.id || '');
  const [logNote, setLogNote] = useState('專項間歇 / 有氧訓練');
  const [logDistKm, setLogDistKm] = useState(8.5);
  const [logDur, setLogDur] = useState(45);
  const [logAvgHr, setLogAvgHr] = useState('');
  const [logCr10, setLogCr10] = useState('');
  const [logDoms, setLogDoms] = useState('');
  const [ewmaTrack, setEwmaTrack] = useState(() =>
    analytics.athlete.groupId === 'jumps'
      ? 'pvl'
      : analytics.athlete.groupId === 'sprint'
        ? 'sel'
        : 'srpe'
  );

  const threeTrack = analytics.threeTrackEwma;
  const maturity = analytics.orchestratedReadiness?.maturityOffset;
  const plyoCapMult = analytics.orchestratedReadiness?.plyoCapMultiplier ?? 1.0;
  const pvlBaseCap = PVL_DAILY_CAPS[maturity?.stage || 'circa'] || PVL_DAILY_CAPS.circa;
  const pvlEffCap = Math.round(pvlBaseCap * plyoCapMult);
  const activeEwma = threeTrack?.[ewmaTrack] || threeTrack?.srpe;

  const sprintLogs = (analytics.athlete.trainingLog || []).filter(
    (l) => Number(l.sprintHssd90) > 0 || Number(l.sprintSel) > 0
  );
  const lastSprintDate = sprintLogs[sprintLogs.length - 1]?.date || null;
  const daysSinceHighSprint = lastSprintDate
    ? Math.max(
        0,
        Math.round((Date.now() - new Date(`${lastSprintDate}T12:00:00`).getTime()) / 86400000)
      )
    : null;

  const [pmcWindowDays, setPmcWindowDays] = useState(Number(chartPresets?.pmcWindowDays) || 14);
  const handleSelectPmcWindow = (days) => {
    setPmcWindowDays(days);
    onUpdateChartPresets?.({ pmcWindowDays: days });
  };

  const chartLogs = pmc.history.slice(-Math.max(7, pmcWindowDays));
  const maxLoad = Math.max(
    100,
    ...chartLogs.map((d) => Math.max(d.ctl, d.atl, (d.effectiveLoad ?? d.trimp ?? 0) / 2))
  );

  const handleAddDailyLog = async (e) => {
    e.preventDefault();
    const distNum = Number(logDistKm) || 0;
    const durNum = Number(logDur) || 0;
    const cr10Num = toNumberOrNull(logCr10); // 沒填就是沒有資料
    const matchedShoe = (analytics.athlete.gear || []).find((g) => g.id === logShoeId);
    const newEntry = {
      id: `log-${Date.now()}`,
      date: logDate,
      source: logSource,
      shoeId: logShoeId || undefined,
      shoeName: matchedShoe?.name || undefined,
      note: logNote.trim() || '日常訓練',
      distanceKm: distNum > 0 ? distNum : undefined,
      durationMin: durNum,
      avgHr: Number(logAvgHr) || 0,
      cr10: cr10Num,
      srpeLoad: cr10Num === null ? null : Number((cr10Num * durNum).toFixed(1)),
      borg: cr10Num === null ? null : Math.min(20, Math.max(6, Math.round(6 + cr10Num * 1.4))),
      doms: toNumberOrNull(logDoms),
    };

    const updatedGear = (analytics.athlete.gear || []).map((g) =>
      g.id === logShoeId && distNum > 0
        ? { ...g, distanceKm: Number((g.distanceKm + distNum).toFixed(1)) }
        : g
    );
    const updatedSubjective = {
      borg: newEntry.borg,
      cr10: newEntry.cr10,
      durationMin: newEntry.durationMin,
      doms: newEntry.doms,
      avgHr: newEntry.avgHr,
    };

    // BUG-P0-4：優先透過 TeamDataContext 寫入 training_logs 表並支援 Undo
    if (onAddTrainingLog) {
      await onAddTrainingLog(analytics.athlete.id, newEntry, {
        updatedGear,
        updatedSubjective,
      });
      return;
    }

    onUpdateField({
      trainingLog: [...analytics.athlete.trainingLog, newEntry],
      gear: updatedGear,
      subjective: updatedSubjective,
    });
    showToast?.('已新增訓練紀錄並更新 PMC 與跑鞋里程');
  };

  const handleDeleteLog = async (id) => {
    if (onDeleteTrainingLog) {
      await onDeleteTrainingLog(analytics.athlete.id, id);
      return;
    }
    onUpdateField({
      trainingLog: analytics.athlete.trainingLog.filter((item) => item.id !== id),
    });
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (onImportCsvLogs) {
        await onImportCsvLogs(analytics.athlete.id, text);
        return;
      }
      const parsed = parseExternalCsvActivities(text);
      if (parsed.length === 0) {
        showToast?.('未能解析有效紀錄，請確認 CSV 包含日期、時間或距離欄位', 'error');
        return;
      }
      onUpdateField({ trainingLog: [...analytics.athlete.trainingLog, ...parsed] });
      showToast?.(`已成功匯入 ${parsed.length} 筆活動紀錄並重算 PMC`);
    } catch {
      showToast?.('CSV 檔案讀取失敗', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <section className="field-sheet p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-editorial-title text-base font-bold text-ink">
            雙軌體能與疲勞管理模型 (PMC)：CTL / ATL / TSB / ACWR
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {onChangeLoadMode && (
              <div className="inline-flex rounded-xs bg-subtle p-0.5 border border-line text-[0.6875rem] font-bold">
                <button
                  type="button"
                  onClick={() => onChangeLoadMode('auto')}
                  className={`px-2.5 py-1 rounded-xs transition ${
                    loadMode === 'auto'
                      ? 'bg-ink text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  自動混合 (Auto)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLoadMode('srpe')}
                  className={`px-2.5 py-1 rounded-xs transition ${
                    loadMode === 'srpe'
                      ? 'bg-track text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  純主觀 (sRPE-PMC)
                </button>
              </div>
            )}
            <span className="font-mono text-[0.6875rem] font-bold px-2.5 py-1 rounded-xs bg-paper border border-line text-muted">
              {pmc.primaryLoadSource === 'HR' ? '⌚ 心率 TRIMP 主導' : '📝 sRPE 主觀負荷主導'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
          <div className="rounded-xs bg-paper border border-line p-3">
            <div className="text-[0.6875rem] font-bold text-muted">CTL 長期體能 (42d)</div>
            <div className="font-scoreboard text-2xl font-extrabold text-ink mt-0.5">{pmc.ctl}</div>
            <div className="font-mono text-[0.6875rem] text-muted">
              週變動 {pmc.weeklyCtlDelta >= 0 ? '+' : ''}
              {pmc.weeklyCtlDelta} AU
            </div>
          </div>
          <div className="rounded-xs bg-paper border border-line p-3">
            <div className="text-[0.6875rem] font-bold text-muted">ATL 短期疲勞 (7d)</div>
            <div className="font-scoreboard text-2xl font-extrabold text-track mt-0.5">{pmc.atl}</div>
            <div className="font-mono text-[0.6875rem] text-muted">急性負荷 AU</div>
          </div>
          <div className={`rounded-xs border p-3 ${STATUS_PILL[pmc.tsbStatus]}`}>
            <div className="text-[0.6875rem] font-bold opacity-85">TSB 壓力平衡</div>
            <div className="font-scoreboard text-2xl font-extrabold mt-0.5">
              {pmc.tsb >= 0 ? '+' : ''}
              {pmc.tsb}
            </div>
            <div className="text-[0.6875rem] font-semibold truncate">{pmc.tsbLabel}</div>
          </div>
          <div className={`rounded-xs border p-3 ${STATUS_PILL[pmc.acwrStatus]}`}>
            <div className="text-[0.6875rem] font-bold opacity-85">近期負荷變化 (ACWR)</div>
            <div className="font-scoreboard text-2xl font-extrabold mt-0.5">{formatLoadRatio(pmc)}</div>
            <div className="text-[0.6875rem] font-semibold truncate">{pmc.acwrLabel}</div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-xs bg-ink text-white p-3">
            <div className="text-[0.6875rem] text-white/75">
              {pmc.primaryLoadSource === 'HR' ? '最近單次 TRIMP' : '最近等效主觀負荷'}
            </div>
            <div className="font-scoreboard text-2xl font-extrabold text-split mt-0.5">
              {pmc.latestEffectiveLoad ?? '—'}
            </div>
            <div className="font-mono text-[0.6875rem] text-white/70">
              {pmc.primaryLoadSource === 'HR' ? '心率訓練衝量 pts' : `sRPE ${pmc.latestSrpeLoad ?? '—'} / 4`}
            </div>
          </div>
        </div>

        {chartLogs.length >= 2 && (
          <div className="rounded-sm bg-paper border border-line p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[0.6875rem] font-medium text-muted">
              <span className="flex items-center gap-1.5 font-bold text-ink">
                <TrendingUp className="w-3.5 h-3.5 text-track" />
                近 {chartLogs.length} 筆紀錄 PMC 走勢（炭黑實線 CTL / 磚紅虛線 ATL / 暖灰柱單日負荷）
              </span>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xs bg-subtle p-0.5 border border-line font-mono text-[0.625rem] font-bold">
                  {[7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleSelectPmcWindow(d)}
                      className={`px-2 py-0.5 rounded-xs ${
                        pmcWindowDays === d ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
                <span className="font-mono">最新：{chartLogs[chartLogs.length - 1].date}</span>
              </div>
            </div>
            <svg viewBox="0 0 600 130" className="w-full h-32 overflow-visible">
              {[0.25, 0.5, 0.75, 1].map((r) => (
                <line
                  key={r}
                  x1="20"
                  y1={108 - r * 95}
                  x2="580"
                  y2={108 - r * 95}
                  stroke="#DDD8CE"
                  strokeWidth="0.75"
                  strokeDasharray="2 3"
                />
              ))}
              {chartLogs.map((d, i) => {
                const x = 24 + (i / Math.max(1, chartLogs.length - 1)) * 552;
                const barH = Math.min(95, ((d.effectiveLoad ?? d.trimp ?? 0) / 2 / maxLoad) * 95);
                return (
                  <g key={d.id || i}>
                    <rect x={x - 7} y={108 - barH} width="14" height={barH} rx="1" fill="#DDD8CE" />
                    <text x={x} y="124" textAnchor="middle" fontSize="9" fill="#5C5852" fontFamily="JetBrains Mono, monospace">
                      {d.date.slice(5)}
                    </text>
                  </g>
                );
              })}
              <polyline
                fill="none"
                stroke="#111110"
                strokeWidth="2.2"
                points={chartLogs
                  .map((d, i) => `${24 + (i / Math.max(1, chartLogs.length - 1)) * 552},${108 - (d.ctl / maxLoad) * 95}`)
                  .join(' ')}
              />
              <polyline
                fill="none"
                stroke="#C83E2B"
                strokeWidth="2.4"
                strokeDasharray="4 2"
                points={chartLogs
                  .map((d, i) => `${24 + (i / Math.max(1, chartLogs.length - 1)) * 552},${108 - (d.atl / maxLoad) * 95}`)
                  .join(' ')}
              />
            </svg>
          </div>
        )}

        {/* 模組 B：三軌獨立 EWMA (sRPE / 跳部 PVL / 短跑 SEL) ＋ 青少年 PHV 安全保護線 */}
        {threeTrack && (
          <div className="rounded-sm bg-paper border border-line p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-ink">
                三軌獨立 EWMA（7d / 28d）與青少年 PHV 負荷上限
              </div>
              <div className="inline-flex rounded-xs bg-subtle p-0.5 border border-line font-bold text-[0.6875rem]">
                {[
                  { id: 'srpe', label: 'sRPE 內部負荷' },
                  { id: 'pvl', label: '跳部 PVL 觸地' },
                  { id: 'sel', label: '短跑 SEL / HSSD_90' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEwmaTrack(t.id)}
                    className={`px-2.5 py-1 rounded-xs transition ${
                      ewmaTrack === t.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 num-precision">
              <div className="p-2.5 rounded-xs bg-surface border border-line">
                <div className="text-[0.625rem] font-mono text-muted">急性 7d EWMA</div>
                <div className="font-scoreboard text-xl font-bold text-ink">{activeEwma?.acute ?? 0}</div>
              </div>
              <div className="p-2.5 rounded-xs bg-surface border border-line">
                <div className="text-[0.625rem] font-mono text-muted">慢性 28d EWMA</div>
                <div className="font-scoreboard text-xl font-bold text-ink">{activeEwma?.chronic ?? 0}</div>
              </div>
              <div className="p-2.5 rounded-xs bg-surface border border-line">
                <div className="text-[0.625rem] font-mono text-muted">EWMA 比值 / 週增幅</div>
                <div className={`font-scoreboard text-xl font-bold ${activeEwma?.status === 'red' ? 'text-track' : activeEwma?.status === 'amber' ? 'text-sand' : 'text-turf'}`}>
                  {activeEwma?.ratio ?? 1} ({activeEwma?.weeklyRampPct >= 0 ? '+' : ''}{activeEwma?.weeklyRampPct ?? 0}%)
                </div>
              </div>
              <div className="p-2.5 rounded-xs bg-ink text-white">
                {ewmaTrack === 'pvl' ? (
                  <>
                    <div className="text-[0.625rem] font-mono text-white/70">
                      PHV 單日安全上限 {plyoCapMult < 1 ? '(×0.75保護)' : ''}
                    </div>
                    <div className="font-scoreboard text-xl font-bold text-split">{pvlEffCap} WU</div>
                    <div className="text-[0.625rem] text-white/70">
                      {maturity?.valid ? `${maturity.stageLabel}（成熟偏移 ${maturity.intervalLabel}）` : '成熟度待量測'}
                    </div>
                  </>
                ) : ewmaTrack === 'sel' ? (
                  <>
                    <div className="text-[0.625rem] font-mono text-white/70">距上次 ≥90% 高質衝刺</div>
                    <div className={`font-scoreboard text-xl font-bold ${daysSinceHighSprint >= 10 ? 'text-track' : 'text-split'}`}>
                      {daysSinceHighSprint != null ? `${daysSinceHighSprint} 天` : '待登錄'}
                    </div>
                    <div className="text-[0.625rem] text-white/70">10–14天無極速亮去適應黃燈</div>
                  </>
                ) : (
                  <>
                    <div className="text-[0.625rem] font-mono text-white/70">7 天單調度 (Monotony)</div>
                    <div className={`font-scoreboard text-xl font-bold ${activeEwma?.monotonyAlert ? 'text-track' : 'text-split'}`}>
                      {activeEwma?.monotony ?? 0}
                    </div>
                    <div className="text-[0.625rem] text-white/70">≥ 2.0 提醒高低交替</div>
                  </>
                )}
              </div>
            </div>

            {ewmaTrack === 'pvl' && plyoCapMult < 1 && (
              <div className="p-2.5 rounded-xs bg-track-tint border-l-4 border-track text-track font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  青少年高速生長／PHV 保護啟動：原上限 {pvlBaseCap} WU 已自動乘以 0.75 調降至 {pvlEffCap} WU 紅線。
                </span>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleAddDailyLog} className="rounded-xs bg-paper border border-line p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-ink">
              登錄訓練活動紀錄（自動更新 PMC 與跑鞋里程）
            </span>
            <div>
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-surface border border-line text-xs font-bold text-ink hover:bg-subtle"
              >
                <Upload className="w-3.5 h-3.5 text-track" />
                匯入 Garmin / Strava / Intervals.icu CSV
              </button>
              <input ref={csvInputRef} type="file" accept=".csv,text/csv" onChange={handleImportCsv} className="hidden" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
            <div>
              <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">日期</label>
              <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-semibold" />
            </div>
            <div>
              <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">距離 (km)</label>
              <input type="number" step="0.1" min="0" value={logDistKm} onChange={(e) => setLogDistKm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums" />
            </div>
            <div>
              <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">時間 (分)</label>
              <input type="number" min="1" value={logDur} onChange={(e) => setLogDur(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums" />
            </div>
            <div>
              <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">平均心率</label>
              <input type="number" min="60" max="220" value={logAvgHr} onChange={(e) => setLogAvgHr(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums" />
            </div>
            <div>
              <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">CR-10 (0–10)</label>
              <input type="number" min="0" max="10" value={logCr10} onChange={(e) => setLogCr10(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums" />
            </div>
            <div>
              <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">DOMS (1–5)</label>
              <input type="number" min="1" max="5" value={logDoms} onChange={(e) => setLogDoms(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <select value={logSource} onChange={(e) => setLogSource(e.target.value)} className="h-9 px-2 rounded-xs border border-line bg-surface text-ink font-semibold">
              <option value="手動登錄">來源：手動登錄</option>
              <option value="Garmin">來源：Garmin</option>
              <option value="COROS">來源：COROS</option>
              <option value="Strava">來源：Strava</option>
              <option value="Apple Watch">來源：Apple Watch</option>
            </select>
            <select value={logShoeId} onChange={(e) => setLogShoeId(e.target.value)} className="h-9 px-2 rounded-xs border border-line bg-surface text-ink font-semibold">
              <option value="">不指定鞋款</option>
              {(analytics.athlete.gear || []).map((g) => (
                <option key={g.id} value={g.id}>鞋款：{g.name}</option>
              ))}
            </select>
            <input type="text" value={logNote} onChange={(e) => setLogNote(e.target.value)} placeholder="課表內容說明" className="col-span-2 sm:col-span-1 h-9 px-2.5 rounded-xs border border-line bg-surface text-ink" />
            <button type="submit" className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-4 h-9 rounded-xs bg-track text-white font-bold hover:bg-track-dark">
              <Plus className="w-4 h-4" />
              新增紀錄
            </button>
          </div>
        </form>
      </section>

      <PmcActivityTable
        history={pmc.history}
        gear={analytics.athlete.gear}
        onInspectRow={onInspectDynamics}
        onDeleteRow={handleDeleteLog}
      />
    </div>
  );
}
