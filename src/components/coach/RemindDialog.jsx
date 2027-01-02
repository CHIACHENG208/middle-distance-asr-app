import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import ModalPortal from '../common/ModalPortal';
import { coachBroadcastPush } from '../../services/pushNotificationService';

/**
 * 提醒還沒回報的人：先看名單，按了才送。
 * 只送給名單上這幾位（不是「全隊沒回報的」），畫面寫誰就是誰。
 */
export default function RemindDialog({ people, groupNameOf, onCopy, onClose, showToast }) {
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const groups = new Map();
  for (const a of people) groups.set(groupNameOf(a), [...(groups.get(groupNameOf(a)) || []), a.name]);

  const send = async () => {
    if (!people.length) return; // 名單空的時候送出去，伺服器會當成全隊
    setSending(true);
    try {
      const res = await coachBroadcastPush({ athleteIds: people.map((a) => a.id), includeSelf: false, title: '今天還沒回報', body: '點開就能填，大約 20 秒。', url: '/athlete/checkin' });
      showToast?.(res.sent > 0 ? `通知了 ${res.targetCount} 人，另外 ${people.length - res.targetCount} 人沒開通知` : '這些人都還沒開通知，請複製名單貼到 LINE');
      if (res.sent > 0) onClose();
    } catch (err) {
      showToast?.(err?.message || '沒有送出去', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalPortal>
      <div role="dialog" aria-modal="true" aria-label="提醒還沒回報的人" className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/60 sm:items-center sm:p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="sheet-rise flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-lg bg-surface text-sm text-ink shadow-2xl sm:rounded-lg">
          <div className="flex items-center justify-between gap-2 py-2 pl-5 pr-2">
            <h2 className="text-lg font-black">提醒這 {people.length} 人</h2>
            <button type="button" onClick={onClose} aria-label="關閉" className="icon-btn flex h-11 w-11 items-center justify-center text-muted"><X className="h-5 w-5" /></button>
          </div>
          <dl className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-2">
            {[...groups].map(([name, list]) => (
              <div key={name}><dt className="text-xs text-muted">{name}</dt><dd className="text-base font-bold leading-relaxed">{list.join('、')}</dd></div>
            ))}
          </dl>
          <div className="safe-bottom space-y-2 px-5 pt-3">
            <p className="text-muted">有開通知的人手機會響。沒開的人，複製名單貼到 LINE。</p>
            <div className="flex gap-2">
              <button type="button" disabled={sending || !people.length} onClick={send} className="h-12 flex-1 rounded-xs bg-track text-base font-bold text-white hover:bg-track-dark disabled:opacity-50">{sending ? '傳送中…' : '送出通知'}</button>
              <button type="button" onClick={onCopy} className="tint-btn h-12 flex-1 rounded-xs text-base font-bold text-ink">複製名單</button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
