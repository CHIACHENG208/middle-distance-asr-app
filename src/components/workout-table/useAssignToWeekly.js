import { useState } from 'react';

/** 「指派至週課表」選了什麼、怎麼送出。星期、時段和類別會記住上次選的 */
export default function useAssignToWeekly({ sheets, athleteId, readiness, onAssignToWeekly }) {
  const [target, setTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [day, setDay] = useState('tue');
  const [period, setPeriod] = useState('下午');
  const [category, setCategory] = useState('main');
  const [note, setNote] = useState('');
  const [sheetId, setSheetId] = useState('');
  const [athleteIds, setAthleteIds] = useState([]);

  const open = (e, workout) => {
    e?.stopPropagation();
    setTarget(workout);
    setNote('');
    setSheetId(sheets[0]?.id || '');
    setAthleteIds(athleteId ? [athleteId] : []);
  };
  const close = () => setTarget(null);

  const confirm = async (e) => {
    e.preventDefault();
    if (!target || saving) return;
    setSaving(true);
    const ok = await onAssignToWeekly?.({
      dayKey: day,
      periodLabel: period,
      category,
      workoutId: target.id,
      readiness,
      note: note.trim(),
      targetSheetId: sheetId || null,
      targetAthleteIds: !sheetId ? athleteIds : [],
    });
    setSaving(false);
    if (ok !== false) setTarget(null); // 沒存到就留著，選好的不用重選
  };

  return { target, saving, day, setDay, period, setPeriod, category, setCategory, note, setNote, sheetId, setSheetId, athleteIds, setAthleteIds, open, close, confirm };
}
