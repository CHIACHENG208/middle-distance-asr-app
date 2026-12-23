import { useEffect } from 'react';
import { X } from 'lucide-react';
import ModalPortal from '../../../components/common/ModalPortal';

/** 電腦在中間、手機從底部拉起。Esc 或點外面關閉 */
export default function BoardDialog({ title, sub = '', onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <ModalPortal>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}
        className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4">
        <div className={`flex max-h-[88dvh] w-full flex-col rounded-t-md border border-line bg-surface text-sm text-ink sm:rounded-md ${wide ? 'sm:max-w-xl' : 'sm:max-w-md'}`}>
          <div className="flex shrink-0 items-center gap-2 border-b border-line pl-4 pr-1">
            <h2 className="min-w-0 flex-1 truncate py-2 text-base font-bold">{title}{sub && <span className="ml-2 text-xs font-medium text-muted">{sub}</span>}</h2>
            <button type="button" aria-label="關閉" onClick={onClose} className="flex h-12 w-12 shrink-0 items-center justify-center text-muted hover:text-ink"><X className="h-5 w-5" /></button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
        </div>
      </div>
    </ModalPortal>
  );
}
