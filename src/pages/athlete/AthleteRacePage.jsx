import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { filterCompetitionsForScope } from '../../features/periodization/customPeriodBlocks';
import MyEntries from '../../features/race-day/athlete/MyEntries';
import RaceAheadPanel from '../../features/race-day/athlete/RaceAheadPanel';
import { BibRow, BibScreen, GearList, SeasonList } from '../../features/race-day/athlete/RaceExtras';
import RaceResultDialog from '../../features/race-day/athlete/RaceResultDialog';
import RaceTodayPanel from '../../features/race-day/athlete/RaceTodayPanel';
import StaySchoolPanel from '../../features/race-day/athlete/StaySchoolPanel';
import { myDay, todaySteps } from '../../features/race-day/athlete/raceTodayModel';
import useMyMeet from '../../features/race-day/athlete/useMyMeet';
import { meetDays } from '../../features/race-day/meetDayModel';
import { buildPersonalDayTimeline, mergePersonalRaceEntries } from '../../features/race-day/personalRaceTimeline';
import { DEFAULT_RACE_GEAR, daysBetween, nextMeetOf, seasonSchedule, weekdayOf } from '../../features/race-day/raceCountdown';
import { formatParentSummary, resolveEffectiveTimes } from '../../features/race-day/raceDayModel';
import { coachCuesOf } from '../../features/results/raceCues';
import CoachNote from '../../features/race-mind/CoachNote';
import ReadyCard from '../../features/race-mind/ReadyCard';
import ReadyScreen from '../../features/race-mind/ReadyScreen';
import WinsCard from '../../features/race-mind/WinsCard';
import { addWin, aheadKey, aheadNoteOf, progressText, provenFacts } from '../../features/race-mind/mindModel';
import useMind from '../../features/race-mind/useMind';
import { todayTaipei } from '../../utils/taipeiDate';

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 空間不足：只在這次有效 */
  }
}
/** 存在這支手機的小東西；換一場比賽就讀那一場的 */
function useStored(key, fallback) {
  const [value, setValue] = useState(() => readJson(key, fallback));
  useEffect(() => setValue(readJson(key, fallback)), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (next) => setValue((prev) => {
    const resolved = typeof next === 'function' ? next(prev) : next;
    writeJson(key, resolved);
    return resolved;
  });
  return [value, save];
}

export default function AthleteRacePage() {
  const { currentAthlete: athlete, currentGroup, appConfig, updateAppConfig, session, competitionResults, handleAddCompetitionResult, showToast } = useApp();
  const preview = session?.role === 'coach';
  const navigate = useNavigate();
  const today = todayTaipei();
  const { meet, plans, savePlan } = useMyMeet(athlete?.id);
  const competitions = useMemo(() => filterCompetitionsForScope(appConfig?.competitions || [], { groupId: athlete?.groupId || 'all', athleteIds: athlete?.id ? [athlete.id] : [] }), [appConfig?.competitions, athlete?.groupId, athlete?.id]);
  const target = useMemo(() => nextMeetOf(competitions, today), [competitions, today]);
  const schedule = useMemo(() => seasonSchedule(competitions, today), [competitions, today]);
  const running = meet && (meet.end_date || meet.start_date) >= today;

  const scope = `${meet?.id || target?.id || 'season'}_${athlete?.id || 'guest'}`;
  const [own, setOwn] = useStored(`mdjh_self_race_v6_${scope}`, []);
  const [bib, setBib] = useStored(`mdjh_race_bib_v6_${scope}`, '');
  const [gear, setGear] = useStored(`mdjh_race_gear_${scope}`, {});
  const [mind, setMind] = useMind(athlete?.id, `mdjh_race_cue_v6_${scope}`);
  const [readyOpen, setReadyOpen] = useState(false);
  const [bibOpen, setBibOpen] = useState(false);
  const [recording, setRecording] = useState(null);

  const defaultDate = (running && (meet.start_date > today ? meet.start_date : today)) || target?.dateIso || today;
  const entries = useMemo(() => mergePersonalRaceEntries({ officialMeet: meet, officialPlans: plans, selfEntries: own, athleteId: athlete?.id, fallbackDate: defaultDate }).map((e) => {
    // 教練或自己在總表記過的成績，兩邊都看得到
    const official = meet?.entries?.find((x) => x.id === e.officialEntryId);
    return { ...e, resultMark: e.resultMark || official?.results?.[athlete?.id] || '' };
  }), [meet, plans, own, athlete?.id, defaultDate]);
  const todays = entries.filter((e) => e.date === today);
  const day = useMemo(() => (athlete?.id ? myDay(meet, today, athlete.id, plans) : null), [meet, today, athlete?.id, plans]);
  const gatherOf = (d) => (athlete?.id ? myDay(meet, d, athlete.id, plans)?.trip?.gather || '' : '');
  const conflicts = [...new Set(entries.map((e) => e.date))].flatMap((d) => buildPersonalDayTimeline(entries.filter((e) => e.date === d)).conflicts);
  const upcoming = entries.find((e) => e.date > today);

  const patch = (entry, change) => setOwn((prev) => {
    if (entry.source === 'self') return prev.map((x) => (x.id === entry.id ? { ...x, ...change } : x));
    return prev.some((x) => x.officialEntryId === entry.officialEntryId)
      ? prev.map((x) => (x.officialEntryId === entry.officialEntryId ? { ...x, ...change } : x))
      : [...prev, { officialEntryId: entry.officialEntryId, ...change }];
  });
  const myResults = useMemo(() => (competitionResults || []).filter((r) => r && (r.athlete_id === athlete?.id || r.athleteId === athlete?.id)), [competitionResults, athlete?.id]);
  const facts = useMemo(() => (athlete ? provenFacts(athlete, myResults, today) : []), [athlete, myResults, today]);
  const saveResult = async (entry, mark, wind) => {
    const progress = progressText({ athlete, results: myResults, event: entry.eventName, mark, wind }); // 要在存之前比，存了就是跟自己比
    const saved = await handleAddCompetitionResult?.({ athleteId: athlete.id, meetName: meet?.name || target?.name || '正式賽會', meetDate: entry.date || today, event: entry.eventName, round: entry.round, markRaw: mark, wind, notes: entry.laneOrHeat || '' });
    if (!saved) return false; // 格式看不懂時留在視窗裡改，不要關掉
    patch(entry, { status: 'finished', resultMark: mark });
    return { progress };
  };
  const saveWarmup = async (payload) => {
    try {
      await savePlan(payload);
      showToast?.('已儲存');
    } catch (err) {
      showToast?.(`沒有存到：${err.message}`, 'error');
    }
  };
  const copyForParents = async () => {
    const packet = {
      assemblies: (meet.assemblies || []).filter((a) => (a.athleteIds || []).includes(athlete.id)), notices: meet.notices || [],
      entries: (meet.entries || []).filter((e) => (e.athleteIds || []).includes(athlete.id)).map((entry) => ({ entry, times: resolveEffectiveTimes(entry, plans.find((p) => p.entry_id === entry.id), meet.default_checkin_mins) })),
    };
    const trips = meetDays(meet).map((d) => [d, gatherOf(d)]).filter(([, t]) => t && !packet.assemblies.length).map(([d, t]) => `集合：${d.slice(5).replace('-', '/')} ${t}`);
    try {
      await navigator.clipboard.writeText([formatParentSummary(meet, athlete, packet), ...trips].join('\n'));
      showToast?.('已複製，可以貼給家長');
    } catch {
      showToast?.('手機不讓網頁複製，請截圖', 'error');
    }
  };

  const saveNote = async (text) => {
    if (await updateAppConfig({ race_day_cues: { [aheadKey(athlete?.groupId || 'distance')]: text } }, { silent: true })) showToast?.('已儲存');
  };

  const coachCues = coachCuesOf(appConfig, athlete?.groupId || 'distance').filter(Boolean);
  const title = running ? meet.name : target?.name || '';
  const startDate = running ? meet.start_date : target?.dateIso || '';
  const daysLeft = startDate ? Math.max(0, daysBetween(today, startDate)) : 0;
  const racing = todays.length > 0 || Boolean(day?.away);
  const mode = racing ? 'today' : day ? 'school' : title ? 'ahead' : 'none';

  return (
    <div className="space-y-4">
      {mode === 'today' && <RaceTodayPanel title={title} steps={todaySteps(todays, day)} storageKey={`mdjh_race_steps_${today}_${athlete?.id || 'guest'}`} onRecord={setRecording} />}
      {mode === 'school' && <StaySchoolPanel title={title} day={day} onOpenPlan={() => navigate('/athlete/today')} nextText={upcoming ? `下一項：${Number(upcoming.date.slice(5, 7))}/${Number(upcoming.date.slice(8, 10))}（${weekdayOf(upcoming.date).replace('週', '')}）${upcoming.raceTime} ${upcoming.eventName}` : ''} />}
      {mode === 'ahead' && <RaceAheadPanel title={title} date={startDate} endDate={running ? meet.end_date : target?.endDate} location={target?.location || ''} daysLeft={daysLeft}><CoachNote key={athlete?.groupId} editable={preview} groupName={currentGroup?.name || '這一組'} value={aheadNoteOf(appConfig, athlete?.groupId || 'distance')} onSave={saveNote} /></RaceAheadPanel>}
      {mode === 'none' && <section data-guide="race-none" className="field-sheet p-5"><h1 className="text-xl font-black text-ink">還沒有排定的比賽</h1><p className="mt-1 text-sm text-muted">教練排好會出現在這裡。自己報名的也可以先加。</p></section>}

      {mode === 'today' && coachCues.length > 0 && <section className="field-sheet px-4 py-3"><h2 className="text-sm text-muted">教練說</h2><ul className="mt-1 space-y-1 text-base font-bold text-ink">{coachCues.map((x) => <li key={x}>{x}</li>)}</ul></section>}
      {mode !== 'none' && <ReadyCard key={athlete?.id} mind={mind} onChange={setMind} groupId={athlete?.groupId} mainEvent={athlete?.mainEvent} preview={preview} onStart={() => setReadyOpen(true)} />}
      {running && (meet.notices || []).length > 0 && <section className="field-sheet px-4 py-3"><h2 className="text-base font-bold text-ink">教練提醒</h2><ul className="mt-1 space-y-1 text-base text-ink">{meet.notices.map((n) => <li key={n}>{n}</li>)}</ul></section>}

      <MyEntries entries={entries} meet={meet} plans={plans} athlete={athlete} defaultDate={defaultDate} conflicts={conflicts} gatherOf={gatherOf}
        onAdd={(f) => { setOwn((prev) => [...prev, { ...f, id: `self-${Date.now()}`, leadMins: Number(f.leadMins) || 45, status: 'standby' }]); showToast?.(`已加入 ${f.eventName}`); }}
        onRemove={(id) => setOwn((prev) => prev.filter((x) => x.id !== id))} onRecord={setRecording} onSavePlan={saveWarmup} showToast={showToast} />
      {!preview && <WinsCard facts={facts} wins={mind.wins} onAdd={(t) => setMind((prev) => addWin(prev, t, today))} onRemove={(id) => setMind((prev) => ({ ...prev, wins: prev.wins.filter((w) => w.id !== id) }))} />}
      {mode !== 'none' && <GearList items={DEFAULT_RACE_GEAR} done={gear} onToggle={(x) => setGear((prev) => ({ ...prev, [x]: !prev[x] }))} />}
      <BibRow number={String(bib || '')} onChange={setBib} canOpen={entries.length > 0} onOpen={() => setBibOpen(true)} />
      {running && <button type="button" data-guide="parents" onClick={copyForParents} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xs border border-line bg-surface text-base font-bold text-ink"><Copy className="h-4 w-4" />複製給家長</button>}
      <SeasonList schedule={schedule.filter((c) => c.id !== target?.id)} />

      {recording && <RaceResultDialog key={recording.id} entry={recording} onSave={saveResult} onClose={() => setRecording(null)}
        onReflect={preview ? null : ({ win, next }) => setMind((prev) => ({ ...addWin(prev, win, today), ...(next.trim() ? { focus: next.trim().slice(0, 30) } : {}) }))} />}
      {readyOpen && <ReadyScreen mind={mind} onClose={() => setReadyOpen(false)} />}
      {bibOpen && <BibScreen athlete={athlete} number={String(bib || '')} entries={entries.filter((e) => e.date >= today)} onClose={() => setBibOpen(false)} />}
    </div>
  );
}
