import React, { useEffect, useMemo, useState } from 'react';
import { Medal, Trophy, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { fetchTeamBests } from '../../services/supabaseClient';
import {
  buildLeaderboards,
  rowsFromAthletes,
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
      ? 'bg-split text-ink'
      : rank === 2
        ? 'bg-surface text-ink'
        : rank === 3
          ? 'bg-sand text-white'
          : 'bg-transparent text-split/80';
  return (
    <span
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs font-scoreboard text-sm font-extrabold ${tone}`}
    >
      {rank}
    </span>
  );
}

function BoardRow({ row, groupName }) {
  return (
    <li
      className={`flex items-center gap-2.5 border-b border-white/10 px-3 py-2 last:border-b-0 ${
        row.isMe ? 'bg-track text-white' : 'text-white'
      }`}
    >
      <RankBadge rank={row.rank} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm font-bold">
          <span className="truncate">{row.maskedName}</span>
          {row.isMe && (
            <span className="rounded-xs bg-white px-1 text-[0.625rem] font-bold text-track">我</span>
          )}
        </div>
        <div className={`text-[0.625rem] ${row.isMe ? 'text-white/85' : 'text-white/55'}`}>
          {[row.grade, sexLabel(row.sex), groupName].filter(Boolean).join(' · ')}
          {row.markDate ? ` · ${row.markDate}` : ''}
        </div>
      </div>
      <span
        className={`font-scoreboard text-lg font-extrabold tabular-nums ${
          row.isMe ? 'text-white' : 'text-split'
        }`}
      >
        {row.display}
      </span>
    </li>
  );
}

export default function AthleteTeamBestsPage() {
  const { athletes, currentAthlete, trainingGroups = [] } = useApp();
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

  const rows = useMemo(
    () => (remoteRows ? remoteRows : rowsFromAthletes(athletes, currentAthlete?.id)),
    [remoteRows, athletes, currentAthlete?.id]
  );
  const boards = useMemo(() => buildLeaderboards(rows, { sex, groupId }), [rows, sex, groupId]);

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
      <section className="field-sheet overflow-hidden bg-ink text-white">
        <div className="track-lane-bar" />
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold text-split">
              <Trophy className="h-3.5 w-3.5" />
              全隊最佳成績榜
            </div>
            <h1 className="font-editorial-title text-lg font-bold text-white">
              明德田徑隊 PB 計分板
            </h1>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xs border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[0.6875rem] text-white/85">
            <Users className="h-3.5 w-3.5 text-split" />
            {boards.length} 個項目
          </span>
        </div>

        {/* 性別與組別篩選 */}
        <div className="flex flex-wrap items-center gap-2 border-t border-white/10 bg-white/5 px-4 py-2.5 text-xs">
          <div className="inline-flex overflow-hidden rounded-xs border border-white/20">
            {SEX_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSex(opt.id)}
                className={`px-2.5 py-1 font-bold transition ${
                  sex === opt.id ? 'bg-split text-ink' : 'text-white/75 hover:text-white'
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
              className="h-7 rounded-xs border border-white/20 bg-ink px-2 text-xs font-bold text-white outline-none focus:border-split"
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
                  className={`rounded-xs border px-2.5 py-1 text-xs font-bold transition ${
                    active
                      ? 'border-track bg-track text-white'
                      : 'border-line bg-surface text-ink hover:border-ink'
                  }`}
                >
                  {b.event} ({b.entries.length})
                </button>
              );
            })}
          </div>

          {/* 單項計分板 */}
          {activeBoard && (
            <section className="field-sheet overflow-hidden bg-ink text-white">
              <div className="flex items-center justify-between border-b border-white/15 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <Medal className="h-4 w-4 text-split" />
                  {activeBoard.event}
                </div>
                <span className="font-mono text-[0.6875rem] text-white/65">
                  顯示前 {Math.min(TOP_N, activeBoard.entries.length)} 名 ／ 共 {activeBoard.entries.length} 人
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
                <div className="border-t-2 border-split/60">
                  <div className="bg-white/5 px-3 py-1 text-[0.625rem] font-bold text-split">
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
