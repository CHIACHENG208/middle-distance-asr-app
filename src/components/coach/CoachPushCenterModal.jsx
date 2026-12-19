import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Megaphone, RefreshCw, Send, Users, X, AlertTriangle } from 'lucide-react';
import {
  coachBroadcastPush,
  coachFetchPushSummary,
  coachRemindUncheckedPush,
} from '../../services/pushNotificationService';
import PushNotificationCard from '../athlete/PushNotificationCard';

export default function CoachPushCenterModal({
  open,
  onClose,
  trainingGroups = [],
  defaultGroupId = 'all',
  showToast,
}) {
  const [groupId, setGroupId] = useState(defaultGroupId || 'all');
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
      const data = await coachFetchPushSummary({ groupId });
      setSummary(data);
    } catch (err) {
      setLoadError(err?.message || '無法連線推播服務');
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    if (open) loadSummary();
  }, [open, loadSummary]);

  if (!open) return null;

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
    setSendingBroadcast(true);
    try {
      const res = await coachBroadcastPush({
        groupId,
        title: title.trim(),
        body: body.trim(),
        url: '/athlete/today',
      });
      if (res.sent > 0) {
        showToast?.(`已發送公告給 ${res.sent} 台已訂閱裝置`);
        setBody('');
      } else {
        showToast?.(res.message || '範圍內目前尚無選手開啟通知');
      }
    } catch (err) {
      showToast?.(err?.message || '發送公告失敗', 'error');
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="手機推播通知中心"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-3 sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xs border-2 border-ink bg-paper text-xs text-ink shadow-xl">
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 shrink-0 text-track" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-ink">手機推播通知中心</h2>
              <p className="text-[0.6875rem] text-muted">
                檢查推播狀態、提醒未回報選手或即時發送團隊公告到選手手機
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
          {/* 系統健康診斷與對象篩選 */}
          <section className="space-y-2.5 rounded-xs border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-ink">
                <span>發送範圍：</span>
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="h-8 rounded-xs border border-line bg-paper px-2 text-xs font-bold text-ink"
                >
                  <option value="all">全隊</option>
                  {trainingGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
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
                已開通名單：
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
                自動跳過今天已填回報或已請假的選手，只傳給還沒填的人（系統每晚 20:00 也會自動提醒）。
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

          {/* 即時公告推播 */}
          <form onSubmit={handleBroadcast} className="space-y-2.5 rounded-xs border border-line bg-surface p-3.5">
            <div className="flex items-center gap-1.5 font-extrabold text-ink">
              <Megaphone className="h-4 w-4 text-track" />
              發送即時通知給所選範圍選手
            </div>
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
            <button
              type="submit"
              disabled={sendingBroadcast || !body.trim() || !summary?.configured || summary?.tableMissing}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingBroadcast ? '推播發送中...' : '送出手機推播通知'}
            </button>
          </form>

          {/* 教練自己的手機／電腦裝置測試 */}
          <PushNotificationCard showToast={showToast} />
        </div>
      </div>
    </div>
  );
}
