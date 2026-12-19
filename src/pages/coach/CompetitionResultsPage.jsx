import NumberInput from '../../components/common/NumberInput';
import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ClipboardPaste,
  Edit3,
  Flag,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  AthleteBibBadge,
  TrackEightLanesStrip,
  TrackMasthead,
  WindGaugeBadge,
} from '../../components/ui/TrackPrimitives';
import {
  DEFAULT_RACE_DAY_CUES,
  evaluateAthleteResults,
  isWindAffectedEvent,
} from '../../engine/seasonEngine';
import {
  QUALIFYING_STANDARDS_116_META,
  QUALIFYING_STANDARDS_116_VERSION,
  buildQualifyingStandardRows116,
} from '../../data/qualifyingStandards116';
import {
  buildAnnualRecordsBoard,
  getAvailableRecordYears,
} from '../../features/results/annualRecordsModel';
import { isRelayEvent, resolveRelayMembers } from '../../features/results/relayUtils';
import {
  matchParsedResultsToAthletes,
  parseMeetResultPaste,
} from '../../features/results/meetResultPasteParser';
import {
  PRESET_TAIPEI_MEET_DEFAULT_NAME,
  PRESET_TAIPEI_MEET_RESULTS_TEXT,
} from '../../data/presetMeetResults';
import { todayTaipei } from '../../utils/taipeiDate';

const COMMON_EVENTS = [
  '100m',
  '200m',
  '400m',
  '800m',
  '1500m',
  '3000m',
  '100mH',
  '110mH',
  '400mH',
  '2000m障礙',
  '3000m競走',
  '4x100m接力',
  '4x400m接力',
  '4x100m混合接力',
  '4x400m混合接力',
  '跳高',
  '跳遠',
  '撐竿跳高',
  '鉛球',
  '鐵餅',
  '標槍',
  '鏈球',
  '全能運動',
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
    handleBatchImportCompetitionResults,
    handleDeleteCompetitionResult,
    showToast,
  } = useApp();

  const currentYear = useMemo(() => todayTaipei().slice(0, 4), []);

  const [activeTab, setActiveTab] = useState('annual_records'); // 'annual_records' | 'log_results' | 'standards'
  const [selectedSex, setSelectedSex] = useState('male'); // 'male' | 'female'
  const [selectedYear, setSelectedYear] = useState(currentYear); // '2026' | ... | 'all'
  const [groupFilter, setGroupFilter] = useState('all');
  const [stdSexFilter, setStdSexFilter] = useState('all'); // 'all' | 'male' | 'female'

  // 田徑隊最高紀錄（隊史紀錄）行內編輯狀態
  const [editingTeamRecordKey, setEditingTeamRecordKey] = useState(null);
  const [trMark, setTrMark] = useState('');
  const [trHolder, setTrHolder] = useState('');
  const [trYear, setTrYear] = useState('');
  const [trMeet, setTrMeet] = useState('');

  // 新增官方賽事成績表單狀態
  const [athleteId, setAthleteId] = useState(currentAthlete?.id || athletes[0]?.id || '');
  const [relayLegs, setRelayLegs] = useState(['', '', '', '']);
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
  const [stdLabel, setStdLabel] = useState('116年全中運參賽標準');
  const [stdSex, setStdSex] = useState('male');
  const [stdEvent, setStdEvent] = useState('100m');
  const [stdMark, setStdMark] = useState('');

  // 批次貼上官方成績單匯入狀態
  const [batchPasteText, setBatchPasteText] = useState('');
  const [batchMeetName, setBatchMeetName] = useState(PRESET_TAIPEI_MEET_DEFAULT_NAME);
  const [batchMeetDate, setBatchMeetDate] = useState(() => todayTaipei());
  const [batchAutoCreate, setBatchAutoCreate] = useState(true);
  const [batchImporting, setBatchImporting] = useState(false);

  const batchPreview = useMemo(() => {
    if (!batchPasteText.trim()) return null;
    const parsed = parseMeetResultPaste(batchPasteText);
    return matchParsedResultsToAthletes(parsed, athletes);
  }, [batchPasteText, athletes]);

  const standards = useMemo(
    () =>
      Array.isArray(appConfig?.qualifying_standards) && appConfig.qualifying_standards.length > 0
        ? appConfig.qualifying_standards
        : buildQualifyingStandardRows116(),
    [appConfig?.qualifying_standards]
  );

  const teamRecords = useMemo(
    () =>
      appConfig?.team_records && typeof appConfig.team_records === 'object'
        ? appConfig.team_records
        : {},
    [appConfig?.team_records]
  );

  const raceDayCues = appConfig?.race_day_cues || DEFAULT_RACE_DAY_CUES;

  const availableYears = useMemo(
    () => getAvailableRecordYears(athletes, competitionResults, currentYear),
    [athletes, competitionResults, currentYear]
  );

  const maleBoard = useMemo(
    () =>
      buildAnnualRecordsBoard({
        athletes,
        results: competitionResults,
        standards,
        teamRecords,
        sex: 'male',
        year: selectedYear,
        groupFilter,
      }),
    [athletes, competitionResults, standards, teamRecords, selectedYear, groupFilter]
  );

  const femaleBoard = useMemo(
    () =>
      buildAnnualRecordsBoard({
        athletes,
        results: competitionResults,
        standards,
        teamRecords,
        sex: 'female',
        year: selectedYear,
        groupFilter,
      }),
    [athletes, competitionResults, standards, teamRecords, selectedYear, groupFilter]
  );

  const activeBoard = selectedSex === 'female' ? femaleBoard : maleBoard;
  const totalQualifiedCount = maleBoard.qualifiedEntries + femaleBoard.qualifiedEntries;

  const visibleStandards = useMemo(() => {
    if (stdSexFilter === 'all') return standards;
    return standards.filter((s) => s.sex === stdSexFilter);
  }, [standards, stdSexFilter]);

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

  const openTeamRecordEditor = (sec) => {
    setEditingTeamRecordKey(sec.teamRecordKey);
    setTrMark(sec.teamRecord?.mark || '');
    setTrHolder(sec.teamRecord?.holderName || '');
    setTrYear(sec.teamRecord?.year || '');
    setTrMeet(sec.teamRecord?.meetName || '');
  };

  const closeTeamRecordEditor = () => {
    setEditingTeamRecordKey(null);
    setTrMark('');
    setTrHolder('');
    setTrYear('');
    setTrMeet('');
  };

  const handleSaveTeamRecord = async (e, sec) => {
    e.preventDefault();
    const markClean = trMark.trim();
    const holderClean = trHolder.trim();
    const yearClean = trYear.trim();
    const meetClean = trMeet.trim();

    const nextRecords = { ...teamRecords };
    if (!markClean && !holderClean && !yearClean && !meetClean) {
      delete nextRecords[sec.teamRecordKey];
    } else {
      nextRecords[sec.teamRecordKey] = {
        mark: markClean,
        holderName: holderClean,
        year: yearClean,
        meetName: meetClean,
        updatedDate: todayTaipei(),
      };
    }

    const ok = await updateAppConfig({ team_records: nextRecords }, { silent: true });
    if (ok) {
      showToast(
        `已更新${sec.sex === 'female' ? '國女組' : '國男組'} ${sec.event} 田徑隊最高紀錄`
      );
      closeTeamRecordEditor();
    }
  };

  const handleClearTeamRecord = async (sec) => {
    const nextRecords = { ...teamRecords };
    delete nextRecords[sec.teamRecordKey];
    const ok = await updateAppConfig({ team_records: nextRecords }, { silent: true });
    if (ok) {
      showToast(`已清除 ${sec.event} 隊史紀錄`);
      closeTeamRecordEditor();
    }
  };

  const handleQuickLogForEvent = (evtName) => {
    setEvent(evtName);
    const matchingAth = athletes.find(
      (a) => (a.sex === 'female' ? 'female' : 'male') === selectedSex
    );
    if (matchingAth) setAthleteId(matchingAth.id);
    setActiveTab('log_results');
  };

  const handleSubmitResult = async (e) => {
    e.preventDefault();
    const relay = isRelayEvent(event);
    const chosenRelayIds = relay ? relayLegs.filter(Boolean) : [];
    const primaryAthId = relay ? chosenRelayIds[0] || athleteId : athleteId;
    if (!primaryAthId || !markRaw.trim()) return;
    const relayNames = relay
      ? chosenRelayIds.map((id) => athletes.find((a) => a.id === id)?.name).filter(Boolean)
      : [];
    const saved = await handleAddCompetitionResult({
      athleteId: primaryAthId,
      relayAthleteIds: relay ? chosenRelayIds : undefined,
      relayMembers: relay && relayNames.length > 0 ? relayNames : undefined,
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
      if (relay) setRelayLegs(['', '', '', '']);
    }
  };

  const handleLoadPresetTaipeiMeet = () => {
    setBatchPasteText(PRESET_TAIPEI_MEET_RESULTS_TEXT);
    setBatchMeetName(PRESET_TAIPEI_MEET_DEFAULT_NAME);
    setActiveTab('log_results');
  };

  const handleRunBatchImport = async () => {
    if (!batchPreview || batchPreview.validCount === 0 || batchImporting) return;
    setBatchImporting(true);
    try {
      const res = await handleBatchImportCompetitionResults(batchPreview.rows, {
        meetName: batchMeetName,
        meetDate: batchMeetDate,
        autoCreateMissingAthletes: batchAutoCreate,
      });
      if (res && res.importedCount > 0) {
        setBatchPasteText('');
      }
    } finally {
      setBatchImporting(false);
    }
  };

  const handleAddStandard = async (e) => {
    e.preventDefault();
    if (!stdEvent.trim() || !stdMark.trim()) return;
    const id = `std116-${stdSex === 'female' ? 'g' : 'b'}-${stdEvent.trim()}-${Date.now()}`;
    const filtered = standards.filter(
      (s) => !(s.event === stdEvent.trim() && s.sex === stdSex)
    );
    const next = [
      {
        id,
        label: stdLabel.trim() || '116年全中運參賽標準',
        sex: stdSex,
        event: stdEvent.trim(),
        mark: stdMark.trim(),
        year: '116',
      },
      ...filtered,
    ];
    await updateAppConfig(
      {
        qualifying_standards: next,
        qualifying_standards_version: QUALIFYING_STANDARDS_116_VERSION,
      },
      { silent: true }
    );
    setStdMark('');
    showToast(`已更新 ${stdSex === 'female' ? '國女' : '國男'} ${stdEvent} 達標門檻`);
  };

  const handleResetStandards116 = async () => {
    const fresh = buildQualifyingStandardRows116();
    const ok = await updateAppConfig(
      {
        qualifying_standards: fresh,
        qualifying_standards_version: QUALIFYING_STANDARDS_116_VERSION,
      },
      { silent: true }
    );
    if (ok) {
      showToast('已改成 116 年全中運參賽標準（國中組）');
    }
  };

  const handleDeleteStandard = async (id) => {
    const next = standards.filter((s) => s.id !== id);
    await updateAppConfig(
      {
        qualifying_standards: next,
        qualifying_standards_version: QUALIFYING_STANDARDS_116_VERSION,
      },
      { silent: true }
    );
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
      <datalist id="md-track-events-list">
        {COMMON_EVENTS.map((ev) => (
          <option key={ev} value={ev} />
        ))}
      </datalist>
      <TrackMasthead
        kicker="賽事成績與年度紀錄"
        title="年度紀錄、田徑隊最高紀錄與 116 全中運達標標準"
        subtitle="列出國男、國女所有全中運項目：隊上最高紀錄、今年最佳，以及和 116 年參賽標準差多少。"
        mark="trophy"
        metaRight={`達標人次 ${totalQualifiedCount} 項 · 歷史紀錄 ${allEnrichedRecords.length} 筆`}
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'annual_records', label: '年度紀錄', icon: Trophy },
              { id: 'log_results', label: '登錄賽事成績', icon: Plus },
              { id: 'standards', label: '116 全中運標準與提示', icon: Sliders },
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

      {/* 分頁 1：年度紀錄（分男女生＋田徑隊最高紀錄＋全項目完整顯示） */}
      {activeTab === 'annual_records' && (
        <div className="space-y-4">
          <div className="field-sheet overflow-hidden">
            <TrackEightLanesStrip
              caption={`明德田徑隊・${selectedYear === 'all' ? '歷年最佳' : `${selectedYear} 年度紀錄`}（${selectedSex === 'female' ? '國女組' : '國男組'}）`}
              dark
            />

            {/* 控制列：男女生分組切換 ＋ 年度選擇 ＋ 訓練組別篩選 */}
            <div className="px-4 py-3 bg-surface space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* 男女生分組 */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedSex('male')}
                    className={`px-3.5 h-8 rounded-xs font-bold border transition ${
                      selectedSex === 'male'
                        ? 'bg-ink text-white border-ink'
                        : 'bg-paper text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    國男組（{maleBoard.recordedEvents}/{maleBoard.totalEvents} 項有成績）
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSex('female')}
                    className={`px-3.5 h-8 rounded-xs font-bold border transition ${
                      selectedSex === 'female'
                        ? 'bg-track text-white border-track'
                        : 'bg-paper text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    國女組（{femaleBoard.recordedEvents}/{femaleBoard.totalEvents} 項有成績）
                  </button>
                </div>

                {/* 年度選擇 + 新增按鈕 */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[0.625rem] font-bold uppercase text-muted">
                      年度：
                    </span>
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(e.target.value)}
                      className="h-8 px-2.5 rounded-xs border border-line bg-paper font-mono font-bold text-ink"
                    >
                      {availableYears.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr} 年度
                        </option>
                      ))}
                      <option value="all">歷年全部（PB）</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('log_results')}
                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs bg-track text-white font-bold hover:bg-track-dark"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    新增正式賽成績
                  </button>
                </div>
              </div>

              {/* 訓練組別篩選（僅篩選卡片內選手，不隱藏無成績項目） */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[0.625rem] font-bold uppercase text-muted mr-1">
                    組別篩選:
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
                    全隊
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
                <span className="font-mono text-[0.6875rem] text-muted">
                  共顯示 {activeBoard.totalEvents} 項標準賽事（含尚無成績項目）
                </span>
              </div>
            </div>
          </div>

          {/* 各項目年度紀錄卡片（每個項目皆顯示，無論有無成績） */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeBoard.sections.map((sec) => {
              const isEditingTr = editingTeamRecordKey === sec.teamRecordKey;
              return (
                <section
                  key={`${sec.sex}-${sec.event}`}
                  className="field-sheet overflow-hidden num-precision flex flex-col"
                >
                  {/* 項目頂部標題列 */}
                  <div className="px-4 py-2.5 bg-ink text-white flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-4 h-4 text-split shrink-0" />
                      <h2 className="font-scoreboard text-xl font-extrabold tracking-wide truncate">
                        {sec.event}
                      </h2>
                      {sec.label && sec.label !== sec.event && (
                        <span className="text-[0.6875rem] text-white/70 truncate hidden sm:inline">
                          {sec.label}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {sec.standard?.mark && (
                        <span className="px-2 py-0.5 rounded-xs bg-white/10 border border-white/20 font-mono text-[0.6875rem] font-bold text-split">
                          116全中運 {sec.standard.mark}
                        </span>
                      )}
                      <span className="font-mono text-[0.625rem] text-white/70 uppercase">
                        {sec.entries.length} {sec.isRelay ? '組' : '人'}
                      </span>
                    </div>
                  </div>
                  <div className="photo-finish-rule" />

                  {/* 田徑隊最高紀錄（隊史紀錄）預留欄位 */}
                  <div className="px-4 py-2.5 bg-paper border-b border-line text-xs">
                    {!isEditingTr ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/40 font-mono text-[0.625rem] font-bold shrink-0">
                            田徑隊最高紀錄
                          </span>
                          {sec.teamRecord ? (
                            <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                              <span className="font-scoreboard text-lg font-extrabold text-ink">
                                {sec.teamRecord.mark || '--'}
                              </span>
                              {sec.teamRecord.holderName && (
                                <span className="font-bold text-ink">
                                  {sec.teamRecord.holderName}
                                </span>
                              )}
                              {(sec.teamRecord.year || sec.teamRecord.meetName) && (
                                <span className="text-[0.6875rem] text-muted">
                                  {[sec.teamRecord.year, sec.teamRecord.meetName]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="font-mono text-[0.6875rem] text-muted">
                              尚未登錄（預留欄位）
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openTeamRecordEditor(sec)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-line bg-surface text-[0.6875rem] font-bold text-ink hover:bg-subtle shrink-0"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{sec.teamRecord ? '編輯' : '登錄隊史紀錄'}</span>
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => handleSaveTeamRecord(e, sec)}
                        className="space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[0.625rem] font-bold uppercase text-track">
                            編輯田徑隊最高紀錄（{sec.sex === 'female' ? '國女組' : '國男組'} {sec.event}）
                          </span>
                          <button
                            type="button"
                            onClick={closeTeamRecordEditor}
                            className="p-0.5 text-muted hover:text-ink"
                            title="取消"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          <input
                            type="text"
                            value={trMark}
                            onChange={(e) => setTrMark(e.target.value)}
                            placeholder="成績 (如 11.20)"
                            className="h-8 px-2 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
                          />
                          <input
                            type="text"
                            value={trHolder}
                            onChange={(e) => setTrHolder(e.target.value)}
                            placeholder="保持人姓名"
                            className="h-8 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
                          />
                          <input
                            type="text"
                            value={trYear}
                            onChange={(e) => setTrYear(e.target.value)}
                            placeholder="年度 (如 114年)"
                            className="h-8 px-2 rounded-xs border border-line bg-surface font-mono text-ink"
                          />
                          <input
                            type="text"
                            value={trMeet}
                            onChange={(e) => setTrMeet(e.target.value)}
                            placeholder="賽會名稱 (選填)"
                            className="h-8 px-2 rounded-xs border border-line bg-surface text-ink"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          {sec.teamRecord ? (
                            <button
                              type="button"
                              onClick={() => handleClearTeamRecord(sec)}
                              className="text-[0.6875rem] font-bold text-track hover:underline"
                            >
                              清除此筆隊史紀錄
                            </button>
                          ) : (
                            <span />
                          )}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={closeTeamRecordEditor}
                              className="px-2.5 h-7 rounded-xs border border-line bg-surface font-bold text-ink hover:bg-subtle"
                            >
                              取消
                            </button>
                            <button
                              type="submit"
                              className="px-3 h-7 rounded-xs bg-track text-white font-bold hover:bg-track-dark"
                            >
                              儲存隊史紀錄
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* 年度選手成績列表（無成績時明確顯示佔位列） */}
                  {sec.entries.length === 0 ? (
                    <div className="px-4 py-4 flex items-center justify-between gap-2 text-xs text-muted bg-surface flex-1">
                      <span>
                        {selectedYear === 'all'
                          ? '本項目尚無選手出賽紀錄'
                          : `${selectedYear} 年度尚無出賽成績`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuickLogForEvent(sec.event)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-line bg-paper text-[0.6875rem] font-bold text-ink hover:bg-subtle shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        登錄成績
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-line">
                      {sec.entries.map((entry, idx) => {
                        const q = entry.qualifying;
                        return (
                          <div
                            key={`${entry.athleteId}-${sec.event}`}
                            className="px-4 py-2.5 spec-table-row space-y-1.5"
                          >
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
                                {entry.isRelay && entry.relayMembers?.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                                    {entry.relayMembers.map((member, legIdx) => (
                                      <span
                                        key={`${member}-${legIdx}`}
                                        className="inline-flex items-center gap-1 rounded-xs border border-line bg-paper px-1.5 py-0.5 text-xs font-bold text-ink"
                                      >
                                        <span className="font-mono text-[0.625rem] font-extrabold text-track">
                                          {legIdx + 1}棒
                                        </span>
                                        <span>{member}</span>
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <>
                                    <AthleteBibBadge
                                      code="MD"
                                      number={entry.classSeat || String(idx + 1).padStart(2, '0')}
                                    />
                                    <span className="font-bold text-sm text-ink truncate">
                                      {entry.athleteName}
                                    </span>
                                    {entry.grade && (
                                      <span className="font-mono text-[0.625rem] text-muted">
                                        {entry.grade}
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {entry.record.wind !== null && (
                                  <WindGaugeBadge wind={entry.record.wind} />
                                )}
                                {selectedYear !== 'all' ? (
                                  <span className="px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/40 font-mono text-[0.625rem] font-bold">
                                    {selectedYear}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded-xs bg-ink text-split font-mono text-[0.625rem] font-bold">
                                    PB
                                  </span>
                                )}
                                <span className="font-scoreboard text-2xl font-extrabold text-ink">
                                  {entry.record.formattedMark}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem]">
                              <span className="text-muted truncate">
                                {entry.record.meetName}
                                {entry.record.meetDate ? ` · ${entry.record.meetDate}` : ''}
                                {entry.record.notes && entry.record.notes.startsWith('接力隊員：')
                                  ? ` · ${entry.record.notes}`
                                  : ''}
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
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* 分頁 2：官方賽事成績登錄與歷史清單 */}
      {activeTab === 'log_results' && (
        <div className="space-y-4">
          {/* 批次貼上官方成績單匯入區 */}
          <section className="field-sheet p-4 space-y-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div>
                <div className="font-mono text-[0.625rem] font-bold uppercase tracking-widest text-track">
                  BATCH PASTE IMPORT
                </div>
                <h2 className="font-editorial-title text-base font-bold text-ink">
                  貼上官方成績單批次匯入（支援風速跨行、接力四棒與自動跳過 DQ/DNS/DNF）
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleLoadPresetTaipeiMeet}
                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs border border-track bg-track-tint text-track font-bold hover:bg-track hover:text-white transition"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>帶入北市青年盃／中正盃成績單</span>
                </button>
                {batchPasteText && (
                  <button
                    type="button"
                    onClick={() => setBatchPasteText('')}
                    className="px-2.5 h-8 rounded-xs border border-line bg-paper font-bold text-muted hover:text-ink"
                  >
                    清空
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="font-bold text-ink">賽會名稱</span>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={batchMeetName}
                    onChange={(e) => setBatchMeetName(e.target.value)}
                    placeholder="如 北市中正盃 / 北市青年盃"
                    className="flex-1 h-8 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setBatchMeetName(batchMeetName === '北市中正盃' ? '北市青年盃' : '北市中正盃')
                    }
                    className="px-2 h-8 rounded-xs border border-line bg-paper text-[0.6875rem] font-bold text-ink hover:bg-subtle shrink-0"
                    title="快速切換中正盃／青年盃"
                  >
                    切換名稱
                  </button>
                </div>
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">比賽日期（決定歸屬年度）</span>
                <input
                  type="date"
                  value={batchMeetDate}
                  onChange={(e) => setBatchMeetDate(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
                />
              </label>

              <div className="flex items-end">
                <label className="flex items-center gap-2 h-8 px-2.5 rounded-xs border border-line bg-paper w-full cursor-pointer">
                  <input
                    type="checkbox"
                    checked={batchAutoCreate}
                    onChange={(e) => setBatchAutoCreate(e.target.checked)}
                    className="accent-track"
                  />
                  <span className="font-bold text-ink truncate">
                    自動建立未建檔選手（含性別與主項）
                  </span>
                </label>
              </div>
            </div>

            <textarea
              rows={4}
              value={batchPasteText}
              onChange={(e) => setBatchPasteText(e.target.value)}
              placeholder="直接從大會成績表複製貼上（格式：組別 [Tab] 項目 [Tab] 賽別 [Tab] 學校 [Tab] 號碼姓名 [Tab] 成績，可含跨行風速與接力隊員）..."
              className="w-full p-2.5 rounded-xs border border-line bg-surface font-mono text-[0.6875rem] text-ink"
            />

            {batchPreview && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xs bg-paper border border-line">
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[0.6875rem]">
                    <span className="font-bold text-ink">
                      共解析 {batchPreview.rows.length} 筆
                    </span>
                    <span className="font-bold text-turf">
                      有效成績 {batchPreview.validCount} 筆
                    </span>
                    <span className="text-muted">
                      略過 DQ/DNS/DNF {batchPreview.skippedCount} 筆
                    </span>
                    <span className="text-ink">
                      已配對既選手 {batchPreview.matchedValidCount} 筆
                    </span>
                    {batchPreview.missingAthletes.length > 0 && (
                      <span className="font-bold text-track">
                        未建檔選手 {batchPreview.missingAthletes.length} 位
                        {batchAutoCreate ? '（匯入時自動建檔）' : '（未勾選自動建檔將略過）'}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={batchImporting || batchPreview.validCount === 0}
                    onClick={handleRunBatchImport}
                    className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-xs bg-track hover:bg-track-dark text-white font-bold disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {batchImporting
                        ? '上傳同步中...'
                        : `確認批次上傳（${batchAutoCreate ? batchPreview.validCount : batchPreview.matchedValidCount} 筆）`}
                    </span>
                  </button>
                </div>

                {batchPreview.missingAthletes.length > 0 && (
                  <div className="p-2.5 rounded-xs bg-sand-tint border border-sand/40 text-[0.6875rem] text-ink">
                    <span className="font-bold">名單內尚未建檔之選手：</span>
                    {batchPreview.missingAthletes
                      .map((m) => `${m.name}（${m.sex === 'female' ? '女' : '男'}・${m.mainEvent}）`)
                      .join('、')}
                  </div>
                )}

                <div className="max-h-56 overflow-y-auto border border-line rounded-xs">
                  <table className="w-full text-[0.6875rem] text-left border-collapse num-precision">
                    <thead>
                      <tr className="bg-paper border-b border-line font-mono text-[0.625rem] uppercase text-muted sticky top-0">
                        <th className="py-1.5 px-2.5">組別</th>
                        <th className="py-1.5 px-2.5">項目</th>
                        <th className="py-1.5 px-2.5">賽別</th>
                        <th className="py-1.5 px-2.5">選手／接力</th>
                        <th className="py-1.5 px-2.5">成績</th>
                        <th className="py-1.5 px-2.5">風速</th>
                        <th className="py-1.5 px-2.5">狀態</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {batchPreview.rows.map((row, idx) => (
                        <tr key={`${row.rowIndex}-${idx}`} className="spec-table-row">
                          <td className="py-1.5 px-2.5 font-mono">
                            {row.sex === 'female' ? '國女' : '國男'}
                          </td>
                          <td className="py-1.5 px-2.5 font-bold text-ink">{row.event}</td>
                          <td className="py-1.5 px-2.5 text-muted">{row.round}</td>
                          <td className="py-1.5 px-2.5 font-bold text-ink">
                            {row.isRelay ? row.relayMembers.join('、') : row.athleteName}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono font-bold text-ink">
                            {row.markRaw}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-muted">
                            {row.wind !== null ? `${row.wind > 0 ? '+' : ''}${row.wind.toFixed(1)}` : '--'}
                          </td>
                          <td className="py-1.5 px-2.5">
                            {row.status === 'skipped' ? (
                              <span className="px-1.5 py-0.5 rounded-xs bg-subtle text-muted font-mono">
                                略過：{row.skipReason}
                              </span>
                            ) : row.matchedAthleteId ? (
                              <span className="px-1.5 py-0.5 rounded-xs bg-turf-tint text-turf font-mono font-bold">
                                已配對
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand font-mono font-bold">
                                {batchAutoCreate ? '將自動建檔' : '未建檔'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <form onSubmit={handleSubmitResult} className="field-sheet p-4 space-y-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div>
                <div className="font-mono text-[0.625rem] font-bold uppercase tracking-widest text-track">
                  OFFICIAL RESULT ENTRY
                </div>
                <h2 className="font-editorial-title text-base font-bold text-ink">
                  登錄正式賽會成績（自動判定風速合規與刷新年度紀錄 / PB）
                </h2>
              </div>
              {Array.isArray(appConfig?.competitions) && appConfig.competitions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[0.6875rem] text-muted">帶入行事曆賽會：</span>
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
              {isRelayEvent(event) ? (
                <div className="sm:col-span-2 lg:col-span-4 space-y-1.5 rounded-xs border border-line bg-paper p-3">
                  <div className="font-bold text-ink">
                    接力 4 棒隊員陣容（依序選取第 1～4 棒，將同步記錄完整 4 人名單並更新全隊榜）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {[0, 1, 2, 3].map((legIdx) => (
                      <label key={legIdx} className="space-y-1">
                        <span className="font-mono text-[0.6875rem] font-bold text-track">
                          第 {legIdx + 1} 棒
                        </span>
                        <select
                          value={relayLegs[legIdx]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRelayLegs((prev) => prev.map((x, i) => (i === legIdx ? val : x)));
                          }}
                          className="w-full h-9 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
                        >
                          <option value="">-- 選擇第 {legIdx + 1} 棒 --</option>
                          {athletes.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}（{a.sex === 'female' ? '女' : '男'} · {a.grade || '隊員'}）
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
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
                        {a.name}（{a.sex === 'female' ? '女' : '男'} · {a.grade || '隊員'} ·{' '}
                        {a.mainEvent || '田徑'}）
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="space-y-1">
                <span className="font-bold text-ink">賽會名稱</span>
                <input
                  type="text"
                  required
                  value={meetName}
                  onChange={(e) => setMeetName(e.target.value)}
                  placeholder="如 116年全國中等學校運動會"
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
              </label>

              <label className="space-y-1">
                <span className="font-bold text-ink">官方成績（秒 / 分:秒 / 公尺 / 分數）</span>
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
                  風速 m/s{' '}
                  {isWindAffectedEvent(event) ? '（選填，> +2.0 標超風速）' : '（本項不計風速）'}
                </span>
                <NumberInput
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
              <span className="font-mono text-[0.6875rem] text-white/70">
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
                    <tr className="bg-paper border-b border-line font-mono text-[0.625rem] uppercase text-muted">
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
                          {rec.round ? (
                            <span className="ml-1 text-muted">({rec.round})</span>
                          ) : null}
                        </td>
                        <td className="py-2 px-3 font-bold text-ink">
                          {isRelayEvent(rec.event)
                            ? resolveRelayMembers({
                                relayMembers: rec.relayMembers,
                                notes: rec.notes,
                                fallbackName: rec.athleteName,
                              }).join('・')
                            : rec.athleteName}
                        </td>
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
                            <span className="px-1.5 py-0.5 rounded-xs bg-ink text-split font-mono text-[0.625rem] font-bold">
                              PB
                            </span>
                          )}
                          {rec.isSb && (
                            <span className="px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/40 font-mono text-[0.625rem] font-bold">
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

      {/* 分頁 3：116 全中運達標門檻設定 ＋ 比賽日教練 3 條賽中提示管理 */}
      {activeTab === 'standards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {/* 左欄：各組達標門檻設定 */}
          <section className="field-sheet p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[0.625rem] font-bold uppercase tracking-widest text-track">
                  116 NYG QUALIFYING STANDARDS
                </div>
                <h2 className="font-editorial-title text-base font-bold text-ink">
                  {QUALIFYING_STANDARDS_116_META.source}
                </h2>
                <p className="text-[0.6875rem] text-muted mt-0.5">
                  系統會自動於「全隊概況」、「年度紀錄」與「選手手機首頁」計算每位選手距離此門檻還差幾秒、幾公分或幾分。
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetStandards116}
                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs border border-track bg-track-tint text-track font-bold hover:bg-track hover:text-white transition shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>改成 116 全中運標準</span>
              </button>
            </div>

            <div className="p-2.5 rounded-xs bg-paper border border-line text-[0.6875rem] text-muted leading-relaxed">
              備註：{QUALIFYING_STANDARDS_116_META.timingNote}
            </div>

            <form
              onSubmit={handleAddStandard}
              className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 bg-paper border border-line rounded-xs"
            >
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
                <option value="male">國男組</option>
                <option value="female">國女組</option>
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
                  placeholder="11.58"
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

            {/* 性別快速切換 */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {[
                  { id: 'all', label: `全部 (${standards.length})` },
                  {
                    id: 'male',
                    label: `國男組 (${standards.filter((s) => s.sex === 'male').length})`,
                  },
                  {
                    id: 'female',
                    label: `國女組 (${standards.filter((s) => s.sex === 'female').length})`,
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStdSexFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-xs font-bold border ${
                      stdSexFilter === opt.id
                        ? 'bg-ink text-white border-ink'
                        : 'bg-paper text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto border border-line rounded-xs divide-y divide-line num-precision">
              {visibleStandards.map((s) => (
                <div
                  key={s.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 spec-table-row"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded-xs font-mono text-[0.625rem] font-bold border shrink-0 ${
                        s.sex === 'female'
                          ? 'bg-track-tint text-track border-track/35'
                          : 'bg-turf-tint text-turf border-turf/35'
                      }`}
                    >
                      {s.sex === 'female' ? '國女' : '國男'}
                    </span>
                    <span className="font-bold text-ink shrink-0">{s.event}</span>
                    <span className="text-muted text-[0.6875rem] truncate">{s.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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
              <div className="font-mono text-[0.625rem] font-bold uppercase tracking-widest text-track">
                RACE-DAY COACH CUES
              </div>
              <h2 className="font-editorial-title text-base font-bold text-ink">
                選手手機「比賽日模式」教練 3 條賽中技術提示
              </h2>
              <p className="text-[0.6875rem] text-muted mt-0.5">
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
                      <span className="font-mono text-[0.6875rem] font-bold text-muted w-4">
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
