import { useEffect } from 'react';
import { X } from 'lucide-react';
import ModalPortal from '../../components/common/ModalPortal';

/** 手機從底部拉起的面板 */
export default function BottomSheet({ title, onClose, footer = null, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <ModalPortal>
      <div className="sheet-dim no-print fixed inset-0 z-[60] flex items-end bg-ink/60 lg:hidden" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="sheet-rise glass-panel flex max-h-[88dvh] w-full flex-col text-xs">
          <div className="flex shrink-0 items-center justify-between border-b border-line pl-4 pr-1">
            <h2 className="text-base font-bold text-ink">{title}</h2>
            <button type="button" aria-label="關閉" onClick={onClose} className="flex h-12 w-12 items-center justify-center text-muted"><X className="h-5 w-5" /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
          {footer && <div className="shrink-0 border-t border-line p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">{footer}</div>}
        </div>
      </div>
    </ModalPortal>
  );
}
