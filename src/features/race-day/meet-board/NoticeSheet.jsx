import { useState } from 'react';
import { leaveText, schoolNotice, tripNotice, wholeNotice } from '../meetNotices';
import BoardDialog from './BoardDialog';

/** 先看內容再複製。公假可以選一天或整場 */
export default function NoticeSheet({ meet, board, boards, workoutName, onCopy, onClose }) {
  const options = [
    { id: 'all', label: '全部', text: () => wholeNotice(meet, board, workoutName) },
    ...board.trips.map((t) => ({ id: t.key, label: t.label, text: () => tripNotice(meet, board, t) })),
    ...(board.stay.length ? [{ id: 'school', label: '在校', text: () => schoolNotice(meet, board, workoutName) }] : []),
    { id: 'leave', label: '公假（這天）', text: () => leaveText(meet, [board]) },
    { id: 'leaves', label: '公假（整場）', text: () => leaveText(meet, boards) },
  ];
  const [id, setId] = useState('all');
  const text = (options.find((o) => o.id === id) || options[0]).text();
  return (
    <BoardDialog wide title="通知和公假" onClose={onClose}>
      <div className="wk-seg flex flex-wrap rounded-lg p-1">
        {options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === id} onClick={() => setId(o.id)} className={`h-11 rounded-full px-4 font-bold ${o.id === id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{o.label}</button>)}
      </div>
      <pre className="max-h-[45dvh] overflow-y-auto whitespace-pre-wrap rounded-xs border border-line bg-paper p-3 font-sans text-sm leading-relaxed">{text}</pre>
      <button type="button" onClick={() => onCopy(text, '已複製')} className="flex h-12 w-full items-center justify-center gap-2 rounded-xs bg-track font-bold text-white">複製</button>
    </BoardDialog>
  );
}
