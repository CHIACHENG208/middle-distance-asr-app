import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { GROUP_BADGE_LIGHT, GROUP_COLOR_OPTIONS } from '../../../data/defaultGroups';
import { useApp } from '../../../contexts/AppContext';
import { TRACK_LENGTHS, normalizeTrackLength } from '../../../engine/core/trackLaps';
import ExamWeeksCard from './ExamWeeksCard';
import { confirmAction } from '../../../components/common/ConfirmDialog';
import { createCustomGroupDraft } from './settingsModel';

const INPUT = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink';
const DARK = 'btn-sub h-11 rounded-xs bg-ink px-4 text-sm font-bold text-white disabled:opacity-40';
const DEFAULT_TITLE = '明德田徑訓練系統';
const EMPTY_GROUP = { name: '', shortName: '', color: 'violet', events: '' };

/** 隊伍：操場、名稱、組別、考試週、鞋款。改了馬上存，不用另外按儲存 */
export default function TeamDisplayTab() {
  const { appConfig, trainingGroups, updateAppConfig, handleSaveTrainingGroup, handleDeleteTrainingGroup, showToast } = useApp();
  const savedTitle = appConfig.site_brand?.title || DEFAULT_TITLE;
  const [title, setTitle] = useState(savedTitle);
  const [group, setGroup] = useState(EMPTY_GROUP);
  const [shoe, setShoe] = useState('');
  const trackM = normalizeTrackLength(appConfig.track_length_m);
  const shoes = appConfig.shoe_options || [];

  useEffect(() => setTitle(savedTitle), [savedTitle]);

  const saveTitle = async () => {
    const next = title.trim() || DEFAULT_TITLE;
    setTitle(next);
    if (next !== savedTitle && (await updateAppConfig({ site_brand: { title: next } })) === false) setTitle(savedTitle);
  };
  const addGroup = async () => {
    const draft = createCustomGroupDraft({ name: group.name, shortName: group.shortName, color: group.color, eventsText: group.events, sortOrder: trainingGroups.length + 1 });
    if (!draft) return;
    if ((await handleSaveTrainingGroup(draft)) === false) return;
    setGroup(EMPTY_GROUP);
  };
  const removeGroup = async (g) => {
    const ok = await confirmAction({
      title: `要刪除組別「${g.name}」嗎？`,
      detail: '這一組底下的選手需要另外換到別組。',
      confirmLabel: '刪除組別',
    });
    if (ok) handleDeleteTrainingGroup(g.id);
  };
  const addShoe = async () => {
    const name = shoe.trim();
    if (!name) return;
    if (!shoes.includes(name) && (await updateAppConfig({ shoe_options: [...shoes, name] })) === false) return;
    setShoe('');
  };

  return (
    <div className="space-y-5">
      <section data-guide="track" className="field-sheet grid gap-5 p-5 md:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-bold text-ink">操場一圈</h2>
          <div className="wk-seg grid grid-cols-3 rounded-full p-1 sm:inline-flex">
            {TRACK_LENGTHS.map((m) => (
              <button key={m} type="button" aria-pressed={trackM === m} onClick={() => trackM !== m && updateAppConfig({ track_length_m: m })} className={`h-10 rounded-full px-2 text-sm font-bold sm:px-6 ${trackM === m ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{m}m</button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">課表上每圈要跑幾秒，照這個算。</p>
        </div>
        <label className="block">
          <span className="mb-2 block text-sm font-bold text-ink">系統名稱</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()} className={INPUT} />
        </label>
      </section>

      <section data-guide="groups-edit" className="field-sheet space-y-3 p-5">
        <h2 className="text-sm font-bold text-ink">訓練組別</h2>
        <ul className="divide-y divide-line">
          {trainingGroups.map((g) => (
            <li key={g.id} className="flex min-h-11 items-center gap-3 py-1.5 text-sm">
              <span className={`shrink-0 rounded-xs border px-2 py-0.5 text-xs font-bold ${GROUP_BADGE_LIGHT[g.color] || GROUP_BADGE_LIGHT.blue}`}>{g.name}</span>
              <span className="min-w-0 flex-1 text-muted">{(g.default_events || []).join('、')}</span>
              {!['distance', 'sprint', 'jumps'].includes(g.id) && (
                <button type="button" aria-label={`刪除${g.name}`} onClick={() => removeGroup(g)} className="flex h-11 w-11 items-center justify-center rounded-xs text-muted hover:text-track"><Trash2 className="h-4 w-4" /></button>
              )}
            </li>
          ))}
        </ul>
        <div className="grid gap-2 border-t border-line pt-3 sm:grid-cols-[1.2fr_0.7fr_1fr_1.6fr_auto]">
          <input aria-label="組別名稱" value={group.name} onChange={(e) => setGroup({ ...group, name: e.target.value })} placeholder="例：投擲組" className={INPUT} />
          <input aria-label="簡稱" value={group.shortName} onChange={(e) => setGroup({ ...group, shortName: e.target.value })} placeholder="簡稱" className={INPUT} />
          <select aria-label="顏色" value={group.color} onChange={(e) => setGroup({ ...group, color: e.target.value })} className={INPUT}>
            {GROUP_COLOR_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <input aria-label="項目" value={group.events} onChange={(e) => setGroup({ ...group, events: e.target.value })} placeholder="項目，例：鉛球、鐵餅" className={INPUT} />
          <button type="button" disabled={!group.name.trim()} onClick={addGroup} className={DARK}>新增</button>
        </div>
      </section>

      <ExamWeeksCard appConfig={appConfig} updateAppConfig={updateAppConfig} showToast={showToast} />

      <section data-guide="shoes" className="field-sheet space-y-3 p-5">
        <h2 className="text-sm font-bold text-ink">選手回報時可以選的鞋子</h2>
        <div className="flex flex-wrap gap-2">
          {shoes.map((name) => (
            <span key={name} className="inline-flex h-11 items-center gap-1 rounded-xs border border-line bg-paper pl-3 text-sm text-ink">
              {name}
              <button type="button" aria-label={`移除${name}`} onClick={() => updateAppConfig({ shoe_options: shoes.filter((x) => x !== name) })} className="flex h-11 w-9 items-center justify-center text-muted hover:text-track"><X className="h-4 w-4" /></button>
            </span>
          ))}
        </div>
        <div className="flex max-w-md gap-2">
          <input aria-label="新增鞋子" value={shoe} onChange={(e) => setShoe(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && addShoe()} placeholder="例：長距離釘鞋" className={INPUT} />
          <button type="button" disabled={!shoe.trim()} onClick={addShoe} className={`${DARK} shrink-0`}>新增</button>
        </div>
      </section>
    </div>
  );
}
