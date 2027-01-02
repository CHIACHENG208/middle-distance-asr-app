import { isRelayEvent } from '../../results/relayUtils';

/** 這一場誰比：照組別排，點名字加入或拿掉。決賽可以把預賽的人一次帶進來 */
export default function EntryPicker({ entry, athletes, groups, prelimIds, onToggle, onTakePrelims }) {
  const picked = new Set(entry.athleteIds || []);
  const prelim = new Set(prelimIds);
  const known = new Set(groups.map((g) => g.id));
  const rows = [
    ...groups.map((g) => ({ id: g.id, name: g.short_name || g.name, list: athletes.filter((a) => (a.groupId || 'distance') === g.id) })),
    { id: 'other', name: '其他', list: athletes.filter((a) => !known.has(a.groupId || 'distance')) },
  ].filter((g) => g.list.length);
  return (
    <div className="space-y-3 rounded-xs bg-paper p-3">
      {prelimIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink">
          <span>預賽有 {prelimIds.length} 人，名字後面有寫「預賽」。</span>
          <button type="button" onClick={onTakePrelims} className="h-11 rounded-xs bg-track px-4 font-bold text-white">全部帶入決賽</button>
        </div>
      )}
      {rows.map((g) => (
        <div key={g.id} role="group" aria-label={g.name} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-2">
          <span className="pt-2.5 text-sm font-bold text-muted">{g.name}</span>
          <div className="pick-bar flex flex-wrap gap-1.5">
            {g.list.map((a) => (
              <button key={a.id} type="button" aria-pressed={picked.has(a.id)} onClick={() => onToggle(a.id)} className={`h-11 rounded-xs px-3 text-base ${picked.has(a.id) ? 'bg-ink font-bold text-white' : 'tint-btn text-ink'}`}>
                {a.name}{prelim.has(a.id) && <span className="ml-1.5 text-sm font-normal opacity-80">預賽</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
      {isRelayEvent(entry.eventName) && picked.size > 0 && picked.size < 4 && <p className="text-sm text-ink">接力現在有 {picked.size} 人，要 4 個人才夠一隊。</p>}
    </div>
  );
}
