import { useState } from 'react';
import { confirmAction } from '../../components/common/ConfirmDialog';
import { createWeeklySheet, detectAssignmentConflicts } from '../../utils/weeklySheetsEngine';

/**
 * 週課表的發布、單獨排和刪除。真正寫入在 useWeeklySheets，存成功才會更新這裡的草稿。
 * soloIds：正在只改這幾個人，發布時不用再問要不要移過來。
 */
export default function usePlanActions({ draft, picked, athletes, assignments, weekStart, soloIds, defaultTitle, onSave, onSplit, onDelete, onStart, onNeedAthletes, showToast }) {
  const { plan, sheetId, weekSheets, dirty, athleteIds } = draft;
  const [conflictNames, setConflictNames] = useState(null);
  const [saving, setSaving] = useState(''); // 正在存什麼；存的時候整頁先鎖住，免得換到別週或改到一半被蓋掉

  const publish = async () => {
    setConflictNames(null);
    onStart();
    setSaving('publish');
    const groupIds = [...new Set(picked.map((a) => a.groupId || 'distance'))];
    const title = plan.title?.trim() || defaultTitle;
    try {
      const saved = await onSave?.({
        sheet: createWeeklySheet({ id: sheetId || draft.newId, weekStart: draft.weekStart, title, groupId: groupIds.length === 1 ? groupIds[0] : null, targetPhase: plan.targetPhase || 'SPP', phaseNote: plan.phaseNote || '', payload: { ...plan, title } }),
        athleteIds,
      });
      if (saved) draft.markSaved(saved, athleteIds);
    } finally {
      setSaving('');
    }
  };
  const tryPublish = () => {
    if (!picked.length) {
      onNeedAthletes();
      showToast?.('請至少勾 1 位選手', 'error');
      return;
    }
    const moved = detectAssignmentConflicts(assignments, weekSheets, weekStart, sheetId, athleteIds);
    const solo = picked.every((a) => soloIds.includes(a.id));
    if (moved.length && !solo) setConflictNames(moved.map((c) => ({ ...c, name: athletes.find((a) => a.id === c.athleteId)?.name || '選手' })));
    else publish();
  };
  const splitAthlete = async (athleteId) => {
    if (dirty) {
      const ok = await confirmAction({
        title: '這份還有沒發布的修改，要先用已發布版本拆出單獨排嗎？',
        detail: '單獨排會複製目前已發布的課表內容給這位選手。',
        confirmLabel: '繼續單獨排',
        danger: false,
      });
      if (!ok) return;
    }
    onStart();
    setSaving('split');
    try {
      const created = await onSplit?.(sheetId, athleteId);
      if (created) draft.markSaved(created, [athleteId]);
    } finally {
      setSaving('');
    }
  };
  const deleteSheet = async () => {
    const current = weekSheets.find((s) => s.id === sheetId);
    if (!current) return;
    // 刪除週課表會進垃圾桶並顯示底部復原列（連同選手指派一併還原），不跳確認窗
    setSaving('delete');
    const removed = await Promise.resolve(onDelete?.(sheetId)).finally(() => setSaving(''));
    if (removed === false) return; // 沒刪成功，留在這一份
    const next = weekSheets.find((s) => s.id !== sheetId);
    if (next) draft.openSheet(next);
    else draft.resetNew();
  };

  return { saving, conflictNames, setConflictNames, publish, tryPublish, splitAthlete, deleteSheet };
}
