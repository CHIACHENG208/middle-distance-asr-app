import React, { useEffect, useMemo, useState } from 'react';
import { Medal, Trophy, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { fetchTeamBests } from '../../services/supabaseClient';
import {
  buildLeaderboards,
  rowsFromAthletes,
  rowsFromCompetitionResults,
  sexLabel,
} from '../../features/team-bests/teamBestsModel';

const SEX_OPTIONS = [
  { id: 'all', label: '全部' },
  { id: 'male', label: '男子' },
  { id: 'female', label: '女子' },
];

const TOP_N = 10;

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
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs font-scoreboard text-sm font-extrabold ${tone}`}
    >
      {rank}
    </span>
  );
}

function BoardRow({ row, groupName }) {
  const isRelay = Boolean(row.isRelay && row.relayMembers?.length > 0);
  return (
    <li
      className={`flex items-center gap-2.5 border-b border-line px-3.5 py-2.5 last:border-b-0 ${
        row.isMe
          ? 'border-l-4 border-l-track bg-track-tint text-ink'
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
                <span className="font-mono text-[0.625rem] font-extrabold text-track">
                  {idx + 1}棒
                </span>
                <span>{member}</span>
              </span>
            ))}
            {row.isMe && (
              <span className="rounded-xs bg-track px-1.5 py-0.5 text-[0.625rem] font-bold text-white">
                有我
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
            <span className="truncate">{row.maskedName}</span>
            {row.isMe && (
              <span className="rounded-xs bg-track px-1.5 py-0.5 text-[0.625rem] font-bold text-white">
                我
              </span>
            )}
          </div>
        )}
        <div className="mt-0.5 text-[0.6875rem] text-muted">
          {[
            !isRelay ? row.grade : null,
            sexLabel(row.sex) ? `${sexLabel(row.sex)}子組` : null,
            groupName,
            row.meetName,
            row.markDate,
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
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
  const showMyRowBelow = Boolean(myEntry && !topEntries.some((e) => e.isMe));

  return (
    <div className="space-y-4">
      <section className="field-sheet overflow-hidden">
        <div className="bg-ink text-white">
          <div className="track-lane-bar" />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div>
              <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold text-split">
                <Trophy className="h-3.5 w-3.5" />
                全隊最佳成績榜
              </div>
              <h1 className="font-editorial-title text-lg font-bold text-white">
                明德田徑隊 PB 榮譽榜
              </h1>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xs border border-white/25 bg-white/10 px-2.5 py-1 font-mono text-[0.6875rem] font-bold text-white">
              <Users className="h-3.5 w-3.5 text-split" />
              {boards.length} 個項目
            </span>
          </div>
        </div>

        {/* 性別與組別篩選（高對比語意底色） */}
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-paper px-4 py-2.5 text-xs">
          <div className="inline-flex overflow-hidden rounded-xs border border-line bg-surface">
            {SEX_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSex(opt.id)}
                className={`px-3 py-1.5 font-bold transition ${
                  sex === opt.id
                    ? 'bg-track text-white'
                    : 'text-ink hover:bg-subtle'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {groupOptions.length > 1 && (
            <select
              aria-label="篩選組別"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="h-8 rounded-xs border border-line bg-surface px-2.5 text-xs font-bold text-ink outline-none focus:border-track"
            >
              <option value="all">全部組別</option>
              {groupOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {loadError && (
        <div className="rounded-xs border border-sand/40 bg-sand-tint px-3 py-2 text-xs font-bold text-sand">
          {loadError}
        </div>
      )}

      {remoteRows === undefined && rows.length === 0 ? (
        <div className="field-sheet p-8 text-center text-xs text-muted">載入全隊最佳成績中...</div>
      ) : boards.length === 0 ? (
        <div className="field-sheet border-dashed p-8 text-center text-xs text-muted">
          目前篩選條件下尚無全隊 PB 紀錄。
        </div>
      ) : (
        <>
          {/* 項目快選列 */}
          <div className="flex flex-wrap gap-1.5">
            {boards.map((b) => {
              const active = b.event === activeEvent;
              return (
                <button
                  key={b.event}
                  type="button"
                  onClick={() => setEvent(b.event)}
                  className={`rounded-xs border px-2.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-track bg-track text-white'
                      : 'border-line bg-surface text-ink hover:border-ink'
                  }`}
                >
                  {b.event} ({b.entries.length}
                  {b.isRelay ? '組' : ''})
                </button>
              );
            })}
          </div>

          {/* 單項排行榜 */}
          {activeBoard && (
            <section className="field-sheet overflow-hidden">
              <div className="flex items-center justify-between bg-ink px-4 py-2.5 text-white">
                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <Medal className="h-4 w-4 text-split" />
                  {activeBoard.event}
                </div>
                <span className="font-mono text-[0.6875rem] text-white/80">
                  顯示前 {Math.min(TOP_N, activeBoard.entries.length)} 名 ／ 共{' '}
                  {activeBoard.entries.length} {activeBoard.isRelay ? '組' : '人'}
                </span>
              </div>
              <ul>
                {topEntries.map((row) => (
                  <BoardRow
                    key={row.athleteKey}
                    row={row}
                    groupName={groupName(row.groupId)}
                  />
                ))}
              </ul>
              {showMyRowBelow && myEntry && (
                <div className="border-t-2 border-track">
                  <div className="bg-track-tint px-3.5 py-1 text-[0.6875rem] font-extrabold text-track">
                    我的排名
                  </div>
                  <ul>
                    <BoardRow row={myEntry} groupName={groupName(myEntry.groupId)} />
                  </ul>
                </div>
              )}
            </section>
          )}
        </>
      )}

      <p className="text-center text-[0.6875rem] text-muted">
        隊內專屬實名排行榜（僅限登入隊員與教練檢視，外部未登入訪客無法存取）。
      </p>
    </div>
  );
}
