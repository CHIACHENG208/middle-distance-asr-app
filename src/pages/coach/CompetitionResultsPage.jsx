import { useMemo, useState } from 'react';
import { useApp } from '../../contexts/AppContext';
import TextTabs from '../../components/common/TextTabs';
import { buildQualifyingStandardRows116 } from '../../data/qualifyingStandards116';
import { buildAnnualRecordsBoard, getAvailableRecordYears } from '../../features/results/annualRecordsModel';
import { collectResults } from '../../features/results/collectResults';
import PasteImport from '../../features/results/PasteImport';
import RecordBoard from '../../features/results/RecordBoard';
import ResultForm from '../../features/results/ResultForm';
import ResultHistory from '../../features/results/ResultHistory';
import StandardsPanel from '../../features/results/StandardsPanel';
import TeamRecordDialog from '../../features/results/TeamRecordDialog';
import { todayTaipei } from '../../utils/taipeiDate';

const EVENTS = ['100m', '200m', '400m', '800m', '1500m', '3000m', '100mH', '110mH', '400mH', '2000m障礙', '3000m競走', '4x100m接力', '4x400m接力', '4x100m混合接力', '4x400m混合接力', '跳高', '跳遠', '撐竿跳高', '三級跳遠', '鉛球', '鐵餅', '標槍', '鏈球', '全能運動'];
const TABS = [{ id: 'board', label: '紀錄' }, { id: 'log', label: '登錄成績' }, { id: 'standards', label: '標準和提醒' }];
const field = 'h-11 min-w-0 rounded-xs border border-line bg-surface px-2 text-sm font-bold text-ink sm:px-3';

/** 成績與紀錄：各項目最好成績、登錄成績、參賽標準 */
export default function CompetitionResultsPage() {
  const { athletes, trainingGroups, appConfig, updateAppConfig, competitionResults, handleAddCompetitionResult, handleBatchImportCompetitionResults, handleDeleteCompetitionResult, showToast } = useApp();
  const thisYear = todayTaipei().slice(0, 4);
  const [tab, setTab] = useState('board');
  const [sex, setSex] = useState('male');
  const [year, setYear] = useState(thisYear);
  const [group, setGroup] = useState('all');
  const [editing, setEditing] = useState(null);
  const [start, setStart] = useState(null);

  const saved = appConfig?.qualifying_standards;
  const standards = useMemo(() => (Array.isArray(saved) && saved.length ? saved : buildQualifyingStandardRows116()), [saved]);
  const teamRecords = appConfig?.team_records;
  const years = useMemo(() => getAvailableRecordYears(athletes, competitionResults, thisYear), [athletes, competitionResults, thisYear]);
  const boards = useMemo(() => Object.fromEntries(['male', 'female'].map((s) => [s, buildAnnualRecordsBoard({ athletes, results: competitionResults, standards, teamRecords: teamRecords || {}, sex: s, year, groupFilter: group })])), [athletes, competitionResults, standards, teamRecords, year, group]);
  const records = useMemo(() => collectResults(athletes, competitionResults), [athletes, competitionResults]);
  const board = boards[sex];

  const saveTeamRecord = async (sec, form) => {
    const next = { ...(teamRecords || {}) };
    if (Object.values(form).some(Boolean)) next[sec.teamRecordKey] = { ...form, updatedDate: todayTaipei() };
    else delete next[sec.teamRecordKey];
    const ok = await updateAppConfig({ team_records: next }, { silent: true });
    if (ok) showToast(`${sec.event} 隊史紀錄已更新`);
    return ok;
  };

  return (
    <div className="space-y-4">
      <datalist id="md-track-events-list">{EVENTS.map((e) => <option key={e} value={e} />)}</datalist>
      <TextTabs label="成績與紀錄" items={TABS} value={tab} onChange={(id) => { setStart(null); setTab(id); }} />

      {tab === 'board' && (
        <>
          <div data-guide="filter" className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5 sm:gap-2">
            <div role="group" aria-label="性別" className="wk-seg flex rounded-full p-1">{[['male', '國男'], ['female', '國女']].map(([id, text]) => (
              <button key={id} type="button" aria-pressed={sex === id} onClick={() => setSex(id)} className={`h-10 rounded-full px-3.5 text-sm font-bold sm:px-5 ${sex === id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{text}</button>
            ))}</div>
            <select aria-label="年度" value={year} onChange={(e) => setYear(e.target.value)} className={field}>{years.map((y) => <option key={y} value={y}>{y} 年</option>)}<option value="all">歷年</option></select>
            <select aria-label="組別" value={group} onChange={(e) => setGroup(e.target.value)} className={field}><option value="all">全隊</option>{trainingGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
            <span className="ml-auto text-xs text-muted">{board.recordedEvents} 項有成績，{board.qualifiedEntries} 人次達標</span>
          </div>
          <RecordBoard key={`${sex}-${year}`} board={board} year={year} onEditTeam={setEditing} onLog={(event) => { setStart({ event }); setTab('log'); }} />
        </>
      )}

      {tab === 'log' && (
        <>
          <ResultForm athletes={athletes} trainingGroups={trainingGroups} competitions={appConfig?.competitions || []} start={start} onSubmit={handleAddCompetitionResult} />
          <PasteImport athletes={athletes} onImport={handleBatchImportCompetitionResults} />
          <ResultHistory records={records} onDelete={handleDeleteCompetitionResult} />
        </>
      )}

      {tab === 'standards' && <StandardsPanel standards={standards} config={appConfig} trainingGroups={trainingGroups} onUpdate={updateAppConfig} showToast={showToast} />}
      {editing && <TeamRecordDialog sec={editing} onSave={saveTeamRecord} onClose={() => setEditing(null)} />}
    </div>
  );
}
