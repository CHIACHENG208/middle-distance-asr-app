import { seasonSchedule } from '../race-day/raceCountdown';
import { dayOf, rangeText, weekdayText } from './dateText';

/** 所有還沒比完的比賽，由近到遠 */
export function upcomingRaces(competitions = [], today, groups = []) {
  const nameOf = new Map(groups.map((g) => [g.id, g.short_name || g.name]));
  return seasonSchedule(competitions, today).filter((c) => c.daysLeft >= 0).map((c) => {
    const people = (c.athleteIds || []).filter(Boolean).length;
    return {
      id: c.id || `${c.name}-${c.dateIso}`, name: c.name || '比賽', daysLeft: c.daysLeft, during: c.daysLeft === 0 && c.dateIso < today,
      date: `${rangeText(c.dateIso, dayOf(c.endDate), today)}（${weekdayText(c.dateIso)}）`, place: c.location || '',
      scope: people ? `${people} 人` : c.groupId && c.groupId !== 'all' ? nameOf.get(c.groupId) || '' : '',
    };
  });
}
