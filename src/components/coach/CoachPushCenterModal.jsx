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
      setLoadError(err?.message || '無法連線推播服務');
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
          `已提醒 ${res.targetCount || res.sent} 位未回報選手（成功送達 ${res.sent} 台裝置）`
        );
      } else {
        showToast?.(res.message || '目前沒有已開啟通知且尚未回報的選手');
      }
    } catch (err) {
      showToast?.(err?.message || '發送提醒失敗', 'error');
    } finally {
      setSendingRemind(false);
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    if (targetMode === 'athletes' && selectedAthleteIds.length === 0) {
      showToast?.('請至少選取 1 位要通知的選手', 'error');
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
        if (res.targetCount > 0) parts.push(`已通知 ${res.targetCount} 位選手`);
        else parts.push('所選選手尚未開啟手機通知');
        if (res.coachCopyCount > 0) parts.push('已傳送副本到你的裝置');
        showToast?.(`${parts.join('，')}（共送達 ${res.sent} 台裝置）`);
        setBody('');
      } else {
        showToast?.(res.message || '範圍內目前尚無裝置開啟通知');
      }
    } catch (err) {
      showToast?.(err?.message || '發送通知失敗', 'error');
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="手機推播通知中心"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-3 sm:p-5"
      >
        <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xs border-2 border-ink bg-paper text-xs text-ink shadow-xl">
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 shrink-0 text-track" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-ink">手機推播通知中心</h2>
              <p className="text-[0.6875rem] text-muted">
                支援指定單一選手、分組或全隊推播，並可同步傳送副本到教練自己的手機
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
              <div className="font-extrabold text-ink">推播系統狀態</div>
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
                  <div className="text-[0.6875rem] text-muted">推播金鑰 (VAPID)</div>
                  <div className={`mt-0.5 flex items-center gap-1 font-extrabold ${summary.configured ? 'text-turf' : 'text-track'}`}>
                    {summary.configured ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                    {summary.configured ? '已設定就緒' : '尚未設定'}
                  </div>
                </div>
                <div className="rounded-xs border border-line bg-paper p-2.5">
                  <div className="text-[0.6875rem] text-muted">雲端訂閱表</div>
                  <div className={`mt-0.5 flex items-center gap-1 font-extrabold ${!summary.tableMissing ? 'text-turf' : 'text-track'}`}>
                    {!summary.tableMissing ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                    {!summary.tableMissing ? '已建立就緒' : '待執行 SQL'}
                  </div>
                </div>
                <div className="rounded-xs border border-line bg-paper p-2.5">
                  <div className="text-[0.6875rem] text-muted">已開啟通知選手</div>
                  <div className="mt-0.5 flex items-center gap-1 font-mono text-sm font-extrabold text-ink">
                    <Users className="h-3.5 w-3.5 text-track" />
                    {summary.subscribedCount} / {summary.totalAthletes} 人
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-muted">檢查推播狀態中...</div>
            )}

            {summary?.subscribedAthletes?.length > 0 && (
              <div className="text-[0.6875rem] text-muted">
                已開通選手：
                <span className="font-bold text-ink">
                  {summary.subscribedAthletes.map((a) => a.name).join('、')}
                </span>
              </div>
            )}
          </section>

          {/* 一鍵提醒未回報 */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-line bg-surface p-3.5">
            <div className="min-w-0 flex-1">
              <div className="font-extrabold text-ink">提醒今日尚未回報選手</div>
              <p className="mt-0.5 text-[0.6875rem] text-muted">
                自動跳過今天已填回報或已請假的選手，只傳給還沒填的人（每晚 20:00 也會自動提醒）。
              </p>
            </div>
            <button
              type="button"
              disabled={sendingRemind || !summary?.configured || summary?.tableMissing}
              onClick={handleRemindUnchecked}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xs bg-ink px-3.5 font-bold text-white hover:opacity-90 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5 text-split" />
              {sendingRemind ? '發送中...' : '立即提醒未回報'}
            </button>
          </section>

          {/* 發送通知（支援全隊／分組／單一或多位選手） */}
          <form onSubmit={handleBroadcast} className="space-y-3 rounded-xs border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold text-ink">
                <Megaphone className="h-4 w-4 text-track" />
                發送即時推播通知
              </div>
              <div className="inline-flex rounded-xs border border-line bg-paper p-0.5 font-bold">
                <button
                  type="button"
                  onClick={() => setTargetMode('group')}
                  className={`rounded-xs px-2.5 py-1 ${
                    targetMode === 'group' ? 'bg-ink text-white' : 'text-ink'
                  }`}
                >
                  全隊／分組
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode('athletes')}
                  className={`inline-flex items-center gap-1 rounded-xs px-2.5 py-1 ${
                    targetMode === 'athletes' ? 'bg-track text-white' : 'text-ink'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  指定個人 ({selectedAthleteIds.length})
                </button>
              </div>
            </div>

            {targetMode === 'group' ? (
              <label className="block font-bold text-muted">
                選擇通知組別
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xs border border-line bg-paper px-2.5 text-xs font-bold text-ink"
                >
                  <option value="all">全隊所有已開通選手</option>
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
                      placeholder="搜尋選手姓名..."
                      className="h-8 w-full rounded-xs border border-line bg-surface pl-8 pr-2 text-xs text-ink"
                    />
                  </div>
                  {selectedAthleteIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedAthleteIds([])}
                      className="h-8 rounded-xs border border-line bg-surface px-2 font-bold text-muted hover:text-ink"
                    >
                      清空已選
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
                          {hasPush ? '已開通知' : '未開'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="block font-bold text-muted">
              通知標題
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
              通知內容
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
              <span>同時傳送一份到我自己的手機／裝置（確認已送出）</span>
            </label>

            <button
              type="submit"
              disabled={sendingBroadcast || !body.trim() || !summary?.configured || summary?.tableMissing}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingBroadcast
                ? '推播發送中...'
                : targetMode === 'athletes'
                  ? `發送給已選 ${selectedAthleteIds.length} 位選手`
                  : '送出手機推播通知'}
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
