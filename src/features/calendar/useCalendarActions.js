import { useState } from 'react';
import { cancelLeaveLog, createLeaveLog, updateLeaveStatus } from '../../services/leaveService';
import { isSupabaseConfigured } from '../../services/supabaseClient';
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
      if ((await updateAppConfig({ exam_weeks: nextExams })) === false) return; // 沒存到：填的留在表單裡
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
      if ((await updateAppConfig({ team_calendar_events: nextEvents })) === false) return;
      showToast?.(
        form.evCategory === 'stop_practice'
          ? `已加入停練「${title}」（${scopeText}），排課會避開`
          : `已加入「${title}」（${scopeText}）`
      );
    }
    set({ evTitle: '', evNote: '' });
  };

  const deleteEvent = async (eventId) => {
    const saved = await updateAppConfig({
      team_calendar_events: teamEvents.filter((ev) => ev.id !== eventId),
    });
    if (saved !== false) showToast?.('已刪除');
  };

  const deleteExam = async (startIso, label) => {
    const saved = await updateAppConfig({
      exam_weeks: examWeeks.filter((ex) => !(ex.start === startIso && ex.label === label)),
    });
    if (saved !== false) showToast?.('已刪除');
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
    if ((await updateAppConfig({ competitions: nextComps })) === false) return;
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
    if ((await updateAppConfig({ competitions: nextComps })) === false) return;
    showToast?.(`改成給 ${scopeText}`);
  };

  const deleteMeet = async (meetId) => {
    const saved = await updateAppConfig({
      competitions: competitions.filter((c) => c.id !== meetId),
    });
    if (saved !== false) showToast?.('已刪除');
  };

  const createLeave = async (e) => {
    e.preventDefault();
    const targetIds = selectedAthleteIds.length > 0 ? selectedAthleteIds : [form.leaveAthleteId].filter(Boolean);
    if (targetIds.length === 0) {
      showToast?.('先選是誰請假', 'error');
      return;
    }

    let waiting = 0; // 還沒上傳的人數
    for (const aid of targetIds) {
      const saved = await createLeaveLog({
        athleteId: aid,
        leaveType: form.leaveType,
        startDate: selectedDate,
        endDate: form.leaveEndDate >= selectedDate ? form.leaveEndDate : selectedDate,
        reason: form.leaveReason.trim(),
        createdBy: 'coach',
        status: 'approved',
      }).catch(() => null); // 下面算進還沒上傳的人數一起說
      if (!saved?.synced) waiting += 1;
    }
    await reloadLeaves();
    set({ leaveReason: '', leaveAthleteId: '' });
    const who = targetIds.length > 1 ? `${targetIds.length} 人` : athleteMap.get(String(targetIds[0]))?.name || '選手';
    if (waiting && isSupabaseConfigured) showToast?.(`${who}的請假還沒上傳。先存在這台，連上網路會自動傳`, 'error');
    else showToast?.(`已登記 ${who} 請假`);
  };

  const approveLeave = async (leaveId) => {
    const saved = await updateLeaveStatus(leaveId, 'approved').catch(() => false);
    await reloadLeaves();
    showToast?.(saved ? '已同意請假' : '還沒上傳，連上網路再按一次', saved ? undefined : 'error');
  };

  const cancelLeave = async (leaveId) => {
    const saved = await cancelLeaveLog(leaveId).catch(() => false);
    await reloadLeaves();
    showToast?.(saved ? '已取消請假' : '還沒上傳，連上網路再按一次', saved ? undefined : 'error');
  };

  return { form, set, actions: { addEvent, deleteEvent, deleteExam, addMeet, assignMeet, deleteMeet, createLeave, approveLeave, cancelLeave } };
}
