import { useEffect, useState } from 'react';
import { useApp } from '../../../contexts/AppContext';

const SWITCHES = [
  { key: 'show_sleep', label: '今天頁顯示睡眠' },
  { key: 'show_hrv', label: '今天頁顯示 HRV' },
  { key: 'show_acwr', label: '今天頁顯示近期負荷變化' },
  { key: 'allow_self_sync', label: '選手可以自己按同步手錶' },
  { key: 'allow_self_register', label: '登入頁開放自己註冊', note: '全隊都建好帳號後就關掉，不然會有人重複註冊。' },
];

/** 選手端看得到什麼。改了馬上存 */
export default function AthleteAppTab() {
  const { appConfig, updateAppConfig } = useApp();
  const ui = appConfig.athlete_ui || {};
  const [text, setText] = useState(ui.announcement || '');
  useEffect(() => setText(ui.announcement || ''), [ui.announcement]);
  const patch = (partial) => updateAppConfig({ athlete_ui: { ...ui, ...partial } });

  return (
    <div className="space-y-5">
      <section data-guide="notice" className="field-sheet space-y-2 p-5">
        <label htmlFor="team-announcement" className="block text-sm font-bold text-ink">給全隊的公告</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="team-announcement" value={text} onChange={(e) => setText(e.target.value)} placeholder="例：週三測 Flying 30m，早點來熱身" className="h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink" />
          <button type="button" disabled={text.trim() === (ui.announcement || '').trim()} onClick={() => patch({ announcement: text.trim() })} className="h-11 shrink-0 rounded-xs bg-track px-5 text-sm font-bold text-white disabled:opacity-40">{text.trim() || !ui.announcement ? '發布' : '撤下'}</button>
        </div>
        <p className="text-xs text-muted">會出現在選手端最上面，全隊都看得到，不要寫誰受傷。</p>
      </section>

      <section data-guide="switches" className="field-sheet divide-y divide-line px-5">
        {SWITCHES.map((x) => (
          <label key={x.key} className="flex min-h-[3.25rem] cursor-pointer items-center justify-between gap-3 py-2 text-sm">
            <span>
              <span className="font-bold text-ink">{x.label}</span>
              {x.note && <span className="block text-xs text-muted">{x.note}</span>}
            </span>
            <input type="checkbox" checked={Boolean(ui[x.key])} onChange={(e) => patch({ [x.key]: e.target.checked })} className="h-6 w-6 shrink-0 accent-track" />
          </label>
        ))}
      </section>
    </div>
  );
}
