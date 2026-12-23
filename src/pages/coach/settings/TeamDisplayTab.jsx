import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Users } from 'lucide-react';
import { GROUP_BADGE_LIGHT, GROUP_COLOR_OPTIONS } from '../../../data/defaultGroups';
import { useApp } from '../../../contexts/AppContext';
import { FontPresetSwitcher } from '../../../components/ui/TrackPrimitives';
import FontScaleDefaultsCard from './FontScaleDefaultsCard';
import ExamWeeksCard from './ExamWeeksCard';
import { applyFontPreset, loadSavedFontPreset } from '../../../theme/fontPresets';
import { TRACK_LENGTHS, normalizeTrackLength } from '../../../engine/core/trackLaps';
import { createCustomGroupDraft } from './settingsModel';

const ATHLETE_UI_SWITCHES = [
  { key: 'show_acwr', label: '顯示近期負荷變化 (ACWR)', desc: '在選手今日摘要顯示負荷比' },
  { key: 'show_hrv', label: '顯示晨間 HRV', desc: '顯示 HRV 和個人範圍' },
  { key: 'show_trimp', label: '顯示單次負荷分數', desc: '顯示最近訓練的負荷值' },
  { key: 'show_sleep', label: '顯示睡眠時數', desc: '呈現手錶同步或回報的睡眠' },
  { key: 'allow_self_sync', label: '開放選手手動同步手錶', desc: '允許已綁錶選手自己點同步' },
  { key: 'allow_self_register', label: '開放首頁自助註冊', desc: '全隊建檔後建議關閉，避免重複建帳號' },
];

export default function TeamDisplayTab() {
  const {
    appConfig,
    trainingGroups,
    updateAppConfig,
    handleSaveTrainingGroup,
    handleDeleteTrainingGroup,
    showToast,
  } = useApp();

  const [siteTitle, setSiteTitle] = useState(appConfig.site_brand?.title || '明德田徑訓練系統');
  const [athleteUi, setAthleteUi] = useState(appConfig.athlete_ui);
  const [uiMode, setUiMode] = useState(appConfig.ui_mode === 'advanced' ? 'advanced' : 'simple');
  const [trackLengthM, setTrackLengthM] = useState(normalizeTrackLength(appConfig.track_length_m));
  const [groupForm, setGroupForm] = useState({ name: '', shortName: '', color: 'violet', events: '鉛球, 鐵餅, 標槍' });

  // 三個獨立 useEffect ＋ athlete_ui 序列化比對，徹底避免切換字體（重建 appConfig 物件）時洗掉未儲存的表單
  const savedTitle = appConfig.site_brand?.title || '明德田徑訓練系統';
  const savedAthleteUiJson = JSON.stringify(appConfig.athlete_ui || {});
  const savedUiMode = appConfig.ui_mode === 'advanced' ? 'advanced' : 'simple';
  const savedTrackM = normalizeTrackLength(appConfig.track_length_m);

  useEffect(() => {
    setSiteTitle(savedTitle);
  }, [savedTitle]);

  useEffect(() => {
    setAthleteUi(JSON.parse(savedAthleteUiJson));
  }, [savedAthleteUiJson]);

  useEffect(() => {
    setUiMode(savedUiMode);
  }, [savedUiMode]);

  useEffect(() => {
    setTrackLengthM(savedTrackM);
  }, [savedTrackM]);

  const handleSave = async (e) => {
    e.preventDefault();
    await updateAppConfig({
      site_brand: { title: siteTitle.trim() || '明德田徑訓練系統' },
      athlete_ui: athleteUi,
      ui_mode: uiMode,
      track_length_m: trackLengthM,
    });
  };

  const handleAddGroup = () => {
    const draft = createCustomGroupDraft({
      name: groupForm.name,
      shortName: groupForm.shortName,
      color: groupForm.color,
      eventsText: groupForm.events,
      sortOrder: trainingGroups.length + 1,
    });
    if (!draft) return;
    handleSaveTrainingGroup(draft);
    setGroupForm({ name: '', shortName: '', color: 'violet', events: '' });
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 text-xs">
      <section className="field-sheet space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-track" />
            <h2 className="text-sm font-bold text-ink">系統名稱與介面模式</h2>
          </div>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded bg-track px-4 font-bold text-white hover:bg-track-dark"
          >
            <Save className="h-3.5 w-3.5" />
            儲存本頁設定
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block font-bold text-ink">操場一圈長度</span>
            <div className="flex flex-wrap gap-2">
              {TRACK_LENGTHS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTrackLengthM(m)}
                  className={`min-h-11 rounded-xs border px-4 font-mono text-xs font-bold ${
                    trackLengthM === m
                      ? 'border-track bg-track text-white'
                      : 'border-line bg-paper text-ink hover:bg-subtle'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
            <p className="text-[0.6875rem] text-muted">
              課表卡片與場邊配速表會依此自動列出每圈與過線時間。
            </p>
          </div>
          <label className="space-y-1">
            <span className="font-bold text-ink">系統顯示名稱</span>
            <input
              type="text"
              value={siteTitle}
              onChange={(e) => setSiteTitle(e.target.value)}
              className="h-10 w-full rounded border border-line bg-paper px-3 font-bold text-ink outline-none focus:border-track focus:bg-surface"
            />
          </label>
          <div className="space-y-1">
            <span className="block font-bold text-ink">介面複雜度</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'simple', label: '精簡模式（建議）', desc: '隱藏重複小卡與進階公式' },
                { id: 'advanced', label: '進階運科模式', desc: '展開 GAP、VDOT 與全部積木' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setUiMode(m.id)}
                  className={`rounded border px-3 py-2 text-left transition ${
                    uiMode === m.id ? 'border-ink bg-ink text-white' : 'border-line bg-paper text-ink hover:bg-subtle'
                  }`}
                >
                  <div className="font-bold">{m.label}</div>
                  <div className={`text-[0.625rem] ${uiMode === m.id ? 'text-white/75' : 'text-muted'}`}>{m.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="font-bold text-ink">選手端頂部公告（留空自動隱藏）</span>
          <input
            type="text"
            value={athleteUi.announcement || ''}
            onChange={(e) => setAthleteUi((prev) => ({ ...prev, announcement: e.target.value }))}
            placeholder="例如：本週三操場測驗 30m 飛躍跑，請提早熱身"
            className="h-10 w-full rounded border border-line bg-paper px-3 text-ink outline-none focus:border-track focus:bg-surface"
          />
        </label>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ATHLETE_UI_SWITCHES.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start justify-between gap-2 rounded border border-line bg-paper p-3 hover:bg-subtle/60"
            >
              <div>
                <div className="font-bold text-ink">{item.label}</div>
                <div className="mt-0.5 text-[0.6875rem] text-muted">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(athleteUi[item.key])}
                onChange={(e) => setAthleteUi((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#C83E2B]"
              />
            </label>
          ))}
        </div>
      </section>

      <section className="field-sheet space-y-3 p-5">
        <h2 className="text-sm font-bold text-ink">訓練組別管理</h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {trainingGroups.map((g) => {
            const cls = GROUP_BADGE_LIGHT[g.color] || GROUP_BADGE_LIGHT.blue;
            const isCore = ['distance', 'sprint', 'jumps'].includes(g.id);
            return (
              <div key={g.id} className="space-y-1 rounded border border-line bg-paper p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded border px-2 py-0.5 font-bold ${cls}`}>{g.name}</span>
                  {!isCore && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTrainingGroup(g.id)}
                      className="text-muted hover:text-track"
                      title="刪除自訂組別"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-[0.6875rem] text-muted">主項：{(g.default_events || []).join('、')}</div>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-1 items-end gap-2 border-t border-line pt-3 sm:grid-cols-4">
          <input
            type="text"
            value={groupForm.name}
            onChange={(e) => setGroupForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="新增組別（如：投擲組）"
            className="h-9 rounded border border-line bg-paper px-2.5 text-ink"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              value={groupForm.shortName}
              onChange={(e) => setGroupForm((f) => ({ ...f, shortName: e.target.value }))}
              placeholder="簡稱"
              className="h-9 min-w-0 flex-1 rounded border border-line bg-paper px-2 text-ink"
            />
            <select
              value={groupForm.color}
              onChange={(e) => setGroupForm((f) => ({ ...f, color: e.target.value }))}
              className="h-9 w-20 rounded border border-line bg-surface px-1 font-bold text-ink"
            >
              {GROUP_COLOR_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={groupForm.events}
            onChange={(e) => setGroupForm((f) => ({ ...f, events: e.target.value }))}
            placeholder="主項（逗號分隔）"
            className="h-9 rounded border border-line bg-paper px-2.5 text-ink"
          />
          <button
            type="button"
            onClick={handleAddGroup}
            className="inline-flex h-9 items-center justify-center gap-1 rounded bg-ink px-3 font-bold text-white hover:bg-ink/90"
          >
            <Plus className="h-3.5 w-3.5" />
            新增組別
          </button>
        </div>
      </section>

      <FontScaleDefaultsCard appConfig={appConfig} updateAppConfig={updateAppConfig} showToast={showToast} />
      <ExamWeeksCard appConfig={appConfig} updateAppConfig={updateAppConfig} showToast={showToast} />

      <section className="field-sheet p-5">
        <FontPresetSwitcher
          value={appConfig?.coach_ui_layout?.fontPreset || loadSavedFontPreset()}
          onChange={(nextPreset) => {
            applyFontPreset(nextPreset);
            updateAppConfig(
              { coach_ui_layout: { ...(appConfig?.coach_ui_layout || {}), fontPreset: nextPreset } },
              { silent: true }
            );
            showToast('已切換字體方案');
          }}
        />
      </section>
    </form>
  );
}
