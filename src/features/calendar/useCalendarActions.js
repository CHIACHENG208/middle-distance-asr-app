import { useState } from 'react';
import { cancelLeaveLog, createLeaveLog, updateLeaveStatus } from '../../services/leaveService';
import { TEAM_EVENT_TYPE_MAP } from './calendarModel';

/** 行事曆的新增、刪除和請假審核，以及三張表單填了什麼。換到整季畫面再回來，填到一半的還在 */
export default function useCalendarActions({
  startIso, selectedDate, groupId, selectedAthleteIds, scopeText, athletes, athleteMap,
  competitions, examWeeks, teamEvents, updateAppConfig, reloadLeaves, showToast,
}) {
  const [form, setForm] = useState(() => ({
    evCategory: 'stop_practice', evTitle: '', evEndDate: startIso, evNote: '',
    meetName: '', meetPriority: 'A', meetLocation: '',
    leaveAthleteId: '', leaveType: 'official', leaveEndDate: startIso, leaveReason: '',
  }));
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const addEvent = async (e) => {
    e.preventDefault();
    const start = selectedDate;
    const end = form.evEndDate >= start ? form.evEndDate : start;
    if (form.evCategory === 'exam_week') {
      const label = form.evTitle.trim() || '段考週';
      const nextExams = [...examWeeks, { start, end, label }];
      await updateAppConfig({ exam_weeks: nextExams });
      showToast?.(`已新增「${label}」，那週的量會自動減三成`);
    } else {
      const meta = TEAM_EVENT_TYPE_MAP[form.evCategory] || TEAM_EVENT_TYPE_MAP.note;
      const title = form.evTitle.trim() || meta.label;
      const nextEvents = [
        ...teamEvents,
        {
          id: `cev-${Date.now().toString(36)}`,
          type: form.evCategory,
          title,
          startDate: start,
          endDate: end,
          groupId: selectedAthleteIds.length > 0 ? 'all' : groupId,
          athleteIds: selectedAthleteIds,
          note: form.evNote.trim(),
        },
      ];
      await updateAppConfig({ team_calendar_events: nextEvents });
      showToast?.(
        form.evCategory === 'stop_practice'
          ? `已加入停練「${title}」（${scopeText}），排課會避開`
          : `已加入「${title}」（${scopeText}）`
      );
    }
    set({ evTitle: '', evNote: '' });
  };

  const deleteEvent = async (eventId) => {
    await updateAppConfig({
      team_calendar_events: teamEvents.filter((ev) => ev.id !== eventId),
    });
    showToast?.('已刪除');
  };

  const deleteExam = async (startIso, label) => {
    await updateAppConfig({
      exam_weeks: examWeeks.filter((ex) => !(ex.start === startIso && ex.label === label)),
    });
    showToast?.('已刪除');
  };

  const addMeet = async (e) => {
    e.preventDefault();
    if (!form.meetName.trim()) return;
    const nextComps = [
      ...competitions,
      {
        id: `meet-${Date.now().toString(36)}`,
        name: form.meetName.trim(),
        date: selectedDate,
        priority: form.meetPriority,
        location: form.meetLocation.trim(),
        groupId: selectedAthleteIds.length > 0 ? 'all' : groupId,
        athleteIds: selectedAthleteIds,
      },
    ];
    await updateAppConfig({ competitions: nextComps });
    set({ meetName: '', meetLocation: '' });
    showToast?.(`已加入比賽（${scopeText}），週期和倒數會跟著改`);
  };

  const assignMeet = async (meetId) => {
    const nextComps = competitions.map((c) =>
      c.id === meetId
        ? {
            ...c,
            groupId: selectedAthleteIds.length > 0 ? 'all' : groupId,
            athleteIds: selectedAthleteIds,
          }
        : c
    );
    await updateAppConfig({ competitions: nextComps });
    showToast?.(`改成給 ${scopeText}`);
  };

  const deleteMeet = async (meetId) => {
    await updateAppConfig({
      competitions: competitions.filter((c) => c.id !== meetId),
    });
    showToast?.('已刪除');
  };

  const createLeave = async (e) => {
    e.preventDefault();
    const targetIds =
      selectedAthleteIds.length > 0
        ? selectedAthleteIds
        : [form.leaveAthleteId || athletes?.[0]?.id].filter(Boolean);
    if (targetIds.length === 0) return;

    for (const aid of targetIds) {
      await createLeaveLog({
        athleteId: aid,
        leaveType: form.leaveType,
        startDate: selectedDate,
        endDate: form.leaveEndDate >= selectedDate ? form.leaveEndDate : selectedDate,
        reason: form.leaveReason.trim(),
        createdBy: 'coach',
        status: 'approved',
      });
    }
    await reloadLeaves();
    set({ leaveReason: '' });
    showToast?.(
      targetIds.length > 1
        ? `已登記 ${targetIds.length} 人請假`
        : `已登記 ${athleteMap.get(String(targetIds[0]))?.name || '選手'} 請假`
    );
  };

  const approveLeave = async (leaveId) => {
    const saved = await updateLeaveStatus(leaveId, 'approved').catch(() => false);
    await reloadLeaves();
    showToast?.(saved ? '已同意請假' : '沒有存到，連上網路再按一次', saved ? undefined : 'error');
  };

  const cancelLeave = async (leaveId) => {
    const saved = await cancelLeaveLog(leaveId).catch(() => false);
    await reloadLeaves();
    showToast?.(saved ? '已取消請假' : '沒有存到，連上網路再按一次', saved ? undefined : 'error');
  };

  return { form, set, actions: { addEvent, deleteEvent, deleteExam, addMeet, assignMeet, deleteMeet, createLeave, approveLeave, cancelLeave } };
}
