import { Trash2 } from 'lucide-react';
import BoardDialog from '../meet-board/BoardDialog';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track';
const Label = ({ text, children, className = '' }) => <label className={`block space-y-1 ${className}`}><span className="block text-sm font-bold text-muted">{text}</span>{children}</label>;

/** 名稱、日期、誰看得到、給全隊的提醒。改了就存 */
export default function MeetInfoDialog({ meet, onUpdate, onRemove, onClose }) {
  return (
    <BoardDialog wide title="比賽資料" sub="改了就會存" onClose={onClose}>
      <Label text="名稱"><input value={meet.name} onChange={(e) => onUpdate({ ...meet, name: e.target.value })} className={`${field} font-bold`} /></Label>
      <div className="grid grid-cols-2 gap-3">
        <Label text="第一天"><input type="date" value={meet.start_date || ''} onChange={(e) => e.target.value && onUpdate({ ...meet, start_date: e.target.value, end_date: (meet.end_date || '') < e.target.value ? e.target.value : meet.end_date })} className={field} /></Label>
        <Label text="最後一天"><input type="date" min={meet.start_date || undefined} value={meet.end_date || meet.start_date || ''} onChange={(e) => e.target.value && onUpdate({ ...meet, end_date: e.target.value })} className={field} /></Label>
      </div>
      <Label text="誰看得到">
        <select value={meet.status || 'published'} onChange={(e) => onUpdate({ ...meet, status: e.target.value }, { now: true })} className={field}><option value="published">選手看得到</option><option value="draft">草稿</option><option value="archived">已結束，收起來</option></select>
      </Label>
      <Label text="給全隊的提醒，一行一則">
        <textarea key={meet.id} rows={4} defaultValue={(meet.notices || []).join('\n')} onChange={(e) => onUpdate({ ...meet, notices: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} placeholder="例：帶比賽服、號碼布、別針、學生證、釘鞋" className="w-full rounded-xs border border-line bg-surface p-3 text-base text-ink outline-none focus:border-track" />
      </Label>
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onClose} className="h-12 flex-1 rounded-xs bg-track text-base font-bold text-white">好了</button>
        <button type="button" onClick={onRemove} className="btn-risk tint-btn flex h-12 items-center gap-1.5 rounded-xs px-4 text-sm font-bold text-alert"><Trash2 className="h-4 w-4" />刪除這場比賽</button>
      </div>
    </BoardDialog>
  );
}
