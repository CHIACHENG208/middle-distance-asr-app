import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Backpack,
  CalendarDays,
  CheckSquare,
  Clock,
  Flag,
  Flame,
  Maximize2,
  MapPin,
  Plus,
  Radio,
  Square,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { todayTaipei } from '../../utils/taipeiDate';
import { evaluateQualifyingGap } from '../../engine/seasonEngine';
import { filterCompetitionsForScope } from '../../features/periodization/customPeriodBlocks';
import { fetchRaceMeets, fetchRacePlans } from '../../services/raceDayService';
import AthleteRaceDayCard from '../../features/race-day/athlete/AthleteRaceDayCard';
import RaceDayWarmupCard from '../../components/athlete/RaceDayWarmupCard';
import {
  DEFAULT_RACE_GEAR,
  nextMeetOf,
  racePhaseOf,
  seasonSchedule,
  weekdayOf,
} from '../../features/race-day/raceCountdown';
import {
  CHECKIN_PRESET_MINS,
  ENTRY_STATUS_FLOW,
  buildPersonalDayTimeline,
  computeLiveRaceTicker,
  defaultLeadMinsForEvent,
  mergePersonalRaceEntries,
} from '../../features/race-day/personalRaceTimeline';
import { displayMark, markValue } from '../../features/team-bests/teamBestsModel';

const PRIORITY_LABEL = { A: 'A 級・主要大賽', B: 'B 級・積分／練習賽', C: 'C 級・隊內測驗' };
const ROUND_OPTIONS = ['預賽', '複賽', '準決賽', '決賽', '計時決賽'];
const COMMON_EVENTS = [
  '100m', '200m', '400m', '800m', '1500m', '3000m',
  '100mH', '110mH', '400mH', '2000m障礙',
  '4x100m接力', '4x400m接力', '跳高', '跳遠', '三級跳遠', '鉛球', '鐵餅', '標槍', '全能運動',
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

function getTaipeiNowParts() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
  const h = get('hour');
  const m = get('minute');
  const s = get('second');
  return { h, m, s, secOfDay: h * 3600 + m * 60 + s };
}

/** 8 道跑道分道線透視背景 */
function StadiumLaneBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 flex flex-col justify-evenly">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((lane) => (
          <div key={lane} className="flex items-center border-t border-white/10 px-3">
            <span className="font-scoreboard text-[0.625rem] font-extrabold text-white/15">
              LANE {lane}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AthleteRacePage() {
  const {
    currentAthlete,
    currentGroup,
    appConfig,
    handleAddCompetitionResult,
    showToast,
  } = useApp();

  const todayIso = useMemo(() => todayTaipei(), []);
  const competitions = useMemo(
    () =>
      filterCompetitionsForScope(appConfig?.competitions || [], {
        groupId: currentAthlete?.groupId || 'all',
        athleteIds: currentAthlete?.id ? [currentAthlete.id] : [],
      }),
    [appConfig?.competitions, currentAthlete?.groupId, currentAthlete?.id]
  );
  const meet = useMemo(() => nextMeetOf(competitions, todayIso), [competitions, todayIso]);
  const schedule = useMemo(() => seasonSchedule(competitions, todayIso), [competitions, todayIso]);
  const phase = meet ? racePhaseOf(meet.daysLeft, meet.priority) : null;

  // 秒級即時時鐘（支援賽前倒數 HH:MM:SS 與比賽當天 LIVE 檢錄倒數）
  const [clock, setClock] = useState(() => getTaipeiNowParts());
  useEffect(() => {
    const id = window.setInterval(() => setClock(getTaipeiNowParts()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // 讀取教練發布之 race_meets 與選手個人覆寫／離線自排賽程
  const [officialMeet, setOfficialMeet] = useState(null);
  const [officialPlans, setOfficialPlans] = useState([]);
  useEffect(() => {
    if (!currentAthlete?.id) return undefined;
    let alive = true;
    fetchRaceMeets()
      .then((list) => {
        if (!alive) return;
        const mine = (list || []).find(
          (m) =>
            (m.status || 'published') === 'published' &&
            ((m.entries || []).some((e) => (e.athleteIds || []).includes(currentAthlete.id)) ||
              (m.assemblies || []).some((a) => (a.athleteIds || []).includes(currentAthlete.id)))
        );
        setOfficialMeet(mine || null);
        if (mine) {
          fetchRacePlans(mine.id)
            .then((pl) => {
              if (alive) setOfficialPlans((pl || []).filter((p) => p.athlete_id === currentAthlete.id));
            })
            .catch(() => {}); // 離線時保留空陣列，改讀本機預排
        }
      })
      .catch(() => {}); // 離線時安全退回本機預排賽程
    return () => {
      alive = false;
    };
  }, [currentAthlete?.id]);

  const meetScopeId = officialMeet?.id || meet?.id || 'season';
  const selfStorageKey = `mdjh_self_race_v6_${meetScopeId}_${currentAthlete?.id || 'guest'}`;
  const bibStorageKey = `mdjh_race_bib_v6_${meetScopeId}_${currentAthlete?.id || 'guest'}`;
  const gearKey = `mdjh_race_gear_${meetScopeId}_${currentAthlete?.id || 'guest'}`;

  const [selfEntries, setSelfEntries] = useState(() => readJson(selfStorageKey, []));
  const [bibNumber, setBibNumber] = useState(() => String(readJson(bibStorageKey, '') || ''));
  const [gearDone, setGearDone] = useState(() => readJson(gearKey, {}));
  const [addingEntry, setAddingEntry] = useState(false);
  const [bibFullscreen, setBibFullscreen] = useState(false);
  const [recordingEntry, setRecordingEntry] = useState(null);
  const [resultMarkInput, setResultMarkInput] = useState('');
  const [resultWindInput, setResultWindInput] = useState('');

  useEffect(() => {
    setSelfEntries(readJson(selfStorageKey, []));
    setBibNumber(String(readJson(bibStorageKey, '') || ''));
    setGearDone(readJson(gearKey, {}));
  }, [selfStorageKey, bibStorageKey, gearKey]);

  const updateSelfEntries = (updater) => {
    setSelfEntries((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      writeJson(selfStorageKey, next);
      return next;
    });
  };

  const defaultRaceDate = officialMeet?.start_date || meet?.dateIso || todayIso;
  const [newEntryForm, setNewEntryForm] = useState(() => ({
    date: defaultRaceDate,
    eventName: currentAthlete?.mainEvent || '100m',
    round: '預賽',
    raceTime: '09:30',
    leadMins: defaultLeadMinsForEvent(currentAthlete?.mainEvent || '100m'),
    laneOrHeat: '',
  }));

  const mergedEntries = useMemo(
    () =>
      mergePersonalRaceEntries({
        officialMeet,
        officialPlans,
        selfEntries,
        athleteId: currentAthlete?.id,
        fallbackDate: defaultRaceDate,
      }),
    [officialMeet, officialPlans, selfEntries, currentAthlete?.id, defaultRaceDate]
  );

  const raceDates = useMemo(() => {
    const set = new Set(mergedEntries.map((e) => e.date).filter(Boolean));
    if (set.size === 0) set.add(defaultRaceDate);
    return [...set].sort();
  }, [mergedEntries, defaultRaceDate]);

  const [activeDate, setActiveDate] = useState(raceDates[0] || defaultRaceDate);
  const effectiveDate = raceDates.includes(activeDate) ? activeDate : raceDates[0];

  const dayEntries = useMemo(
    () => mergedEntries.filter((e) => e.date === effectiveDate),
    [mergedEntries, effectiveDate]
  );

  const { nodes: timelineNodes, conflicts } = useMemo(
    () => buildPersonalDayTimeline(dayEntries),
    [dayEntries]
  );

  const liveTicker = useMemo(
    () => computeLiveRaceTicker(timelineNodes, clock.secOfDay),
    [timelineNodes, clock.secOfDay]
  );

  // 賽前剩餘時:分:秒（距離比賽日 08:00 開賽）
  const preMeetHms = useMemo(() => {
    if (!meet || meet.daysLeft <= 0) return null;
    const remSecInDay = Math.max(0, 86400 - clock.secOfDay);
    const hh = String(Math.floor(remSecInDay / 3600)).padStart(2, '0');
    const mm = String(Math.floor((remSecInDay % 3600) / 60)).padStart(2, '0');
    const ss = String(remSecInDay % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }, [meet, clock.secOfDay]);

  const handleAddSelfEntry = (e) => {
    e.preventDefault();
    if (!newEntryForm.eventName || !newEntryForm.raceTime) return;
    const created = {
      id: `self-${Date.now()}`,
      date: newEntryForm.date || defaultRaceDate,
      eventName: newEntryForm.eventName,
      round: newEntryForm.round || '預賽',
      raceTime: newEntryForm.raceTime,
      leadMins: Number(newEntryForm.leadMins) || 45,
      laneOrHeat: newEntryForm.laneOrHeat.trim(),
      status: 'standby',
    };
    updateSelfEntries((prev) => [...prev, created]);
    setActiveDate(created.date);
    setAddingEntry(false);
    showToast?.(`已加入個人賽程：${created.eventName}（${created.round}）`);
  };

  const patchEntryOverride = (entry, patch) => {
    if (entry.source === 'self') {
      updateSelfEntries((prev) => prev.map((x) => (x.id === entry.id ? { ...x, ...patch } : x)));
    } else {
      updateSelfEntries((prev) => {
        const idx = prev.findIndex((x) => x.officialEntryId === entry.officialEntryId);
        if (idx === -1) {
          return [...prev, { officialEntryId: entry.officialEntryId, ...patch }];
        }
        return prev.map((x, i) => (i === idx ? { ...x, ...patch } : x));
      });
    }
  };

  const handleRemoveSelfEntry = (entryId) => {
    updateSelfEntries((prev) => prev.filter((x) => x.id !== entryId));
  };

  const handleSaveFinishResult = async (e) => {
    e.preventDefault();
    if (!recordingEntry || !resultMarkInput.trim()) return;
    patchEntryOverride(recordingEntry, {
      status: 'finished',
      resultMark: resultMarkInput.trim(),
    });
    if (handleAddCompetitionResult && currentAthlete?.id) {
      await handleAddCompetitionResult({
        athleteId: currentAthlete.id,
        meetName: officialMeet?.name || meet?.name || '正式賽會',
        meetDate: recordingEntry.date || todayIso,
        event: recordingEntry.eventName,
        round: recordingEntry.round,
        markRaw: resultMarkInput.trim(),
        wind: resultWindInput.trim(),
        notes: recordingEntry.laneOrHeat || '',
      });
    } else {
      showToast?.(`已記錄完賽成績：${recordingEntry.eventName} ${resultMarkInput.trim()}`);
    }
    setRecordingEntry(null);
    setResultMarkInput('');
    setResultWindInput('');
  };

  const toggleGear = (item) => {
    const next = { ...gearDone, [item]: !gearDone[item] };
    setGearDone(next);
    writeJson(gearKey, next);
  };
  const gearCount = DEFAULT_RACE_GEAR.filter((g) => gearDone[g]).length;

  const myEvents = useMemo(() => {
    const pbs = Array.isArray(currentAthlete?.personalBests) ? currentAthlete.personalBests : [];
    const main = currentAthlete?.mainEvent || '';
    const list = pbs
      .filter((p) => p?.event && p?.mark)
      .map((p) => ({
        event: p.event,
        mark: displayMark(p.event, p.mark),
        value: markValue(p.event, p.mark),
        gap: evaluateQualifyingGap({
          athlete: currentAthlete,
          event: p.event,
          results: currentAthlete?.specialtyMetrics?.competitionResults || [],
          standards: appConfig?.qualifying_standards,
        }),
      }));
    if (main && !list.some((x) => x.event === main)) {
      list.unshift({
        event: main,
        mark: '待測',
        value: null,
        gap: evaluateQualifyingGap({
          athlete: currentAthlete,
          event: main,
          results: currentAthlete?.specialtyMetrics?.competitionResults || [],
          standards: appConfig?.qualifying_standards,
        }),
      });
    }
    return list;
  }, [currentAthlete, appConfig?.qualifying_standards]);

  return (
    <div className="space-y-4">
      {/* 1. 體育場 8 道跑道透視 LED 主計分板 */}
      <section className="field-sheet relative overflow-hidden border-2 border-track bg-ink text-white">
        <div className="track-lane-bar" />
        <StadiumLaneBackdrop />
        <div className="relative z-10 space-y-3.5 p-5">
          {meet ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xs bg-track px-2.5 py-1 text-[0.6875rem] font-extrabold tracking-wide text-white">
                  <Flag className="h-3.5 w-3.5" />
                  {PRIORITY_LABEL[meet.priority] || '目標賽事'}
                </span>
                <span className="rounded-xs border border-white/20 bg-black/35 px-2.5 py-0.5 font-mono text-xs font-bold text-split">
                  {meet.dateIso} · {weekdayOf(meet.dateIso)}
                </span>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                <div className="min-w-0 space-y-1">
                  <div className="font-mono text-[0.6875rem] font-bold uppercase tracking-widest text-white/60">
                    STADIUM RACE MODE · 賽事指揮台
                  </div>
                  <h1 className="font-editorial-title text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                    {officialMeet?.name || meet.name}
                  </h1>
                  {meet.location && (
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-white/80">
                      <MapPin className="h-3.5 w-3.5 text-split" />
                      {meet.location}
                    </div>
                  )}
                </div>

                <div className="rounded-xs border border-white/20 bg-black/45 px-4 py-2.5 text-right">
                  {meet.daysLeft === 0 ? (
                    <div className="space-y-0.5">
                      <div className="inline-flex items-center gap-1 font-mono text-[0.625rem] font-extrabold text-track">
                        <Radio className="h-3 w-3 animate-pulse" />
                        RACE DAY LIVE
                      </div>
                      <div className="font-scoreboard text-5xl font-extrabold leading-none text-split">
                        決戰今日
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <div className="flex items-end justify-end gap-1 leading-none">
                        <span className="font-scoreboard text-2xl font-extrabold text-white/65">D-</span>
                        <span className="font-scoreboard text-6xl font-extrabold tabular-nums text-split">
                          {meet.daysLeft}
                        </span>
                        <span className="pb-1 text-xs font-bold text-white/75">天</span>
                      </div>
                      {preMeetHms && (
                        <div className="font-scoreboard text-sm font-bold tracking-wider text-white/75 tabular-nums">
                          {preMeetHms}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* LIVE 下一場檢錄／起賽即時倒數橫條 */}
              {liveTicker && (effectiveDate === todayIso || meet.daysLeft === 0) && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xs border px-3.5 py-2.5 ${
                    liveTicker.imminent
                      ? 'border-track bg-track text-white'
                      : 'border-split/50 bg-black/50 text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Radio className="h-4 w-4 shrink-0 animate-pulse text-split" />
                    <span>
                      下一節點：{liveTicker.node.time} {liveTicker.node.title}
                    </span>
                  </div>
                  <span className="font-scoreboard text-2xl font-extrabold tracking-wider text-split tabular-nums">
                    -{liveTicker.clockText}
                  </span>
                </div>
              )}

              {phase && (
                <div className="rounded-xs border border-white/15 bg-black/35 p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-extrabold text-split">
                    <Flame className="h-3.5 w-3.5" />
                    目前備戰階段：{phase.title}
                  </div>
                  <ul className="mt-1.5 space-y-0.5 text-[0.6875rem] text-white/85">
                    {phase.tips.map((tip, i) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="py-6 text-center space-y-1.5">
              <Flag className="mx-auto h-7 w-7 text-split" />
              <h1 className="font-editorial-title text-lg font-bold">體育場比賽模式已就緒</h1>
              <p className="text-xs text-white/75">
                即使教練尚未排定賽季賽程，您仍可在下方直接預排自己的比賽項目與檢錄時間表。
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 2. 選手專屬電子號碼布卡（Digital Athlete Bib） */}
      <section className="athlete-bib p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center justify-center rounded-xs border-2 border-ink bg-paper px-3 py-1.5">
              <span className="font-mono text-[0.5625rem] font-bold tracking-widest text-track">
                MDJH TRACK
              </span>
              <input
                type="text"
                aria-label="我的號碼布號"
                value={bibNumber}
                onChange={(e) => {
                  setBibNumber(e.target.value);
                  writeJson(bibStorageKey, e.target.value);
                }}
                placeholder="輸入號碼布"
                className="w-24 bg-transparent text-center font-scoreboard text-2xl font-extrabold text-ink outline-none placeholder:font-sans placeholder:text-xs placeholder:text-muted"
              />
            </div>
            <div>
              <div className="text-base font-extrabold text-ink">{currentAthlete?.name || '選手'}</div>
              <div className="font-mono text-[0.6875rem] text-muted">
                {currentGroup?.name || '田徑隊'} · 主項 {currentAthlete?.mainEvent || '未設'} · 已排{' '}
                <strong className="text-track">{mergedEntries.length}</strong> 場次
              </div>
            </div>
          </div>

          {mergedEntries.length > 0 && (
            <button
              type="button"
              onClick={() => setBibFullscreen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-xs border border-line bg-paper px-2.5 font-bold text-ink hover:border-track"
            >
              <Maximize2 className="h-3.5 w-3.5 text-track" />
              全螢幕檢錄卡
            </button>
          )}
        </div>
      </section>

      {/* 3. 多項目個人比賽日程與運動科學時間軸（支援跨日、30–120 分彈性檢錄、撞場警示、完賽記成績） */}
      <section className="field-sheet overflow-hidden text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-3">
          <div>
            <span className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
              <Clock className="h-4 w-4 text-track" />
              我的比賽個人日程（支援多項目＆彈性檢錄）
            </span>
            <p className="mt-0.5 text-[0.6875rem] text-muted">
              自動依檢錄時間倒推主熱身、長空窗保溫與兼項二次喚醒；無網路亦可離線自排
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddingEntry((v) => !v)}
            className="inline-flex h-8 items-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark"
          >
            <Plus className="h-3.5 w-3.5" />
            {addingEntry ? '收合表單' : '新增參賽項目'}
          </button>
        </div>

        {/* 新增個人參賽項目表單 */}
        {addingEntry && (
          <form onSubmit={handleAddSelfEntry} className="space-y-3 border-b border-line bg-subtle/50 p-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="space-y-1 font-bold text-ink">
                <span>比賽日期</span>
                <input
                  type="date"
                  required
                  value={newEntryForm.date}
                  onChange={(e) => setNewEntryForm((f) => ({ ...f, date: e.target.value }))}
                  className="h-9 w-full rounded-xs border border-line bg-surface px-2 font-mono text-ink"
                />
              </label>
              <label className="space-y-1 font-bold text-ink">
                <span>參賽項目</span>
                <select
                  value={newEntryForm.eventName}
                  onChange={(e) =>
                    setNewEntryForm((f) => ({
                      ...f,
                      eventName: e.target.value,
                      leadMins: defaultLeadMinsForEvent(e.target.value),
                    }))
                  }
                  className="h-9 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink"
                >
                  {COMMON_EVENTS.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 font-bold text-ink">
                <span>賽別／輪次</span>
                <select
                  value={newEntryForm.round}
                  onChange={(e) => setNewEntryForm((f) => ({ ...f, round: e.target.value }))}
                  className="h-9 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink"
                >
                  {ROUND_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 font-bold text-ink">
                <span>起賽時間</span>
                <input
                  type="time"
                  required
                  value={newEntryForm.raceTime}
                  onChange={(e) => setNewEntryForm((f) => ({ ...f, raceTime: e.target.value }))}
                  className="h-9 w-full rounded-xs border border-line bg-surface px-2 font-mono font-bold text-ink"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="font-bold text-ink">檢錄提前時間（大賽常需 45～90 分鐘前完成檢錄）</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {CHECKIN_PRESET_MINS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setNewEntryForm((f) => ({ ...f, leadMins: m }))}
                    className={`h-8 rounded-xs border px-2.5 font-mono font-bold ${
                      Number(newEntryForm.leadMins) === m
                        ? 'border-track bg-track text-white'
                        : 'border-line bg-surface text-ink hover:bg-paper'
                    }`}
                  >
                    前 {m} 分
                  </button>
                ))}
                <input
                  type="number"
                  min="10"
                  max="180"
                  value={newEntryForm.leadMins}
                  onChange={(e) => setNewEntryForm((f) => ({ ...f, leadMins: e.target.value }))}
                  aria-label="自訂檢錄提前分鐘數"
                  className="h-8 w-20 rounded-xs border border-line bg-surface px-2 font-mono font-bold text-ink"
                />
                <span className="text-muted">分鐘前</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <input
                type="text"
                value={newEntryForm.laneOrHeat}
                onChange={(e) => setNewEntryForm((f) => ({ ...f, laneOrHeat: e.target.value }))}
                placeholder="選填：組別／道次／試跳順序（例：第 3 組第 5 道）"
                className="h-9 min-w-[220px] flex-1 rounded-xs border border-line bg-surface px-2.5 text-ink"
              />
              <button
                type="submit"
                className="h-9 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark"
              >
                加入我的賽程
              </button>
            </div>
          </form>
        )}

        {/* 跨日 Day 1 / Day 2 切換列 */}
        {raceDates.length > 1 && (
          <div className="flex flex-wrap gap-1.5 border-b border-line bg-paper px-4 py-2">
            {raceDates.map((d, i) => (
              <button
                key={d}
                type="button"
                onClick={() => setActiveDate(d)}
                className={`rounded-xs border px-3 py-1 font-mono font-bold ${
                  d === effectiveDate
                    ? 'border-track bg-track text-white'
                    : 'border-line bg-surface text-ink'
                }`}
              >
                Day {i + 1} · {d.slice(5)}（{weekdayOf(d)}）
              </button>
            ))}
          </div>
        )}

        <div className="space-y-4 p-4">
          {/* 兼項撞場警告 */}
          {conflicts.length > 0 && (
            <div className="space-y-1 rounded-xs border-l-4 border-track bg-track-tint p-3 text-xs">
              <div className="flex items-center gap-1.5 font-extrabold text-track">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                兼項時間緊湊警示（請務必提前向檢錄處報備兼項請假）
              </div>
              {conflicts.map((c, i) => (
                <div key={i} className="text-ink">
                  • <strong>{c.firstLabel}</strong> 與 <strong>{c.secondLabel}</strong> 起賽僅隔{' '}
                  <strong className="font-mono text-track">{c.gapMins} 分鐘</strong>
                  {c.overlapCheckin ? '（檢錄時間已與前項重疊！）' : ''}
                </div>
              ))}
            </div>
          )}

          {dayEntries.length === 0 ? (
            <div className="rounded-xs border border-dashed border-line bg-paper p-6 text-center space-y-2">
              <div className="text-sm font-bold text-ink">尚未排入這天的個人參賽場次</div>
              <p className="text-muted">
                點右上角「新增參賽項目」，不論報 1 項或兼項多場，系統會自動幫你排好整天熱身、保溫與檢錄時間軸！
              </p>
            </div>
          ) : (
            <>
              {/* 各參賽場次快速調檢錄與狀態卡 */}
              <div className="space-y-2.5">
                {dayEntries.map((entry, idx) => (
                  <div key={entry.id} className="rounded-xs border border-line bg-paper p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-xs bg-track px-1.5 py-0.5 font-mono text-[0.625rem] font-extrabold text-white">
                          第 {idx + 1} 場
                        </span>
                        <span className="text-sm font-extrabold text-ink">
                          {entry.eventName} · {entry.round}
                        </span>
                        {entry.laneOrHeat && (
                          <span className="rounded-xs border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.6875rem] text-muted">
                            {entry.laneOrHeat}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-scoreboard text-lg font-extrabold text-split">
                          檢錄 {entry.checkinTime || '--:--'}
                        </span>
                        <span className="font-scoreboard text-lg font-extrabold text-track">
                          起賽 {entry.raceTime || '--:--'}
                        </span>
                        {entry.source === 'self' && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSelfEntry(entry.id)}
                            aria-label="刪除此場次"
                            className="p-1 text-muted hover:text-track"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 單場次彈性調整檢錄提前分鐘數 */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[0.6875rem] text-muted">檢錄提前：</span>
                        {[30, 45, 60, 75, 90].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => patchEntryOverride(entry, { leadMins: m })}
                            className={`rounded-xs border px-1.5 py-0.5 font-mono text-[0.625rem] font-bold ${
                              Number(entry.leadMins) === m
                                ? 'border-track bg-track text-white'
                                : 'border-line bg-surface text-muted hover:text-ink'
                            }`}
                          >
                            {m}分
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {ENTRY_STATUS_FLOW.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => patchEntryOverride(entry, { status: st.id })}
                            className={`rounded-xs border px-2 py-0.5 text-[0.6875rem] font-bold ${
                              entry.status === st.id
                                ? st.id === 'finished'
                                  ? 'border-turf bg-turf text-white'
                                  : 'border-ink bg-ink text-white'
                                : 'border-line bg-surface text-muted hover:text-ink'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setRecordingEntry(entry);
                            setResultMarkInput(entry.resultMark || '');
                            setResultWindInput('');
                          }}
                          className="inline-flex items-center gap-1 rounded-xs border border-turf bg-turf-tint px-2 py-0.5 text-[0.6875rem] font-bold text-turf"
                        >
                          <Award className="h-3 w-3" />
                          {entry.resultMark ? `成績 ${entry.resultMark}` : '記成績'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 運動科學串聯垂直時間軸 */}
              <div className="space-y-2 border-t border-line pt-3">
                <div className="font-mono text-[0.6875rem] font-bold uppercase tracking-wider text-muted">
                  RACE DAY TIMELINE · 全日作戰時間軸
                </div>
                <ol className="relative ml-2 space-y-2.5 border-l-2 border-track/60 pl-4">
                  {timelineNodes.map((node) => {
                    const isRace = node.type === 'race';
                    const isCheckin = node.type === 'checkin';
                    return (
                      <li key={node.id} className="relative">
                        <span
                          className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-xs border ${
                            isRace
                              ? 'border-split bg-track'
                              : isCheckin
                                ? 'border-ink bg-split'
                                : 'border-line bg-surface'
                          }`}
                        />
                        <div
                          className={`rounded-xs border p-2.5 ${
                            isRace
                              ? 'border-track bg-track-tint'
                              : isCheckin
                                ? 'border-sand/45 bg-sand-tint'
                                : 'border-line bg-surface'
                          }`}
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-bold text-ink">{node.title}</span>
                            <span className="font-scoreboard text-base font-extrabold text-split tabular-nums">
                              {node.time}
                            </span>
                          </div>
                          {node.detail && (
                            <p className="mt-0.5 text-[0.6875rem] leading-relaxed text-muted">
                              {node.detail}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 教練發布的集合與通知單（若有） */}
      <AthleteRaceDayCard athlete={currentAthlete} showToast={showToast} />

      {/* 4. 我的項目與達標線 */}
      {myEvents.length > 0 && (
        <section className="field-sheet overflow-hidden text-xs num-precision">
          <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-bold text-ink">
              <Target className="h-3.5 w-3.5 text-track" />
              我的最佳成績與達標進度
            </span>
            <span className="font-mono text-[0.6875rem] text-muted">{myEvents.length} 項</span>
          </div>
          <ul className="divide-y divide-line">
            {myEvents.map((item) => (
              <li key={item.event} className="space-y-1.5 px-4 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-extrabold text-ink">{item.event}</span>
                  <span className="font-scoreboard text-lg font-extrabold text-split">
                    PB {item.mark}
                  </span>
                </div>
                {item.gap?.hasStandard && (
                  <>
                    <div className="flex items-center justify-between text-[0.6875rem]">
                      <span className="text-muted">
                        {item.gap.standardLabel}：{item.gap.standardFormatted}
                      </span>
                      <span className={`font-mono font-bold ${item.gap.qualified ? 'text-turf' : 'text-track'}`}>
                        {item.gap.gapText}
                      </span>
                    </div>
                    {item.gap.bestMarkValue && (
                      <div className="h-1.5 overflow-hidden rounded-xs bg-subtle">
                        <div
                          className={`h-full ${item.gap.qualified ? 'bg-turf' : 'bg-track'}`}
                          style={{ width: `${Math.min(100, item.gap.progressPct || 0)}%` }}
                        />
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 單項快速熱身倒推計時器 */}
      <RaceDayWarmupCard
        athlete={currentAthlete}
        competitions={competitions}
        raceDayCuesConfig={appConfig?.race_day_cues || {}}
      />

      {/* 5. 比賽日裝備檢查清單 */}
      <section className="field-sheet overflow-hidden text-xs">
        <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
          <span className="flex items-center gap-1.5 font-bold text-ink">
            <Backpack className="h-3.5 w-3.5 text-track" />
            比賽日裝備檢查表
          </span>
          <span className="font-mono text-[0.6875rem] font-bold text-split">
            {gearCount}/{DEFAULT_RACE_GEAR.length} 已就緒
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 p-3 sm:grid-cols-2">
          {DEFAULT_RACE_GEAR.map((item) => {
            const checked = Boolean(gearDone[item]);
            return (
              <button
                key={item}
                type="button"
                aria-pressed={checked}
                onClick={() => toggleGear(item)}
                className={`flex min-h-9 items-center gap-2 rounded-xs border px-2.5 py-1.5 text-left transition ${
                  checked
                    ? 'border-turf/45 bg-turf-tint text-muted line-through'
                    : 'border-line bg-surface text-ink hover:bg-paper'
                }`}
              >
                {checked ? (
                  <CheckSquare className="h-4 w-4 shrink-0 text-turf" />
                ) : (
                  <Square className="h-4 w-4 shrink-0 text-muted" />
                )}
                <span className="font-bold">{item}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 6. 本季賽程總表 */}
      {schedule.length > 0 && (
        <section className="field-sheet overflow-hidden text-xs num-precision">
          <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-bold text-ink">
              <CalendarDays className="h-3.5 w-3.5 text-track" />
              本季賽程總表
            </span>
            <span className="font-mono text-[0.6875rem] text-muted">{schedule.length} 場</span>
          </div>
          <ul className="divide-y divide-line">
            {schedule.map((c, idx) => {
              const past = c.daysLeft < 0;
              const isNext = meet && c.id === meet.id && c.dateIso === meet.dateIso;
              return (
                <li
                  key={c.id || `${c.name}-${idx}`}
                  className={`flex items-center justify-between gap-2 px-4 py-2.5 ${
                    isNext ? 'bg-track-tint' : past ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-xs px-1.5 py-0.5 font-mono text-[0.625rem] font-extrabold ${
                          c.priority === 'A'
                            ? 'bg-track text-white'
                            : 'border border-line bg-paper text-muted'
                        }`}
                      >
                        {c.priority || 'B'}
                      </span>
                      <span className="truncate font-bold text-ink">{c.name}</span>
                    </div>
                    <div className="font-mono text-[0.6875rem] text-muted">
                      {c.dateIso}（{weekdayOf(c.dateIso)}）
                      {c.location ? ` · ${c.location}` : ''}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-scoreboard text-base font-extrabold ${
                      past ? 'text-muted' : c.daysLeft === 0 ? 'text-split' : 'text-ink'
                    }`}
                  >
                    {past ? '已結束' : c.daysLeft === 0 ? 'TODAY' : `D-${c.daysLeft}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 完賽一鍵記成績彈窗（直連成績庫、全隊實名榜與個人配速重算） */}
      {recordingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm overflow-hidden rounded-xs border border-line bg-surface text-xs">
            <div className="track-lane-bar" />
            <div className="flex items-center justify-between bg-ink px-4 py-3 text-white">
              <div>
                <div className="text-[0.6875rem] font-bold text-split">完賽成績登錄（自動連動 PB 與配速）</div>
                <h2 className="font-editorial-title text-base font-bold">
                  {recordingEntry.eventName} · {recordingEntry.round}
                </h2>
              </div>
              <button
                type="button"
                aria-label="關閉"
                onClick={() => setRecordingEntry(null)}
                className="p-1 text-white/75 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFinishResult} className="space-y-3 p-4">
              <label className="block space-y-1 font-bold text-ink">
                <span>正式成績（例：11.42、4:18.50、5.82）*</span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={resultMarkInput}
                  onChange={(e) => setResultMarkInput(e.target.value)}
                  placeholder="輸入秒數或公尺"
                  className="h-11 w-full rounded-xs border-2 border-ink bg-paper px-3 font-mono text-base font-extrabold text-ink"
                />
              </label>
              <label className="block space-y-1 font-bold text-ink">
                <span>風速 m/s（選填，例：+1.2 或 -0.5）</span>
                <input
                  type="text"
                  value={resultWindInput}
                  onChange={(e) => setResultWindInput(e.target.value)}
                  placeholder="無風速可留空"
                  className="h-9 w-full rounded-xs border border-line bg-paper px-3 font-mono text-ink"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRecordingEntry(null)}
                  className="h-9 rounded-xs border border-line bg-surface px-3 font-bold text-muted"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-xs bg-turf px-4 font-bold text-white"
                >
                  儲存成績並更新 PB
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 全螢幕大字檢錄卡 */}
      {bibFullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-between bg-ink p-6 text-white">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div>
              <div className="font-mono text-xs font-bold text-split">
                {officialMeet?.name || meet?.name || '比賽檢錄卡'}
              </div>
              <div className="text-2xl font-extrabold">
                {currentAthlete?.name} {bibNumber ? `· #${bibNumber}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBibFullscreen(false)}
              className="rounded-xs border border-white/25 px-3 py-1.5 text-xs font-bold text-white"
            >
              關閉全螢幕
            </button>
          </div>
          <div className="my-4 flex-1 space-y-3 overflow-y-auto">
            {mergedEntries.map((e) => (
              <div key={e.id} className="rounded-xs border border-white/20 bg-black/40 p-4">
                <div className="font-mono text-xs text-white/70">
                  {e.date}（{weekdayOf(e.date)}） {e.laneOrHeat ? `· ${e.laneOrHeat}` : ''}
                </div>
                <div className="mt-0.5 text-xl font-extrabold text-white">
                  {e.eventName} · {e.round}
                </div>
                <div className="mt-2 flex items-center justify-between font-scoreboard text-3xl font-extrabold">
                  <span className="text-split">檢錄 {e.checkinTime || '--:--'}</span>
                  <span className="text-track">起賽 {e.raceTime || '--:--'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
