import { AlertTriangle, Check, CloudUpload } from 'lucide-react';

/** 畫面下方的短訊息。type：error 紅色；waiting 先存在這台、還沒上傳，不打勾 */
export default function AppToast({ toast }) {
  if (!toast) return null;
  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`no-print fixed w-max ${/^\/(coach|athlete)/.test(window.location.pathname) ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))]' : 'bottom-8'} max-w-[calc(100vw-2rem)] lg:bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full shadow-lg text-sm font-bold flex items-center gap-2 ${
        toast.type === 'error'
          ? 'bg-track text-white'
          : 'bg-ink text-white'
      }`}
    >
      {toast.type === 'error' ? <AlertTriangle className="h-4 w-4 shrink-0" /> : toast.type === 'waiting' ? <CloudUpload className="h-4 w-4 shrink-0 text-split" /> : <Check className="h-4 w-4 shrink-0 text-split" />}
      <span>{toast.msg}</span>
    </div>
  );
}
