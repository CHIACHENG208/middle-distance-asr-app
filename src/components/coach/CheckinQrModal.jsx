import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, X } from 'lucide-react';

// G1：收操集合時，教練拿出這個 QR，選手掃了直接進入回報頁（20 秒完成）。
// 把回報綁在固定時刻，而不是靠選手自己記得。
export function checkinUrl(origin = typeof window !== 'undefined' ? window.location.origin : '') {
  return `${origin}/athlete/checkin`;
}

export default function CheckinQrModal({ open, onClose }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!open) return;
    let alive = true;
    QRCode.toDataURL(checkinUrl(), { width: 480, margin: 1 })
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc('')); // 產生失敗時下方仍顯示網址，可手動輸入
    return () => {
      alive = false;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" role="dialog" aria-modal="true" aria-label="收操回報 QR code">
      <div className="w-full max-w-sm space-y-3 rounded-xs bg-surface p-5 text-center">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <QrCode className="h-4 w-4 text-track" />
            收操回報
          </span>
          <button type="button" onClick={onClose} aria-label="關閉" className="h-8 w-8 rounded-xs hover:bg-subtle">
            <X className="mx-auto h-4 w-4" />
          </button>
        </div>
        {src ? <img src={src} alt="回報頁 QR code" className="mx-auto w-full max-w-[18rem]" /> : <div className="py-16 text-xs text-muted">產生中…</div>}
        <div className="text-sm font-bold text-ink">掃描後直接填今天的回報，約 20 秒</div>
        <div className="break-all font-mono text-[0.6875rem] text-muted">{checkinUrl()}</div>
      </div>
    </div>
  );
}
