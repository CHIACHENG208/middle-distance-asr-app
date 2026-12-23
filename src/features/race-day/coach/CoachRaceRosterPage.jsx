import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, FileSpreadsheet, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import { todayTaipei } from '../../../utils/taipeiDate';
import { DEFAULT_CHECKIN_MINS, formatOfficialLeaveList } from '../raceDayModel';
import { buildAthleteRosterRows } from '../raceRosterModel';
import {
  deleteRaceMeet,
  fetchRaceMeets,
  fetchRacePlans,
  saveAthleteRacePlan,
  saveRaceMeet,
} from '../../../services/raceDayService';
import ExcelImportModal from './ExcelImportModal';
import AthleteRosterMatrix from './AthleteRosterMatrix';
import MeetEntryEditor from './MeetEntryEditor';
import CoachTimelineBoard from './CoachTimelineBoard';
import MeetBoard from '../meet-board/MeetBoard';

export default function CoachRaceRosterPage() {
  const { athletes, trainingGroups, coachProfile, appConfig, updateAppConfig, showToast } = useApp();
  const [meets, setMeets] = useState([]);
  const [activeMeetId, setActiveMeetId] = useState('');
  const [plans, setPlans] = useState([]);
  const [tab, setTab] = useState('board'); // 'board' | 'roster' | 'entries' | 'timeline'
  const [importOpen, setImportOpen] = useState(false);
  const [leaveDate, setLeaveDate] = useState('');
  const [loading, setLoading] = useState(true);
  const debounceRef = useRef(null);

  const canEditRace =
    coachProfile?.role === 'super_admin' ||
    (coachProfile?.role === 'coach' && Boolean(coachProfile?.permissions?.can_edit_plans));

  useEffect(() => {
    let alive = true;
    fetchRaceMeets()
      .then((list) => {
        if (!alive) return;
        setMeets(list);
        if (list.length > 0) setActiveMeetId(list[0].id);
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!activeMeetId) {
      setPlans([]);
      return;
    }
    let alive = true;
    fetchRacePlans(activeMeetId).then((list) => {
      if (alive) setPlans(list);
    });
    return () => { alive = false; };
  }, [activeMeetId]);

  const activeMeet = useMemo(
    () => meets.find((m) => m.id === activeMeetId) || meets[0] || null,
    [meets, activeMeetId]
  );

  const rosterRows = useMemo(
    () => (activeMeet ? buildAthleteRosterRows(activeMeet, athletes, plans) : []),
    [activeMeet, athletes, plans]
  );

  const meetDates = useMemo(
    () => [...new Set((activeMeet?.entries || []).map((e) => e.date).filter(Boolean))].sort(),
    [activeMeet]
  );

  const persistMeet = useCallback(
    async (nextMeet, toastMsg = '') => {
      const saved = await saveRaceMeet({
        ...nextMeet,
        updated_by: coachProfile?.username || 'coach',
      });
      setMeets((prev) => [saved, ...prev.filter((m) => m.id !== saved.id)]);
      setActiveMeetId(saved.id);
      // 單向同步至行事曆目標賽事（僅公開基本賽事名稱與日期，不把選手行蹤寫進 app_config）
      if (saved.start_date && saved.name && updateAppConfig) {
        const list = Array.isArray(appConfig?.competitions) ? appConfig.competitions : [];
        const existingIdx = list.findIndex((c) => c.raceMeetId === saved.id);
        const entry = {
          ...(existingIdx >= 0 ? list[existingIdx] : { id: `comp-${saved.id}`, priority: 'A', scopeType: 'all' }),
          raceMeetId: saved.id,
          name: saved.name,
          dateIso: saved.start_date,
          endDateIso: saved.end_date || saved.start_date,
        };
        const changed =
          existingIdx < 0 ||
          list[existingIdx].name !== entry.name ||
          list[existingIdx].dateIso !== entry.dateIso ||
          list[existingIdx].endDateIso !== entry.endDateIso;
        if (changed) {
          const nextComps = existingIdx >= 0
            ? list.map((c, i) => (i === existingIdx ? entry : c))
            : [...list, entry];
          updateAppConfig({ competitions: nextComps }, { silent: true });
        }
      }
      if (toastMsg) showToast?.(toastMsg);
    },
    [coachProfile?.username, showToast, appConfig?.competitions, updateAppConfig]
  );

  // 800ms 防抖儲存，避免打字逐字寫資料庫
  const persistMeetDebounced = useCallback(
    (nextMeet) => {
      setMeets((prev) => prev.map((m) => (m.id === nextMeet.id ? nextMeet : m)));
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        persistMeet(nextMeet);
      }, 800);
    },
    [persistMeet]
  );

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const handleCreateEmptyMeet = async () => {
    if (!canEditRace) return;
    const today = todayTaipei();
    const blank = {
      id: `meet-${Date.now()}`,
      name: `新賽會 (${today})`,
      start_date: today,
      end_date: today,
      status: 'published',
      default_checkin_mins: { ...DEFAULT_CHECKIN_MINS },
      assemblies: [],
      entries: [],
      notices: [],
    };
    await persistMeet(blank, '已建立空白賽會');
  };

  const handleImportExcel = async (parsed) => {
    const today = todayTaipei();
    const imported = {
      id: `meet-${Date.now()}`,
      name: parsed.meetName,
      start_date: parsed.startDate || today,
      end_date: parsed.endDate || parsed.startDate || today,
      status: 'published',
      default_checkin_mins: { ...DEFAULT_CHECKIN_MINS },
      assemblies: parsed.assemblies,
      entries: parsed.entries,
      notices: parsed.notices,
    };
    await persistMeet(imported, `已匯入「${imported.name}」`);
    setImportOpen(false);
  };

  const handleDeleteActiveMeet = async () => {
    if (!canEditRace || !activeMeet) return;
    if (!window.confirm(`確定刪除賽會「${activeMeet.name}」與其所有出賽計畫嗎？`)) return;
    await deleteRaceMeet(activeMeet.id);
    const remaining = meets.filter((m) => m.id !== activeMeet.id);
    setMeets(remaining);
    setActiveMeetId(remaining[0]?.id || '');
    showToast?.('已刪除賽會');
  };

  const handleSavePlan = async (planPayload) => {
    const saved = await saveAthleteRacePlan(planPayload);
    setPlans((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
    showToast?.('已儲存選手熱身計畫與教練提醒');
  };

  const handleCopyText = async (text, msg) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast?.(msg || '已複製到剪貼簿');
    } catch {
      showToast?.('瀏覽器未授權剪貼簿，請手動複製');
    }
  };

  return (
    <div className="space-y-4">
      <header className="field-sheet p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-editorial-title text-lg font-bold text-ink">出賽名單與比賽日中心</h1>
            <p className="text-xs text-muted">
              匯入賽程、安排項目、算檢錄和熱身時間，延誤時可以順延
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {!canEditRace && (
              <span className="inline-flex items-center gap-1 rounded bg-paper px-2.5 py-1 font-bold text-muted">
                <ShieldCheck className="h-3.5 w-3.5" />唯讀檢視模式
              </span>
            )}
            {canEditRace && (
              <>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded bg-track px-3 font-bold text-white hover:bg-track-dark"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel 匯入／下載範本
                </button>
                <button
                  type="button"
                  onClick={handleCreateEmptyMeet}
                  className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新建空賽會
                </button>
              </>
            )}
          </div>
        </div>

        {meets.length > 0 && activeMeet && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeMeet.id}
                onChange={(e) => setActiveMeetId(e.target.value)}
                className="h-8 rounded border border-line bg-surface px-2.5 font-bold text-ink"
              >
                {meets.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}（{m.start_date || '未定'}）
                  </option>
                ))}
              </select>
              {canEditRace && (
                <>
                  <input
                    type="text"
                    value={activeMeet.name}
                    onChange={(e) => persistMeetDebounced({ ...activeMeet, name: e.target.value })}
                    className="h-8 w-44 rounded border border-line bg-surface px-2 text-ink"
                    aria-label="賽會名稱"
                  />
                  <select
                    value={activeMeet.status || 'published'}
                    onChange={(e) => persistMeet({ ...activeMeet, status: e.target.value }, '已更新發佈狀態')}
                    className="h-8 rounded border border-line bg-surface px-2 text-ink"
                  >
                    <option value="published">已發佈（選手可見）</option>
                    <option value="draft">草稿（僅教練）</option>
                    <option value="archived">已封存</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleDeleteActiveMeet}
                    className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-2.5 text-muted hover:text-track"
                    title="刪除賽會"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                className="h-8 rounded border border-line bg-surface px-2 text-ink"
              >
                <option value="">全賽期公假</option>
                {meetDates.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    formatOfficialLeaveList(activeMeet, leaveDate || null, rosterRows),
                    '已複製當日出賽公假名單'
                  )
                }
                className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle"
              >
                <Copy className="h-3.5 w-3.5" />
                複製公假名單
              </button>
            </div>
          </div>
        )}
      </header>

      {loading ? (
        <div className="field-sheet p-8 text-center text-xs text-muted">賽會資料載入中…</div>
      ) : !activeMeet ? (
        <div className="field-sheet p-8 text-center text-xs text-muted space-y-2">
          <div>尚未建立任何賽會，請點擊上方「Excel 匯入／下載範本」或「新建空賽會」。</div>
        </div>
      ) : (
        <>
          {canEditRace && (
            <details className="field-sheet p-3 text-xs">
              <summary className="cursor-pointer font-bold text-ink">
                全隊注意事項（{(activeMeet.notices || []).length} 則，點擊編輯）
              </summary>
              <textarea
                rows={3}
                value={(activeMeet.notices || []).join('\n')}
                onChange={(e) =>
                  persistMeetDebounced({
                    ...activeMeet,
                    notices: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                  })
                }
                placeholder="每行一則注意事項，例如：請攜帶比賽服、號碼布、別針、學生證、健保卡與釘鞋"
                className="mt-2 w-full rounded border border-line bg-surface p-2 text-ink"
              />
            </details>
          )}

          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { id: 'board', label: '1. 多日總表與車次' },
              { id: 'roster', label: '2. 出賽名單' },
              { id: 'entries', label: '3. 賽程與熱身設定' },
              { id: 'timeline', label: '4. 比賽日時間軸' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-10 rounded-xs border px-4 font-bold ${
                  tab === t.id ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink hover:bg-subtle'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'board' && (
            <MeetBoard
              meet={activeMeet}
              athletes={athletes}
              canEditRace={canEditRace}
              onUpdateMeet={persistMeetDebounced}
              onCopyText={handleCopyText}
            />
          )}

          {tab === 'roster' && (
            <AthleteRosterMatrix
              meet={activeMeet}
              rosterRows={rosterRows}
              trainingGroups={trainingGroups}
              canEditRace={canEditRace}
              onUpdateMeet={persistMeet}
              onCopyText={handleCopyText}
            />
          )}
          {tab === 'entries' && (
            <MeetEntryEditor
              meet={activeMeet}
              athletes={athletes}
              canEditRace={canEditRace}
              onUpdateMeet={persistMeet}
              showToast={showToast}
            />
          )}
          {tab === 'timeline' && (
            <CoachTimelineBoard
              meet={activeMeet}
              rosterRows={rosterRows}
              canEditRace={canEditRace}
              onSavePlan={handleSavePlan}
            />
          )}
        </>
      )}

      {importOpen && (
        <ExcelImportModal
          athletes={athletes}
          onImport={handleImportExcel}
          onClose={() => setImportOpen(false)}
        />
      )}
    </div>
  );
}
