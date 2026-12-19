/**
 * v6.0 賽季行事曆 RFC 5545 (.ics) 匯出工具（支援 iPhone / Google Calendar / Outlook 匯入）
 */
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { TEAM_EVENT_TYPE_MAP } from './calendarModel';

function escapeIcsText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsDate(iso) {
  return String(iso || '').slice(0, 10).replace(/-/g, '');
}

export function buildSeasonIcs({
  calendarName = '明德田徑賽季行事曆',
  competitions = [],
  examWeeks = [],
  teamEvents = [],
  stampIso = '2026-12-19',
} = {}) {
  const dtStamp = `${toIcsDate(stampIso)}T000000Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MDJH Track & Field OS v6.0//TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Taipei',
  ];

  const pushAllDayEvent = ({ uid, startIso, endInclusiveIso, summary, description = '', location = '' }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return;
    const exclusiveEnd = addDaysToDateKey(endInclusiveIso || startIso, 1);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}@mdjh-track-os`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${toIcsDate(startIso)}`);
    lines.push(`DTEND;VALUE=DATE:${toIcsDate(exclusiveEnd)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (description) lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    if (location) lines.push(`LOCATION:${escapeIcsText(location)}`);
    lines.push('END:VEVENT');
  };

  for (const c of Array.isArray(competitions) ? competitions : []) {
    const d = String(c?.date || '').slice(0, 10);
    if (!d || !c?.name) continue;
    const prio = c.priority ? `[${c.priority}級賽] ` : '[賽事] ';
    pushAllDayEvent({
      uid: `meet-${c.id || d}`,
      startIso: d,
      endInclusiveIso: String(c.endDate || d).slice(0, 10),
      summary: `${prio}${c.name}`,
      location: c.location || '',
      description: `賽事等級：${c.priority || 'A'}`,
    });
  }

  (Array.isArray(examWeeks) ? examWeeks : []).forEach((ex, idx) => {
    if (!ex?.start) return;
    pushAllDayEvent({
      uid: `exam-${ex.start}-${idx}`,
      startIso: ex.start,
      endInclusiveIso: ex.end || ex.start,
      summary: `[學業] ${ex.label || '考試週'}`,
      description: '考試週課表總量自動調降為 70%',
    });
  });

  for (const ev of Array.isArray(teamEvents) ? teamEvents : []) {
    if (!ev?.startDate) continue;
    const meta = TEAM_EVENT_TYPE_MAP[ev.type] || TEAM_EVENT_TYPE_MAP.note;
    pushAllDayEvent({
      uid: `teamev-${ev.id || ev.startDate}`,
      startIso: ev.startDate,
      endInclusiveIso: ev.endDate || ev.startDate,
      summary: `[${meta.short}] ${ev.title}`,
      description: ev.note || meta.hint || '',
    });
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadIcsFile(icsContent, filename = 'mdjh-track-calendar.ics') {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
