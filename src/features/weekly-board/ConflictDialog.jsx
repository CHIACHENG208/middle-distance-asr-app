import { AlertTriangle, X } from 'lucide-react';
import ModalPortal from '../../components/common/ModalPortal';

/** 發布前提醒：這些人這週已經有別份課表，要移過來還是不動 */
export default function ConflictDialog({ people, sheetTitles, onClose, onSkip, onMove }) {
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/65 p-4" role="dialog" aria-modal="true" aria-label="選手已有其他課表">
        <div className="field-sheet flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-surface pl-4 pr-1 text-sm font-bold text-ink">
            <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-track" />{people.length} 人這週已經有課表</span>
            <button type="button" aria-label="關閉" onClick={onClose} className="flex h-12 w-12 items-center justify-center"><X className="h-4 w-4" /></button>
          </div>
          <div className="space-y-3 overflow-y-auto p-4 leading-relaxed text-ink">
            <p>一個人一週只會用一份。發布後，下面的人會從原本的課表移到這份：</p>
            <ul className="space-y-1 rounded-xs border border-sand/40 bg-sand-tint p-3 font-bold text-sand">{people.map((c) => <li key={c.athleteId}>{c.name}（{sheetTitles.get(c.currentSheetId) || c.currentSheetTitle}）</li>)}</ul>
          </div>
          <div className="flex gap-2 border-t border-line bg-paper p-3">
            <button type="button" onClick={onSkip} className="min-h-11 flex-1 rounded-xs border border-line bg-surface px-2 font-bold text-ink">不動他們，取消勾選</button>
            <button type="button" onClick={onMove} className="min-h-11 flex-1 rounded-xs bg-track px-2 font-bold text-white">移過來並發布</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
