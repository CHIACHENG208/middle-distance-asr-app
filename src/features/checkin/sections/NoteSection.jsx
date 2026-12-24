import { useCopy } from '../../site-copy/useCopy';
import { NOTE_MAX } from '../../../services/checkinTrackService';

/** 選填：想跟教練說的。saved 是那天已經寫過的；沒動過就不送，不會洗掉原本的 */
export default function NoteSection({ value, saved = '', onChange }) {
  const t = useCopy();
  const text = value ?? saved;
  return (
    <label data-guide="note" className="block space-y-2">
      <span className="block text-base font-black text-ink">{t('athlete.checkin.noteTitle')}</span>
      <textarea value={text} onChange={(e) => onChange(e.target.value)} maxLength={NOTE_MAX} rows={3} className="block w-full rounded-xs border border-line bg-surface px-3 py-2.5 text-base text-ink" />
      <span className="flex justify-between gap-3 text-sm text-muted"><span>{t('athlete.checkin.noteHint')}</span>{text.length > NOTE_MAX - 50 && <span className="shrink-0 tabular-nums">{text.length}/{NOTE_MAX}</span>}</span>
    </label>
  );
}
