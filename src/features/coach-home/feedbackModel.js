// 選手回饋（純函式）：選手寫給教練的話，沒看的排前面；都看過了就列最近幾則和教練回了什麼
import { boneCheckEntries, coachAttentionReasons } from '../pain/painModel';

export function buildFeedback(trackingRows = []) {
  const notes = trackingRows.flatMap((r) => r.days.filter((d) => d.checkin?.note).map((d) => ({
    id: `${r.athlete.id}|${d.date}`, athlete: r.athlete, date: d.date, note: d.checkin.note, at: d.checkin.noteAt, waiting: d.waiting,
    answer: [...d.replies].reverse().find((x) => x.body) || d.replies[d.replies.length - 1] || null,
  })));
  const newest = (a, b) => b.date.localeCompare(a.date) || String(b.at || '').localeCompare(String(a.at || ''));
  return { waiting: notes.filter((n) => n.waiting).sort(newest), seen: notes.filter((n) => !n.waiting).sort(newest) };
}

/** 今天還沒有人回報時，先列昨天有痛、今天要問一下的人。條件和「需要留意」一樣：4 分以上、骨骼部位、或刺痛夜痛 */
export function painFollowUps(athletes = [], byAthlete = new Map()) {
  return athletes.map((athlete) => {
    const entries = (byAthlete.get(athlete.id) || []).filter((e) => e.nrs >= 1);
    const worst = [...entries].sort((a, b) => b.nrs - a.nrs)[0];
    if (!worst || !(worst.nrs >= 4 || boneCheckEntries(entries).length || coachAttentionReasons(entries).length)) return null;
    return { athlete, worst };
  }).filter(Boolean).sort((a, b) => b.worst.nrs - a.worst.nrs);
}
