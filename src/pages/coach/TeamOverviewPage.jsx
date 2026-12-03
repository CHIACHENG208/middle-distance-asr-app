import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Edit3,
  HeartPulse,
  LayoutGrid,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  Watch,
} from 'lucide-react';
import { GROUP_BADGE_LIGHT } from '../../data/defaultGroups';
import { useApp } from '../../contexts/AppContext';

export default function TeamOverviewPage() {
  const {
    trainingGroups,
    teamSnapshots,
    appConfig,
    setSelectedAthleteId,
    setAthleteModalState,
    syncAthleteGarmin,
    syncTeamGarmin,
    syncingAthleteId,
    openSyncAuditDrawer,
  } = useApp();
  const navigate = useNavigate();
  const [filterAlertOnly, setFilterAlertOnly] = useState(false);
  const [groupFilter, setGroupFilter] = useState('all');

  const groupMap = useMemo(
    () => new Map(trainingGroups.map((g) => [g.id, g])),
    [trainingGroups]
  );

  const thresholds = appConfig.thresholds;

  const summary = useMemo(() => {
    const scoped =
      groupFilter === 'all'
        ? teamSnapshots
        : teamSnapshots.filter((s) => (s.athlete.groupId || 'distance') === groupFilter);
    const total = scoped.length;
    const alertList = scoped.filter(
      (s) => s.phys.readinessEval.hasRed || s.phys.readinessEval.suggestedReadiness === 'fatigued'
    );
    const avgReadiness =
      total > 0
        ? Math.round(
            scoped.reduce((acc, s) => acc + s.phys.readinessEval.readinessScore, 0) / total
          )
        : 0;
    const boundGarmin = scoped.filter((s) => Boolean(s.athlete.intervalsApiKey)).length;
    return { total, alertCount: alertList.length, avgReadiness, boundGarmin };
  }, [teamSnapshots, groupFilter]);

  const rows = useMemo(() => {
    const byGroup =
      groupFilter === 'all'
        ? teamSnapshots
        : teamSnapshots.filter((s) => (s.athlete.groupId || 'distance') === groupFilter);
    const list = filterAlertOnly
      ? byGroup.filter((s) => s.phys.readinessEval.isAlert)
      : byGroup;
    return [...list].sort(
      (a, b) => a.phys.readinessEval.readinessScore - b.phys.readinessEval.readinessScore
    );
  }, [teamSnapshots, filterAlertOnly, groupFilter]);

  const acwrBadgeClass = (val) => {
    if (val > thresholds.acwr_danger) return 'bg-rose-100 text-rose-800 border-rose-200';
    if (val > thresholds.acwr_warning) return 'bg-amber-100 text-amber-900 border-amber-200';
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  };

  return (
    <div className="space-y-4">
      {/* 標題與全隊操作列 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">全隊戰情總覽</h1>
          <p className="text-xs text-slate-500">
            即時監控全隊準備度、負荷警戒門檻（ACWR 警戒 &gt;{thresholds.acwr_warning}／危險 &gt;
            {thresholds.acwr_danger}）與手錶同步狀態
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(syncingAthleteId)}
            onClick={() => syncTeamGarmin(14)}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAthleteId ? 'animate-spin' : ''}`} />
            全隊同步 Garmin
          </button>
          <button
            type="button"
            onClick={() => setAthleteModalState({ open: true, athlete: null })}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
          >
            <UserPlus className="w-3.5 h-3.5" />
            新增選手
          </button>
        </div>
      </div>

      {/* 四張全隊摘要 KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">納管選手總數</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {summary.total} <span className="text-xs font-semibold text-slate-500">位</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">點擊下方列切換檢視選手</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">需介入警戒人數</div>
          <div
            className={`text-2xl font-extrabold mt-1 ${
              summary.alertCount > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {summary.alertCount} <span className="text-xs font-semibold text-slate-500">位</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.alertCount > 0 ? '建議檢視疲勞與減量調整' : '目前全隊負荷穩定'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">全隊平均準備度</div>
          <div className="text-2xl font-extrabold text-blue-700 mt-1">
            {summary.avgReadiness}{' '}
            <span className="text-xs font-semibold text-slate-500">/ 100</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">綜合 HRV、TSB、DOMS 與睡眠</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Garmin / Intervals 綁定</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {summary.boundGarmin}{' '}
            <span className="text-xs font-semibold text-slate-500">/ {summary.total}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">可於選手編輯視窗設定金鑰</div>
        </div>
      </div>

      {/* 全隊高密度監控總表 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-slate-800">
            <Activity className="w-4 h-4 text-blue-600" />
            <span>選手即時準備度與負荷清單</span>
            <div className="inline-flex flex-wrap gap-1 ml-1">
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                  groupFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                全部
              </button>
              {trainingGroups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupFilter(g.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                    groupFilter === g.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {g.short_name}
                </button>
              ))}
            </div>
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filterAlertOnly}
              onChange={(e) => setFilterAlertOnly(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-blue-600"
            />
            僅顯示有警戒訊號選手
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 bg-white">
                <th className="py-2.5 px-3">選手 / 主項</th>
                <th className="py-2.5 px-3 text-center">準備度</th>
                <th className="py-2.5 px-3">雙錨點 (MAS / ASR)</th>
                <th className="py-2.5 px-3">PMC (CTL / ATL / TSB)</th>
                <th className="py-2.5 px-3 text-center">ACWR</th>
                <th className="py-2.5 px-3">晨間 HRV / RHR</th>
                <th className="py-2.5 px-3">主觀 DOMS / 傷病</th>
                <th className="py-2.5 px-3">Garmin 狀態</th>
                <th className="py-2.5 px-3 text-right">快捷操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs tabular-nums">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    無符合篩選條件之選手
                  </td>
                </tr>
              ) : (
                rows.map(({ athlete, mas, phys }) => {
                  const score = phys.readinessEval.readinessScore;
                  const status = phys.readinessEval.verdictStatus;
                  const painCount = (athlete.injuryStatus || []).filter(
                    (i) => i.level === 'pain'
                  ).length;
                  const tightCount = (athlete.injuryStatus || []).filter(
                    (i) => i.level === 'tight'
                  ).length;
                  const isBound = Boolean(athlete.intervalsApiKey);
                  const isSyncing = syncingAthleteId === athlete.id;

                  return (
                    <tr key={athlete.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-slate-900">{athlete.name}</span>
                          {athlete.grade && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                              {athlete.grade}
                            </span>
                          )}
                          {(() => {
                            const grp = groupMap.get(athlete.groupId || 'distance');
                            if (!grp) return null;
                            const cls = GROUP_BADGE_LIGHT[grp.color] || GROUP_BADGE_LIGHT.blue;
                            return (
                              <span className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${cls}`}>
                                {grp.short_name}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {athlete.sex === 'female' ? '女' : '男'} {athlete.age}歲 · {athlete.mainEvent} · {mas.effectiveLabel}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-extrabold text-xs border ${
                            status === 'red'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : status === 'normal'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {status === 'red' && <ShieldAlert className="w-3.5 h-3.5" />}
                          {score}/100
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">
                          MAS {mas.mas.toFixed(2)} m/s
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <span>ASR {mas.asr.toFixed(2)} m/s</span>
                          {athlete.mssStatus === 'estimated' && (
                            <span className="px-1 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              MSS估
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">
                          {phys.pmc.ctl} / {phys.pmc.atl}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            phys.pmc.tsb < -25 ? 'text-rose-600' : 'text-slate-500'
                          }`}
                        >
                          TSB {phys.pmc.tsb >= 0 ? '+' : ''}
                          {phys.pmc.tsb}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-extrabold border ${acwrBadgeClass(
                            phys.pmc.acwr
                          )}`}
                        >
                          {phys.pmc.acwr.toFixed(2)}
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        <div
                          className={`font-bold ${
                            phys.hrv.hrvStatus === 'red' ? 'text-rose-600' : 'text-slate-800'
                          }`}
                        >
                          {phys.hrv.hasMeasuredHrv !== false
                            ? `HRV ${phys.hrv.todayRmssd} ms`
                            : 'HRV 待實測'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          通道 {phys.hrv.swcLow}–{phys.hrv.swcHigh}｜RHR {phys.hrv.todayRhr}
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">
                          DOMS {phys.subjective.doms}/5 · CR10 {phys.subjective.cr10}
                        </div>
                        <div className="text-[11px]">
                          {painCount > 0 ? (
                            <span className="text-rose-600 font-bold">疼痛部位 {painCount} 處</span>
                          ) : tightCount > 0 ? (
                            <span className="text-amber-700 font-semibold">
                              緊繃部位 {tightCount} 處
                            </span>
                          ) : (
                            <span className="text-emerald-700">無回報不適</span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        {isBound ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <Watch className="w-3 h-3" />
                              已綁定 ({athlete.intervalsAthleteId || '自動解析'})
                            </span>
                            <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                              <span>
                                {athlete.lastGarminSyncAt
                                  ? `同步 ${athlete.lastGarminSyncAt.slice(5, 16).replace('T', ' ')}`
                                  : '尚未同步'}
                              </span>
                              <button
                                type="button"
                                onClick={() => openSyncAuditDrawer(athlete.id)}
                                className="text-blue-600 font-bold hover:underline"
                              >
                                檢核表
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAthleteModalState({ open: true, athlete })}
                            className="text-[11px] font-bold text-blue-600 hover:underline"
                          >
                            + 綁定 Intervals.icu
                          </button>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAthleteId(athlete.id);
                              navigate('/coach/workouts');
                            }}
                            className="inline-flex items-center gap-1 px-2 h-7 rounded border border-slate-200 bg-white hover:bg-slate-900 hover:text-white font-bold text-[11px]"
                            title="切換至此選手開立課表"
                          >
                            <LayoutGrid className="w-3 h-3" />
                            課表
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAthleteId(athlete.id);
                              navigate('/coach/monitor');
                            }}
                            className="inline-flex items-center gap-1 px-2 h-7 rounded border border-slate-200 bg-white hover:bg-blue-600 hover:text-white font-bold text-[11px]"
                            title="檢視 28 項生理監控"
                          >
                            <HeartPulse className="w-3 h-3" />
                            監控
                          </button>
                          <button
                            type="button"
                            disabled={isSyncing}
                            onClick={() => syncAthleteGarmin(athlete.id)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded border border-slate-200 bg-white hover:bg-blue-50 text-blue-700 disabled:opacity-50"
                            title="同步 Garmin 活動"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setAthleteModalState({ open: true, athlete })}
                            className="inline-flex items-center justify-center w-7 h-7 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600"
                            title="編輯選手資料"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
