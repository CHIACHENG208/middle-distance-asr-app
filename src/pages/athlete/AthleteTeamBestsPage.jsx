import React, { useEffect, useMemo, useState } from 'react';
import TextTabs from '../../components/common/TextTabs';
import { useApp } from '../../contexts/AppContext';
import { fetchTeamBests } from '../../services/supabaseClient';
import { eventProgress } from '../../features/athlete-progress/progressModel';
import { mergeResults } from '../../features/athlete-records/recordsModel';
import { todayTaipei } from '../../utils/taipeiDate';
import {
  buildLeaderboards,
  recentBests,
  rowsFromAthletes,
  rowsFromCompetitionResults,
  sexLabel,
} from '../../features/team-bests/teamBestsModel';

const SEX_OPTIONS = [
  { id: 'all', label: '男女都看' },
  { id: 'male', label: '男子' },
  { id: 'female', label: '女子' },
];

const TOP_N = 10;
const SELECT = 'h-11 rounded-xs border border-line bg-surface px-2 text-sm font-bold text-ink';

function RankBadge({ rank }) {
  const tone =
    rank === 1
      ? 'bg-split text-[#121211]'
      : rank === 2
        ? 'bg-ink text-white'
        : rank === 3
          ? 'bg-sand text-white'
          : 'border border-line bg-paper text-muted';
  return (
    <span
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-sm font-extrabold ${tone}`}
    >
      {rank}
    </span>
  );
}

function BoardRow({ row, groupName, gain = '' }) {
  const isRelay = Boolean(row.isRelay && row.relayMembers?.length > 0);
  return (
    <li
      className={`flex items-center gap-2.5 border-b border-line px-4 py-3 last:border-b-0 ${
        row.isMe
          ? 'bg-track-tint text-ink'
          : 'bg-surface text-ink hover:bg-paper'
      }`}
    >
      <RankBadge rank={row.rank} />
      <div className="min-w-0 flex-1">
        {isRelay ? (
          <div className="flex flex-wrap items-center gap-1">
            {row.relayMembers.map((member, idx) => (
              <span
                key={`${member}-${idx}`}
                className="inline-flex items-center gap-1 rounded-xs border border-line bg-paper px-1.5 py-0.5 text-xs font-bold text-ink"
              >
                <span className="font-mono text-xs font-extrabold text-track">
                  {idx + 1}棒
                </span>
                <span>{member}</span>
              </span>
            ))}
            {row.isMe && (
              <span className="rounded-xs bg-track px-1.5 py-0.5 text-xs font-bold text-white">
                有我
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
            <span className="truncate">{row.maskedName}</span>
            {row.isMe && (
              <span className="rounded-xs bg-track px-1.5 py-0.5 text-xs font-bold text-white">
                我
              </span>
            )}
          </div>
        )}
        <div className="mt-0.5 text-xs text-muted">
          {[
            !isRelay ? row.grade : null,
            sexLabel(row.sex),
            groupName,
            row.meetName,
            row.markDate,
          ]
            .filter(Boolean)
            .join('　')}
        </div>
        {row.isMe && gain && <div className="mt-0.5 text-sm font-bold text-turf">比第一場{gain}</div>}
      </div>
      <span
        className={`shrink-0 font-scoreboard text-xl font-extrabold tabular-nums ${
          row.isMe ? 'text-track' : 'text-ink'
        }`}
      >
        {row.display}
      </span>
    </li>
  );
}

export default function AthleteTeamBestsPage() {
  const { athletes, currentAthlete, trainingGroups = [], competitionResults = [] } = useApp();
  const [remoteRows, setRemoteRows] = useState(undefined); // undefined = 讀取中，null = 改用本機
  const [loadError, setLoadError] = useState('');
  const [sex, setSex] = useState('all');
  const [groupId, setGroupId] = useState('all');
  const [event, setEvent] = useState('');

  useEffect(() => {
    let alive = true;
    fetchTeamBests()
      .then((rows) => {
        if (alive) setRemoteRows(rows);
      })
      .catch(() => {
        if (!alive) return;
        setLoadError('全隊成績暫時讀不到，先顯示手機裡有的資料。');
        setRemoteRows(null);
      });
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(() => {
    const base = remoteRows ? remoteRows : rowsFromAthletes(athletes, currentAthlete?.id);
    const relayExtras = rowsFromCompetitionResults(
      competitionResults,
      athletes,
      currentAthlete?.id
    );
    return [...base, ...relayExtras];
  }, [remoteRows, athletes, competitionResults, currentAthlete?.id]);

  const boards = useMemo(
    () =>
      buildLeaderboards(rows, {
        sex,
        groupId,
        myAthleteName: currentAthlete?.name || '',
      }),
    [rows, sex, groupId, currentAthlete?.name]
  );

  const groupName = useMemo(() => {
    const map = new Map(trainingGroups.map((g) => [g.id, g.short_name || g.name]));
    return (id) => map.get(id) || '';
  }, [trainingGroups]);

  const myResults = useMemo(() => mergeResults(competitionResults, currentAthlete), [competitionResults, currentAthlete]);
  const recent = useMemo(() => recentBests(boards, { today: todayTaipei(), groupId: currentAthlete?.groupId }), [boards, currentAthlete?.groupId]);

  const groupOptions = useMemo(() => {
    const used = new Set(rows.map((r) => r.groupId).filter(Boolean));
    return trainingGroups.filter((g) => used.has(g.id));
  }, [rows, trainingGroups]);

  const activeEvent = useMemo(() => {
    if (event && boards.some((b) => b.event === event)) return event;
    const myMain = currentAthlete?.mainEvent;
    if (myMain && boards.some((b) => b.event === myMain)) return myMain;
    return boards[0]?.event || '';
  }, [event, boards, currentAthlete?.mainEvent]);

  const activeBoard = useMemo(
    () => boards.find((b) => b.event === activeEvent) || null,
    [boards, activeEvent]
  );

  const topEntries = activeBoard ? activeBoard.entries.slice(0, TOP_N) : [];
  const myEntry = activeBoard ? activeBoard.entries.find((e) => e.isMe) : null;
  const myGain = activeBoard && !activeBoard.isRelay ? eventProgress(myResults, activeBoard.event)?.gain || '' : '';
  const showMyRowBelow = Boolean(myEntry && !topEntries.some((e) => e.isMe));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-black text-ink">全隊最佳成績</h1>
        <div data-guide="filter" className="flex gap-2">
          <select aria-label="男女" value={sex} onChange={(e) => setSex(e.target.value)} className={SELECT}>
            {SEX_OPTIONS.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
          </select>
          {groupOptions.length > 1 && (
            <select aria-label="組別" value={groupId} onChange={(e) => setGroupId(e.target.value)} className={SELECT}>
              <option value="all">全部組別</option>
              {groupOptions.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          )}
        </div>
      </div>

      {loadError && (
        <div className="rounded-xs border border-sand/40 bg-sand-tint px-3 py-2 text-xs font-bold text-sand">
          {loadError}
        </div>
      )}

      {remoteRows === undefined && rows.length === 0 ? (
        <div className="field-sheet p-6 text-center text-sm text-muted">讀取中…</div>
      ) : boards.length === 0 ? (
        <div className="field-sheet p-6 text-center text-sm text-muted">
          還沒有成績。
        </div>
      ) : (
        <>
          <TextTabs label="項目" items={boards.map((b) => ({ id: b.event, label: b.event }))} value={activeEvent} onChange={setEvent} />

          {/* 單項排行榜 */}
          {activeBoard && (
            <section data-guide="board" className="field-sheet overflow-hidden">
              <ul>
                {topEntries.map((row) => (
                  <BoardRow
                    key={row.athleteKey}
                    row={row}
                    groupName={groupName(row.groupId)}
                    gain={myGain}
                  />
                ))}
              </ul>
              {showMyRowBelow && myEntry && (
                <div className="border-t-2 border-track">
                  <ul>
                    <BoardRow row={myEntry} groupName={groupName(myEntry.groupId)} gain={myGain} />
                  </ul>
                </div>
              )}
            </section>
          )}

          {recent.length > 0 && (
            <section data-guide="recent" className="field-sheet">
              <h2 className="px-4 pt-4 text-base font-black text-ink">最近創下最佳的隊友</h2>
              <ul className="divide-y divide-line">
                {recent.map((r) => (
                  <li key={`${r.athleteKey}-${r.event}`}>
                    <button type="button" onClick={() => setEvent(r.event)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
                      <span className="min-w-0 flex-1"><strong className="block truncate text-base text-ink">{r.maskedName}{r.isMe ? '（我）' : ''}</strong><span className="block text-sm text-muted">{Number(r.markDate.slice(5, 7))}/{Number(r.markDate.slice(8, 10))}　{r.event}</span></span>
                      <span className="shrink-0 text-lg font-black tabular-nums text-ink">{r.display}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <p className="text-center text-xs text-muted">只有登入的隊員和教練看得到。</p>
    </div>
  );
}
