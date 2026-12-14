import React, { useMemo, useState } from 'react';
import { Award, Check, Flag, Plus, Sliders, Trash2, Trophy } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  AthleteBibBadge,
  TrackEightLanesStrip,
  TrackMasthead,
  WindGaugeBadge,
} from '../../components/ui/TrackPrimitives';
import {
  buildTeamPbWall,
  DEFAULT_QUALIFYING_STANDARDS,
  DEFAULT_RACE_DAY_CUES,
  evaluateAthleteResults,
  isWindAffectedEvent,
} from '../../engine/seasonEngine';
import { todayTaipei } from '../../utils/taipeiDate';

const COMMON_EVENTS = [
  '100m',
  '200m',
  '400m',
  '800m',
  '1500m',
  '3000m',
  '2000m障礙',
  '100mH',
  '110mH',
  '400mH',
  '跳遠',
  '三級跳',
  '跳高',
  '撐竿跳',
];

export default function CompetitionResultsPage() {
  const {
    athletes,
    trainingGroups,
    currentAthlete,
    appConfig,
    updateAppConfig,
    competitionResults,
    handleAddCompetitionResult,
    handleDeleteCompetitionResult,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState('pb_wall'); // 'pb_wall' | 'log_results' | 'standards'
  const [groupFilter, setGroupFilter] = useState('all');

  // 新增官方賽事成績表單狀態
  const [athleteId, setAthleteId] = useState(currentAthlete?.id || athletes[0]?.id || '');
  const [meetName, setMeetName] = useState(
    appConfig?.competitions?.[0]?.name || '臺北市中等學校運動會'
  );
  const [meetDate, setMeetDate] = useState(() => todayTaipei());
  const [event, setEvent] = useState(currentAthlete?.mainEvent || '100m');
  const [markRaw, setMarkRaw] = useState('');
  const [wind, setWind] = useState('');
  const [round, setRound] = useState('決賽');
  const [place, setPlace] = useState('');
  const [notes, setNotes] = useState('');

  // 新增達標標準狀態
  const [stdLabel, setStdLabel] = useState('全中運參賽標準');
  const [stdSex, setStdSex] = useState('male');
  const [stdEvent, setStdEvent] = useState('100m');
  const [stdMark, setStdMark] = useState('');

  const standards = useMemo(
    () =>
      Array.isArray(appConfig?.qualifying_standards) && appConfig.qualifying_standards.length > 0
        ? appConfig.qualifying_standards
        : DEFAULT_QUALIFYING_STANDARDS,
    [appConfig?.qualifying_standards]
  );

  const raceDayCues = appConfig?.race_day_cues || DEFAULT_RACE_DAY_CUES;

  const pbWallSections = useMemo(
    () => buildTeamPbWall(athletes, competitionResults, standards),
    [athletes, competitionResults, standards]
  );

  const filteredSections = useMemo(() => {
    if (groupFilter === 'all') return pbWallSections;
    return pbWallSections
      .map((sec) => ({
        ...sec,
        entries: sec.entries.filter((e) => e.groupId === groupFilter),
      }))
      .filter((sec) => sec.entries.length > 0);
  }, [pbWallSections, groupFilter]);

  const qualifiedCount = useMemo(() => {
    const ids = new Set();
    for (const sec of pbWallSections) {
      for (const e of sec.entries) {
        if (e.qualifying?.qualified) ids.add(`${e.athleteId}-${e.event}`);
      }
    }
    return ids.size;
  }, [pbWallSections]);

  // 彙整全隊所有官方紀錄列表（按日期新→舊）
  const allEnrichedRecords = useMemo(() => {
    const athMap = new Map(athletes.map((a) => [a.id, a]));
    const byAth = new Map();
    for (const r of competitionResults || []) {
      const aid = r.athlete_id || r.athleteId;
      if (!aid) continue;
      const list = byAth.get(aid) || [];
      list.push(r);
      byAth.set(aid, list);
    }
    for (const a of athletes) {
      const extra = a.specialtyMetrics?.competitionResults || [];
      if (extra.length > 0) {
        const list = byAth.get(a.id) || [];
        const ids = new Set(list.map((x) => x.id));
        for (const item of extra) {
          if (!ids.has(item.id)) list.push(item);
        }
        byAth.set(a.id, list);
      }
    }

    const out = [];
    for (const [aid, list] of byAth.entries()) {
      const ath = athMap.get(aid);
      if (!ath) continue;
      const { records } = evaluateAthleteResults(list, ath);
      for (const rec of records) {
        out.push({
          ...rec,
          athleteName: ath.name,
          classSeat: ath.classSeat || '',
          groupId: ath.groupId || 'distance',
        });
      }
    }
    return out.sort((a, b) => b.meetDate.localeCompare(a.meetDate));
  }, [athletes, competitionResults]);

  const handleSubmitResult = async (e) => {
    e.preventDefault();
    if (!athleteId || !markRaw.trim()) return;
    const saved = await handleAddCompetitionResult({
      athleteId,
      meetName,
      meetDate,
      event,
      markRaw,
      wind: isWindAffectedEvent(event) ? wind : '',
      round,
      place,
      notes,
    });
    if (saved) {
      setMarkRaw('');
      setPlace('');
      setNotes('');
    }
  };

  const handleAddStandard = async (e) => {
    e.preventDefault();
    if (!stdEvent.trim() || !stdMark.trim()) return;
    const id = `std-${stdSex}-${stdEvent}-${Date.now()}`;
    const filtered = standards.filter(
      (s) => !(s.event === stdEvent.trim() && s.sex === stdSex)
    );
    const next = [
      {
        id,
        label: stdLabel.trim() || '參賽達標線',
        sex: stdSex,
        event: stdEvent.trim(),
        mark: stdMark.trim(),
      },
      ...filtered,
    ];
    await updateAppConfig({ qualifying_standards: next }, { silent: true });
    setStdMark('');
    showToast(`已更新 ${stdSex === 'female' ? '女子' : '男子'} ${stdEvent} 達標門檻`);
  };

  const handleDeleteStandard = async (id) => {
    const next = standards.filter((s) => s.id !== id);
    await updateAppConfig({ qualifying_standards: next }, { silent: true });
    showToast('已移除該項達標門檻');
  };

  const handleUpdateCue = (grpKey, idx, text) => {
    const base = Array.isArray(raceDayCues[grpKey])
      ? [...raceDayCues[grpKey]]
      : [...(DEFAULT_RACE_DAY_CUES[grpKey] || [])];
    base[idx] = text;
    updateAppConfig(
      {
        race_day_cues: {
          ...raceDayCues,
          [grpKey]: base,
        },
      },
      { silent: true }
    );
  };

  return (
    <div className="space-y-4">
      <TrackMasthead
        kicker="賽事成績與 PB 紀錄"
        title="官方賽事成績庫、達標對照與隊內 PB 牆"
        subtitle="記錄歷場正式賽會成績與風速、自動標記合規 PB / SB，並即時計算每位選手距離全中運或市中運達標線的秒數／公分差距。"
        mark="trophy"
        metaRight={`達標人次 ${qualifiedCount} 項 · 歷史紀錄 ${allEnrichedRecords.length} 筆`}
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'pb_wall', label: '隊內 PB 榮譽牆', icon: Trophy },
              { id: 'log_results', label: '登錄賽事成績', icon: Plus },
              { id: 'standards', label: '達標門檻與比賽提示', icon: Sliders },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xs text-xs font-bold border transition ${
                    active
                      ? 'bg-track text-white border-track'
                      : 'bg-surface text-ink border-line hover:bg-subtle'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        }
      />

      {/* 分頁 1：隊內 PB 榮譽榜 (Championship Broadsheet PB Wall) */}
      {activeTab === 'pb_wall' && (
        <div className="space-y-4">
          <div className="field-sheet overflow-hidden">
            <TrackEightLanesStrip caption="明德田徑隊・個人最佳與達標進度" dark />
            <div className="px-4 py-2.5 bg-surface flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold uppercase text-muted mr-1">
                  FILTER GROUP:
                </span>
                <button
                  type="button"
                  onClick={() => setGroupFilter('all')}
                  className={`px-2.5 py-1 rounded-xs font-bold border ${
                    groupFilter === 'all'
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink border-line hover:bg-subtle'
                  }`}
                >
                  全隊項目
                </button>
                {trainingGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGroupFilter(g.id)}
                    className={`px-2.5 py-1 rounded-xs font-bold border ${
                      groupFilter === g.id
                        ? 'bg-ink text-white border-ink'
                        : 'bg-paper text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('log_results')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-track text-white font-bold hover:bg-track-dark"
              >
                <Plus className="w-3.5 h-3.5" />
                新增正式賽成績
              </button>
            </div>
          </div>

          {filteredSections.length === 0 ? (
            <div className="field-sheet p-8 text-center space-y-2">
              <div className="font-editorial-title text-lg font-bold text-ink">
                尚無已登錄之專項最佳紀錄
              </div>
              <p className="text-xs text-muted">
                請點擊右上角「登錄賽事成績」新增正式比賽紀錄，或在選手個人資料填入 PB，系統將自動生成各項目榮譽榜與達標進度條。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredSections.map((sec) => (
                <section key={sec.event} className="field-sheet overflow-hidden num-precision">
                  <div className="px-4 py-2.5 bg-ink text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-split" />
                      <h2 className="font-scoreboard text-xl font-extrabold tracking-wide">
                        {sec.event}
                      </h2>
                    </div>
                    <span className="font-mono text-[10px] text-white/70 uppercase">
                      {sec.entries.length} ATHLETES
                    </span>
                  </div>
                  <div className="photo-finish-rule" />
                  <div className="divide-y divide-line">
                    {sec.entries.map((entry, idx) => {
                      const q = entry.qualifying;
                      return (
                        <div key={`${entry.athleteId}-${sec.event}`} className="px-4 py-2.5 spec-table-row space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-5 h-5 rounded-xs font-scoreboard text-sm font-extrabold flex items-center justify-center shrink-0 ${
                                  idx === 0
                                    ? 'bg-track text-white'
                                    : idx === 1
                                      ? 'bg-ink text-white'
                                      : 'bg-subtle text-ink border border-line'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <AthleteBibBadge
                                code="MD"
                                number={entry.classSeat || String(idx + 1).padStart(2, '0')}
                              />
                              <span className="font-bold text-sm text-ink truncate">
                                {entry.athleteName}
                              </span>
                              {entry.grade && (
                                <span className="font-mono text-[10px] text-muted">{entry.grade}</span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {entry.record.wind !== null && (
                                <WindGaugeBadge wind={entry.record.wind} />
                              )}
                              {entry.record.isSb && (
                                <span className="px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/40 font-mono text-[10px] font-bold">
                                  SB
                                </span>
                              )}
                              <span className="px-1.5 py-0.5 rounded-xs bg-ink text-split font-mono text-[10px] font-bold">
                                PB
                              </span>
                              <span className="font-scoreboard text-2xl font-extrabold text-ink">
                                {entry.record.formattedMark}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-muted truncate">
                              {entry.record.meetName}
                              {entry.record.meetDate ? ` · ${entry.record.meetDate}` : ''}
                            </span>
                            {q?.hasStandard && (
                              <span
                                className={`font-mono font-bold ${
                                  q.qualified ? 'text-turf' : 'text-track'
                                }`}
                              >
                                {q.gapText}
                              </span>
                            )}
                          </div>

                          {q?.hasStandard && (
                            <div className="h-1.5 bg-subtle rounded-xs overflow-hidden">
                              <div
                                style={{ width: `${q.progressPct}%` }}
                                className={`h-full ${q.qualified ? 'bg-turf' : 'bg-track'}`}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 分頁 2：官方賽事成績登錄與歷史清單 */}
      {activeTab === 'log_results' && (
        <div className="space-y-4">
          <form onSubmit={handleSubmitResult} className="field-sheet p-4 space-y-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-track">
                  OFFICIAL RESULT ENTRY
                </div>
                <h2 className="font-editorial-title text-base font-bold text-ink">
                  登錄正式賽會成績（自動判定風速合規與刷新 PB / SB）
                </h2>
              </div>
              {Array.isArray(appConfig?.competitions) && appConfig.competitions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] text-muted">帶入行事曆賽會：</span>
                  {appConfig.competitions.slice(0, 4).map((c) => (
                    <button
                      key={c.id || c.name}
                      type="button"
                      onClick={() => {
                        setMeetName(c.name);
                        if (c.date) setMeetDate(c.date);
                      }}
                      className="px-2 py-1 rounded-xs border border-line bg-paper hover:bg-subtle font-bold text-ink"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="font-bold text-ink">選手</span>
                <select
                  value={athleteId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAthleteId(nextId);
                    const found = athletes.find((a) => a.id === nextId);
                    if (found?.mainEvent) setEvent(found.mainEvent);
                  }}
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
                >
                  {athletes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}（{a.grade || '隊員'} · {a.mainEvent || '田徑'}）
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">賽會名稱</span>
                <input
                  type="text"
                  required
                  value={meetName}
                  onChange={(e) => setMeetName(e.target.value)}
                  placeholder="如 115年全國中等學校運動會"
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-medium text-ink"
                />
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">比賽日期</span>
                <input
                  type="date"
                  required
                  value={meetDate}
                  onChange={(e) => setMeetDate(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono text-ink"
                />
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">參賽項目</span>
                <input
                  type="text"
                  list="md-track-events-list"
                  required
                  value={event}
                  onChange={(e) => setEvent(e.target.value)}
                  placeholder="如 100m / 1500m / 跳遠"
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
                />
                <datalist id="md-track-events-list">
                  {COMMON_EVENTS.map((ev) => (
                    <option key={ev} value={ev} />
                  ))}
                </datalist>
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">官方成績（秒 / 分:秒 / 公尺）</span>
                <input
                  type="text"
                  required
                  value={markRaw}
                  onChange={(e) => setMarkRaw(e.target.value)}
                  placeholder="如 11.42 或 4:15.30 或 6.24"
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
                />
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">
                  風速 m/s {isWindAffectedEvent(event) ? '（選填，> +2.0 標超風速）' : '（本項不計風速）'}
                </span>
                <input
                  type="number"
                  step="0.1"
                  disabled={!isWindAffectedEvent(event)}
                  value={isWindAffectedEvent(event) ? wind : ''}
                  onChange={(e) => setWind(e.target.value)}
                  placeholder="如 +1.2 或 -0.5"
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono text-ink disabled:opacity-45"
                />
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">賽別／名次</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={round}
                    onChange={(e) => setRound(e.target.value)}
                    className="h-9 px-2 rounded-xs border border-line bg-surface font-medium text-ink"
                  >
                    <option value="預賽">預賽</option>
                    <option value="準決賽">準決賽</option>
                    <option value="決賽">決賽</option>
                    <option value="測驗賽">隊內測驗</option>
                  </select>
                  <input
                    type="text"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder="如 第2名"
                    className="h-9 px-2 rounded-xs border border-line bg-surface font-medium text-ink"
                  />
                </div>
              </label>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full h-9 rounded-xs bg-track hover:bg-track-dark text-white font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  儲存官方成績
                </button>
              </div>
            </div>
          </form>

          {/* 歷場賽事成績規格表 */}
          <section className="field-sheet overflow-hidden">
            <div className="px-4 py-2.5 bg-ink text-white flex items-center justify-between text-xs">
              <span className="font-bold">歷場正式賽會成績總表</span>
              <span className="font-mono text-[11px] text-white/70">
                共 {allEnrichedRecords.length} 筆紀錄
              </span>
            </div>
            {allEnrichedRecords.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                尚未登錄任何正式賽會紀錄，於上方表單新增後將自動建立選手成績時間軸。
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse num-precision">
                  <thead>
                    <tr className="bg-paper border-b border-line font-mono text-[10px] uppercase text-muted">
                      <th className="py-2 px-3">日期</th>
                      <th className="py-2 px-3">賽會／賽別</th>
                      <th className="py-2 px-3">選手</th>
                      <th className="py-2 px-3">項目</th>
                      <th className="py-2 px-3">官方成績</th>
                      <th className="py-2 px-3">風速</th>
                      <th className="py-2 px-3">名次／印記</th>
                      <th className="py-2 px-3 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {allEnrichedRecords.map((rec) => (
                      <tr key={rec.id} className="spec-table-row">
                        <td className="py-2 px-3 font-mono text-muted">{rec.meetDate}</td>
                        <td className="py-2 px-3 font-medium text-ink">
                          {rec.meetName}
                          {rec.round ? <span className="ml-1 text-muted">({rec.round})</span> : null}
                        </td>
                        <td className="py-2 px-3 font-bold text-ink">{rec.athleteName}</td>
                        <td className="py-2 px-3 font-mono font-bold text-ink">{rec.event}</td>
                        <td className="py-2 px-3 font-scoreboard text-lg font-extrabold text-ink">
                          {rec.formattedMark}
                        </td>
                        <td className="py-2 px-3">
                          {rec.wind !== null ? <WindGaugeBadge wind={rec.wind} /> : '--'}
                        </td>
                        <td className="py-2 px-3 space-x-1">
                          {rec.place && (
                            <span className="px-1.5 py-0.5 rounded-xs bg-paper border border-line font-bold text-ink">
                              {rec.place}
                            </span>
                          )}
                          {rec.isPb && (
                            <span className="px-1.5 py-0.5 rounded-xs bg-ink text-split font-mono text-[10px] font-bold">
                              PB
                            </span>
                          )}
                          {rec.isSb && (
                            <span className="px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/40 font-mono text-[10px] font-bold">
                              SB
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteCompetitionResult(rec.id, rec.athleteId)}
                            className="p-1 rounded-xs text-muted hover:text-track hover:bg-track-tint"
                            title="移至垃圾桶（支援 8 秒復原）"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* 分頁 3：達標門檻設定 ＋ 比賽日教練 3 條賽中提示管理 */}
      {activeTab === 'standards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {/* 左欄：各組達標門檻設定 */}
          <section className="field-sheet p-4 space-y-3.5">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-track">
                QUALIFYING STANDARDS
              </div>
              <h2 className="font-editorial-title text-base font-bold text-ink">
                全中運／市中運達標標準設定
              </h2>
              <p className="text-[11px] text-muted mt-0.5">
                系統會自動於「全隊戰情總覽」、「隊內 PB 牆」與「選手手機首頁」計算每位選手距離此門檻還差幾秒或幾公分。
              </p>
            </div>

            <form onSubmit={handleAddStandard} className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 bg-paper border border-line rounded-xs">
              <input
                type="text"
                value={stdLabel}
                onChange={(e) => setStdLabel(e.target.value)}
                placeholder="門檻名稱"
                className="col-span-2 sm:col-span-2 h-8 px-2 rounded-xs border border-line bg-surface font-medium text-ink"
              />
              <select
                value={stdSex}
                onChange={(e) => setStdSex(e.target.value)}
                className="h-8 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
              >
                <option value="male">國男／男子</option>
                <option value="female">國女／女子</option>
              </select>
              <input
                type="text"
                list="md-track-events-list"
                value={stdEvent}
                onChange={(e) => setStdEvent(e.target.value)}
                placeholder="項目 (100m)"
                className="h-8 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
              />
              <div className="col-span-2 sm:col-span-1 flex gap-1">
                <input
                  type="text"
                  value={stdMark}
                  onChange={(e) => setStdMark(e.target.value)}
                  placeholder="11.45"
                  className="w-full h-8 px-2 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
                />
                <button
                  type="submit"
                  className="px-2.5 h-8 rounded-xs bg-track text-white font-bold shrink-0 hover:bg-track-dark"
                >
                  儲存
                </button>
              </div>
            </form>

            <div className="max-h-96 overflow-y-auto border border-line rounded-xs divide-y divide-line num-precision">
              {standards.map((s) => (
                <div key={s.id} className="px-3 py-2 flex items-center justify-between gap-2 spec-table-row">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] font-bold border ${
                        s.sex === 'female'
                          ? 'bg-track-tint text-track border-track/35'
                          : 'bg-turf-tint text-turf border-turf/35'
                      }`}
                    >
                      {s.sex === 'female' ? '女子' : '男子'}
                    </span>
                    <span className="font-bold text-ink">{s.event}</span>
                    <span className="text-muted text-[11px]">{s.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-scoreboard text-lg font-bold text-ink">{s.mark}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteStandard(s.id)}
                      className="p-1 text-muted hover:text-track"
                      title="刪除此門檻"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 右欄：比賽日模式「教練 3 條賽中提示」編輯器 */}
          <section className="field-sheet p-4 space-y-3.5">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-track">
                RACE-DAY COACH CUES
              </div>
              <h2 className="font-editorial-title text-base font-bold text-ink">
                選手手機「比賽日模式」教練 3 條賽中技術提示
              </h2>
              <p className="text-[11px] text-muted mt-0.5">
                選手於校外比賽開啟手機「檢錄倒推熱身時間軸」時，底部會直接顯示對應組別的 3 條簡短賽中技術重點。
              </p>
            </div>

            {[
              { key: 'sprint', title: '短跑／欄架組賽中提示' },
              { key: 'jumps', title: '跳部（跳遠／三級跳／跳高）賽中提示' },
              { key: 'distance', title: '中長跑組賽中提示' },
            ].map((grp) => {
              const cues = Array.isArray(raceDayCues[grp.key])
                ? raceDayCues[grp.key]
                : DEFAULT_RACE_DAY_CUES[grp.key];
              return (
                <div key={grp.key} className="p-3 bg-paper border border-line rounded-xs space-y-2">
                  <div className="inline-flex items-center gap-1.5 font-bold text-ink">
                    <Flag className="w-3.5 h-3.5 text-track" />
                    <span>{grp.title}</span>
                  </div>
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-muted w-4">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={cues[idx] || ''}
                        onChange={(e) => handleUpdateCue(grp.key, idx, e.target.value)}
                        className="flex-1 h-8 px-2.5 rounded-xs border border-line bg-surface text-ink"
                      />
                    </div>
                  ))}
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
