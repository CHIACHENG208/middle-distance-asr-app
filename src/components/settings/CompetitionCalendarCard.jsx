import React, { useState } from 'react';
import { Calendar, Flag, Plus, Trash2 } from 'lucide-react';
import { getNextCompetition } from '../common/CompetitionCountdownBanner';

/**
 * 賽季行事曆與大賽倒數管理卡（網站設定頁內嵌，同步驅動週課表 16 週大週期甘特圖）
 */
export default function CompetitionCalendarCard({ competitions = [], onSaveCompetitions }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState('A');

  const nextMeet = getNextCompetition(competitions);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!name.trim() || !date) return;
    const next = [
      ...competitions,
      {
        id: `meet-${Date.now()}`,
        name: name.trim(),
        date,
        location: location.trim(),
        priority,
      },
    ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    onSaveCompetitions(next);
    setName('');
    setDate('');
    setLocation('');
  };

  const handleRemove = (id) => {
    onSaveCompetitions(competitions.filter((c) => c.id !== id));
  };

  return (
    <section className="field-sheet p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <Flag className="w-5 h-5 text-track" />
          <div>
            <h2 className="font-editorial-title text-sm font-bold text-ink">
              賽季目標行事曆與大週期倒數基準
            </h2>
            <p className="text-xs text-muted">
              設定全中運、市中運、青年盃等關鍵賽事；系統將自動展開週課表 16 週大週期甘特圖與賽前 2 週減量導引
            </p>
          </div>
        </div>
        {nextMeet && (
          <span className="px-2.5 py-1 rounded-xs bg-ink text-split font-mono text-xs font-bold num-precision">
            下一戰：{nextMeet.name}（D-{nextMeet.daysLeft}）
          </span>
        )}
      </div>

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="賽事名稱（如 115年全中運）"
          className="sm:col-span-4 h-9 px-3 rounded-xs border border-line bg-paper text-xs text-ink outline-none focus:border-track focus:bg-surface"
          required
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="sm:col-span-3 h-9 px-3 rounded-xs border border-line bg-paper font-mono text-xs text-ink outline-none focus:border-track focus:bg-surface"
          required
        />
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="地點（如 臺北田徑場）"
          className="sm:col-span-2 h-9 px-2.5 rounded-xs border border-line bg-paper text-xs text-ink outline-none focus:border-track focus:bg-surface"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="sm:col-span-1 h-9 px-1.5 rounded-xs border border-line bg-surface text-xs font-bold text-ink"
          title="賽事等級（A級主賽優先作為大週期減量錨點）"
        >
          <option value="A">A主賽</option>
          <option value="B">B調整</option>
        </select>
        <button
          type="submit"
          className="sm:col-span-2 h-9 px-3 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          新增賽事
        </button>
      </form>

      {competitions.length === 0 ? (
        <div className="p-4 rounded-xs bg-paper border border-dashed border-line text-center text-xs text-muted">
          尚未登錄本賽季目標賽事。
        </div>
      ) : (
        <div className="divide-y divide-line border border-line rounded-xs overflow-hidden">
          {competitions.map((meet) => (
            <div
              key={meet.id}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 spec-table-row text-xs"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <Calendar className="w-3.5 h-3.5 text-track shrink-0" />
                <span
                  className={`px-1.5 py-0.5 rounded-xs font-mono text-[0.625rem] font-bold border ${
                    (meet.priority || 'A') === 'A'
                      ? 'bg-track-tint text-track border-track/40'
                      : 'bg-paper text-muted border-line'
                  }`}
                >
                  {meet.priority || 'A'}級
                </span>
                <span className="font-bold text-ink">{meet.name}</span>
                <span className="font-mono font-bold text-track num-precision">{meet.date}</span>
                {meet.location && <span className="text-muted">{meet.location}</span>}
              </div>
              <button
                type="button"
                onClick={() => handleRemove(meet.id)}
                className="p-1.5 rounded-xs text-muted hover:text-track hover:bg-track-tint"
                title="移除賽事"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
