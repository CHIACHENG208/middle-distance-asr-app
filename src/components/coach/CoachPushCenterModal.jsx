import { useCallback, useEffect, useMemo, useState } from 'react';
import ModalPortal from '../common/ModalPortal';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Megaphone,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  coachBroadcastPush,
  coachFetchPushSummary,
  coachRemindUncheckedPush,
} from '../../services/pushNotificationService';
import PushNotificationCard from '../athlete/PushNotificationCard';

export default function CoachPushCenterModal({
  open,
  onClose,
  athletes = [],
  trainingGroups = [],
  defaultGroupId = 'all',
  showToast,
}) {
  const [targetMode, setTargetMode] = useState('group'); // 'group' | 'athletes'
  const [groupId, setGroupId] = useState(defaultGroupId || 'all');
  const [selectedAthleteIds, setSelectedAthleteIds] = useState([]);
  const [athleteSearch, setAthleteSearch] = useState('');
  const [includeSelf, setIncludeSelf] = useState(true);

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [sendingRemind, setSendingRemind] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const [title, setTitle] = useState('明德田徑｜訓練公告');
  const [body, setBody] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await coachFetchPushSummary({ groupId: targetMode === 'athletes' ? 'all' : groupId });
      setSummary(data);
    } catch (err) {
      setLoadError(err?.message || '現在連不上通知服務');
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [groupId, targetMode]);

  useEffect(() => {
    if (open) loadSummary();
  }, [open, loadSummary]);

  const subscribedIdSet = useMemo(
    () => new Set((summary?.subscribedAthletes || []).map((a) => String(a.id))),
    [summary]
  );

  const filteredAthletes = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    const list = (Array.isArray(athletes) ? athletes : []).filter((a) => {
      if (!q) return true;
      return `${a.name || ''} ${a.grade || ''} ${a.mainEvent || ''}`.toLowerCase().includes(q);
    });
    // 已開通通知的選手排前面，方便教練直接選
    return [...list].sort((a, b) => {
      const aSub = subscribedIdSet.has(String(a.id)) ? 1 : 0;
      const bSub = subscribedIdSet.has(String(b.id)) ? 1 : 0;
      if (aSub !== bSub) return bSub - aSub;
      return String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hant');
    });
  }, [athletes, athleteSearch, subscribedIdSet]);

  if (!open) return null;

  const toggleAthlete = (id) => {
    const sid = String(id);
    setSelectedAthleteIds((prev) =>
      prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
    );
  };

  const handleRemindUnchecked = async () => {
    setSendingRemind(true);
    try {
      const res = await coachRemindUncheckedPush({ groupId });
      if (res.sent > 0) {
        showToast?.(
          `提醒了 ${res.targetCount || res.sent} 人，送到 ${res.sent} 台手機`
        );
      } else {
        showToast?.(res.message || '開了通知的人都回報了');
      }
    } catch (err) {
      showToast?.(err?.message || '沒有送出去', 'error');
    } finally {
      setSendingRemind(false);
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    if (targetMode === 'athletes' && selectedAthleteIds.length === 0) {
      showToast?.('先選要通知誰', 'error');
      return;
    }
    setSendingBroadcast(true);
    try {
      const res = await coachBroadcastPush({
        groupId: targetMode === 'athletes' ? 'all' : groupId,
        athleteIds: targetMode === 'athletes' ? selectedAthleteIds : undefined,
        includeSelf,
        title: title.trim(),
        body: body.trim(),
        url: '/athlete/today',
      });
      if (res.sent > 0) {
        const parts = [];
        if (res.targetCount > 0) parts.push(`通知了 ${res.targetCount} 人`);
        else parts.push('選的人都還沒開通知');
        if (res.coachCopyCount > 0) parts.push('你自己也收到一份');
        showToast?.(`${parts.join('，')}，送到 ${res.sent} 台手機`);
        setBody('');
      } else {
        showToast?.(res.message || '這些人都還沒開通知');
      }
    } catch (err) {
      showToast?.(err?.message || '沒有送出去', 'error');
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="手機通知"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-3 sm:p-5"
      >
        <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xs border-2 border-ink bg-paper text-xs text-ink shadow-xl">
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 shrink-0 text-track" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-ink">手機通知</h2>
              <p className="text-[0.6875rem] text-muted">
                傳給全隊、一組或幾個人
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xs border border-line bg-paper text-ink hover:bg-subtle"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* 系統診斷 */}
          <section className="space-y-2.5 rounded-xs border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-ink">現在的狀況</div>
              <button
                type="button"
                disabled={loading}
                onClick={loadSummary}
                className="inline-flex h-8 items-center gap-1 rounded-xs border border-line bg-paper px-2.5 font-bold text-ink hover:bg-subtle disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                重新檢查
              </button>
            </div>

            {loadError ? (
              <div className="flex items-start gap-2 rounded-xs border border-track/40 bg-track-tint p-2.5 font-bold text-track">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{loadError}</span>
              </div>
            ) : summary ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-xs border border-line bg-paper p-2.5">
                  <div className="text-[0.6875rem] text-muted">通知金鑰</div>
                  <div className={`mt-0.5 flex items-center gap-1 font-extrabold ${summary.configured ? 'text-turf' : 'text-track'}`}>
                    {summary.configured ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                    {summary.configured ? '設好了' : '還沒設定'}
                  </div>
                </div>
                <div className="rounded-xs border border-line bg-paper p-2.5">
                  <div className="text-[0.6875rem] text-muted">資料表</div>
                  <div className={`mt-0.5 flex items-center gap-1 font-extrabold ${!summary.tableMissing ? 'text-turf' : 'text-track'}`}>
                    {!summary.tableMissing ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                    {!summary.tableMissing ? '建好了' : '要先執行 SQL'}
                  </div>
                </div>
                <div className="rounded-xs border border-line bg-paper p-2.5">
                  <div className="text-[0.6875rem] text-muted">開了通知的人</div>
                  <div className="mt-0.5 flex items-center gap-1 font-mono text-sm font-extrabold text-ink">
                    <Users className="h-3.5 w-3.5 text-track" />
                    {summary.subscribedCount} / {summary.totalAthletes} 人
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-muted">檢查中…</div>
            )}

            {summary?.subscribedAthletes?.length > 0 && (
              <div className="text-[0.6875rem] text-muted">
                開了通知：
                <span className="font-bold text-ink">
                  {summary.subscribedAthletes.map((a) => a.name).join('、')}
                </span>
              </div>
            )}
          </section>

          {/* 一鍵提醒未回報 */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-line bg-surface p-3.5">
            <div className="min-w-0 flex-1">
              <div className="font-extrabold text-ink">提醒還沒回報的人</div>
              <p className="mt-0.5 text-[0.6875rem] text-muted">
                填過的和請假的不會收到。每天晚上 8 點也會自動提醒一次。
              </p>
            </div>
            <button
              type="button"
              disabled={sendingRemind || !summary?.configured || summary?.tableMissing}
              onClick={handleRemindUnchecked}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xs bg-ink px-3.5 font-bold text-white hover:opacity-90 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5 text-split" />
              {sendingRemind ? '傳送中…' : '現在提醒'}
            </button>
          </section>

          {/* 發送通知（支援全隊或一組／單一或多位選手） */}
          <form onSubmit={handleBroadcast} className="space-y-3 rounded-xs border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold text-ink">
                <Megaphone className="h-4 w-4 text-track" />
                傳一則通知
              </div>
              <div className="inline-flex rounded-xs border border-line bg-paper p-0.5 font-bold">
                <button
                  type="button"
                  onClick={() => setTargetMode('group')}
                  className={`rounded-xs px-2.5 py-1 ${
                    targetMode === 'group' ? 'bg-ink text-white' : 'text-ink'
                  }`}
                >
                  全隊或一組
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode('athletes')}
                  className={`inline-flex items-center gap-1 rounded-xs px-2.5 py-1 ${
                    targetMode === 'athletes' ? 'bg-track text-white' : 'text-ink'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  選人 {selectedAthleteIds.length || ''}
                </button>
              </div>
            </div>

            {targetMode === 'group' ? (
              <label className="block font-bold text-muted">
                傳給誰
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xs border border-line bg-paper px-2.5 text-xs font-bold text-ink"
                >
                  <option value="all">全隊</option>
                  {trainingGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="space-y-2 rounded-xs border border-line bg-paper p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
                    <input
                      type="text"
                      value={athleteSearch}
                      onChange={(e) => setAthleteSearch(e.target.value)}
                      placeholder="找名字"
                      className="h-8 w-full rounded-xs border border-line bg-surface pl-8 pr-2 text-xs text-ink"
                    />
                  </div>
                  {selectedAthleteIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedAthleteIds([])}
                      className="h-8 rounded-xs border border-line bg-surface px-2 font-bold text-muted hover:text-ink"
                    >
                      全部取消
                    </button>
                  )}
                </div>
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto py-0.5">
                  {filteredAthletes.map((a) => {
                    const active = selectedAthleteIds.includes(String(a.id));
                    const hasPush = subscribedIdSet.has(String(a.id));
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleAthlete(a.id)}
                        className={`inline-flex items-center gap-1 rounded-xs border px-2 py-1 text-xs font-bold transition ${
                          active
                            ? 'border-track bg-track text-white'
                            : hasPush
                              ? 'border-turf/45 bg-turf-tint text-turf hover:border-ink'
                              : 'border-line bg-surface text-muted hover:text-ink'
                        }`}
                      >
                        <span>{a.name}</span>
                        <span className={`text-[0.625rem] ${active ? 'text-white/85' : ''}`}>
                          {hasPush ? '開了' : '沒開'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="block font-bold text-muted">
              標題
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例：明德田徑｜今天下雨改室內訓練"
                className="mt-1 h-9 w-full rounded-xs border border-line bg-paper px-2.5 text-xs font-bold text-ink"
              />
            </label>
            <label className="block font-bold text-muted">
              內容
              <textarea
                rows={2}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="例：下午 4:00 改至重訓室集合，請帶室內運動鞋與毛巾。"
                className="mt-1 w-full rounded-xs border border-line bg-paper p-2.5 text-xs text-ink"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2 font-bold text-ink">
              <input
                type="checkbox"
                checked={includeSelf}
                onChange={(e) => setIncludeSelf(e.target.checked)}
                className="accent-track"
              />
              <span>我自己也收一份</span>
            </label>

            <button
              type="submit"
              disabled={sendingBroadcast || !body.trim() || !summary?.configured || summary?.tableMissing}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingBroadcast
                ? '傳送中…'
                : targetMode === 'athletes'
                  ? `傳給這 ${selectedAthleteIds.length} 人`
                  : '傳出去'}
            </button>
          </form>

          {/* 教練自己的手機／電腦裝置測試 */}
          <PushNotificationCard showToast={showToast} />
        </div>
      </div>
      </div>
    </ModalPortal>
  );
}
