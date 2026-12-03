import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Cloud,
  Download,
  HardDrive,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Smartphone,
  Sliders,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { GROUP_BADGE_LIGHT, GROUP_COLOR_OPTIONS } from '../../data/defaultGroups';
import { useApp } from '../../contexts/AppContext';

export default function CoachWebSettingsPage() {
  const {
    appConfig,
    trainingGroups,
    hasGroupsSchema,
    updateAppConfig,
    handleSaveTrainingGroup,
    handleDeleteTrainingGroup,
    cloudStatus,
    cloudSyncing,
    refreshFromCloud,
    handleUpdateCoachPassword,
    handleExportBackup,
    handleImportBackupText,
    handleResetDefaults,
    handleSyncJumpWorkouts,
    setLayoutStudioOpen,
    showToast,
  } = useApp();

  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [siteBrandTitle, setSiteBrandTitle] = useState(
    appConfig.site_brand?.title || '明德田徑訓練課表管理系統'
  );
  const [athleteUi, setAthleteUi] = useState(appConfig.athlete_ui);
  const [thresholds, setThresholds] = useState(appConfig.thresholds);
  const [watchSyncRules, setWatchSyncRules] = useState(
    appConfig.watch_sync_rules || {
      allowed_activity_types: ['Run', 'Track', 'WeightTraining', 'Workout', 'VirtualRun', 'TrailRun'],
      default_sync_days: 7,
      auto_show_audit_drawer: true,
    }
  );
  const [shoeOptions, setShoeOptions] = useState(appConfig.shoe_options);
  const [newShoe, setNewShoe] = useState('');
  const [jumpSyncing, setJumpSyncing] = useState(false);

  // 新增自訂訓練組別表單
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupShort, setNewGroupShort] = useState('');
  const [newGroupColor, setNewGroupColor] = useState('violet');
  const [newGroupEvents, setNewGroupEvents] = useState('鉛球, 鐵餅, 標槍');

  const handleAddCustomGroup = () => {
    const nm = newGroupName.trim();
    if (!nm) return;
    const idSlug = `grp-${Date.now().toString(36)}`;
    const events = newGroupEvents
      .split(/[,，、]/)
      .map((s) => s.trim())
      .filter(Boolean);
    handleSaveTrainingGroup({
      id: idSlug,
      name: nm,
      short_name: newGroupShort.trim() || nm.replace(/組$/, ''),
      color: newGroupColor,
      default_events: events.length > 0 ? events : ['專項'],
      primary_metrics: ['MSS', 'CNS'],
      sort_order: trainingGroups.length + 1,
    });
    setNewGroupName('');
    setNewGroupShort('');
    setNewGroupEvents('');
  };

  // 修改教練密碼表單
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const handleChangePassword = async () => {
    if (!oldPass || !newPass) {
      showToast('請填寫原密碼與新密碼', 'error');
      return;
    }
    if (newPass.length < 4) {
      showToast('新密碼長度至少須 4 位字元', 'error');
      return;
    }
    if (newPass !== confirmPass) {
      showToast('兩次輸入的新密碼不一致', 'error');
      return;
    }
    setPwSaving(true);
    try {
      const ok = await handleUpdateCoachPassword(oldPass, newPass);
      if (ok) {
        setOldPass('');
        setNewPass('');
        setConfirmPass('');
      }
    } catch (err) {
      showToast(err.message || '修改密碼失敗', 'error');
    } finally {
      setPwSaving(false);
    }
  };

  const handleSaveAll = (e) => {
    e.preventDefault();
    updateAppConfig({
      site_brand: { title: siteBrandTitle.trim() || '明德田徑訓練課表管理系統' },
      athlete_ui: athleteUi,
      thresholds: {
        readiness_alert: Number(thresholds.readiness_alert) || 60,
        acwr_warning: Number(thresholds.acwr_warning) || 1.3,
        acwr_danger: Number(thresholds.acwr_danger) || 1.5,
        dew_point_alert: Number(thresholds.dew_point_alert) || 16.5,
        hrv_sd_multiplier: Number(thresholds.hrv_sd_multiplier) || 1.0,
        hrv_min_pct_band: Number(thresholds.hrv_min_pct_band) || 0.1,
        hrv_window_days: Number(thresholds.hrv_window_days) || 60,
      },
      watch_sync_rules: watchSyncRules,
      shoe_options: shoeOptions,
    });
  };

  const handleAddShoe = () => {
    const trimmed = newShoe.trim();
    if (!trimmed || shoeOptions.includes(trimmed)) return;
    setShoeOptions((prev) => [...prev, trimmed]);
    setNewShoe('');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    handleImportBackupText(text);
    e.target.value = '';
  };

  return (
    <form onSubmit={handleSaveAll} className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-blue-600" />
            網頁與系統設定 (app_config)
          </h1>
          <p className="text-xs text-slate-500">
            手動控制選手端顯示欄位、團隊公告、生理警戒門檻與跑鞋清單；儲存後立即套用至雙端點介面
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLayoutStudioOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-blue-200 bg-blue-50 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            <Sliders className="w-3.5 h-3.5" />
            自訂教練工作區
          </button>
          <button
            type="button"
            onClick={() => navigate('/athlete/today')}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Smartphone className="w-3.5 h-3.5" />
            預覽選手端畫面
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            儲存並套用設定
          </button>
        </div>
      </div>

      {/* 0. 系統名稱與田徑分組管理 */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                系統名稱與田徑分組管理 (training_groups)
              </h2>
              <p className="text-xs text-slate-500">
                自訂系統左上角與瀏覽器分頁標題，並管理中長跑組、短跑組、跳部與自訂專項組別
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
            {hasGroupsSchema ? 'training_groups 已連線' : '支援擴充組別'}
          </span>
        </div>

        <div className="max-w-md text-xs">
          <label className="block font-bold text-slate-700 mb-1">系統品牌顯示名稱</label>
          <input
            type="text"
            value={siteBrandTitle}
            onChange={(e) => setSiteBrandTitle(e.target.value)}
            placeholder="明德田徑訓練課表管理系統"
            className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold text-slate-900 outline-none focus:border-blue-500"
          />
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700">現有訓練組別</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            {trainingGroups.map((g) => {
              const cls = GROUP_BADGE_LIGHT[g.color] || GROUP_BADGE_LIGHT.blue;
              const isCore = ['distance', 'sprint', 'jumps'].includes(g.id);
              return (
                <div
                  key={g.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded border font-extrabold ${cls}`}>
                      {g.name}
                    </span>
                    {!isCore && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTrainingGroup(g.id)}
                        className="text-slate-400 hover:text-rose-600"
                        title="刪除自訂組別"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    主項：{(g.default_events || []).join('、')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs items-end">
          <div>
            <label className="block font-bold text-slate-600 mb-1">新增組別名稱</label>
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="如：投擲組 / 跨欄組"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">簡稱與色標</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newGroupShort}
                onChange={(e) => setNewGroupShort(e.target.value)}
                placeholder="如：投擲"
                className="flex-1 min-w-0 h-9 px-2 rounded-lg border border-slate-300 outline-none focus:border-blue-500"
              />
              <select
                value={newGroupColor}
                onChange={(e) => setNewGroupColor(e.target.value)}
                className="w-16 h-9 px-1 rounded-lg border border-slate-300 bg-white font-bold"
              >
                {GROUP_COLOR_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">常見主項（逗號分隔）</label>
            <input
              type="text"
              value={newGroupEvents}
              onChange={(e) => setNewGroupEvents(e.target.value)}
              placeholder="鉛球, 鐵餅, 標槍"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={handleAddCustomGroup}
            className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            新增組別
          </button>
        </div>
      </section>

      {/* 1. 選手端畫面顯示控制與公告 */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">選手端介面顯示開關</h2>
            <p className="text-xs text-slate-500">
              控制選手手機端（/athlete/today）是否顯示特定負荷指標，避免過度數據焦慮
            </p>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
            key: athlete_ui
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { key: 'show_acwr', label: '顯示 ACWR 急慢負荷比', desc: '於選手今日狀態顯示 ACWR 狀態卡' },
            { key: 'show_hrv', label: '顯示晨間 HRV 數值', desc: '顯示 rMSSD 與個人 SWC 基準通道' },
            { key: 'show_trimp', label: '顯示單次 TRIMP 負荷', desc: '顯示最近訓練之 Banister TRIMP 量化分數' },
            { key: 'show_sleep', label: '顯示睡眠時數與評分', desc: '呈現 Garmin 同步或手動回報的睡眠資訊' },
            { key: 'allow_self_sync', label: '開放選手手動同步手錶', desc: '於選手端顯示一鍵同步 Garmin 按鈕' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50"
            >
              <div>
                <div className="font-bold text-slate-900">{item.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(athleteUi[item.key])}
                onChange={(e) =>
                  setAthleteUi((prev) => ({ ...prev, [item.key]: e.target.checked }))
                }
                className="mt-1 w-4 h-4 rounded text-blue-600 shrink-0"
              />
            </label>
          ))}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            選手端頂部團隊公告橫幅（留空則自動隱藏）
          </label>
          <input
            type="text"
            value={athleteUi.announcement || ''}
            onChange={(e) =>
              setAthleteUi((prev) => ({ ...prev, announcement: e.target.value }))
            }
            placeholder="例如：本週三操場進行 30m 飛躍跑實測，請提前完成動態熱身"
            className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:border-blue-500"
          />
        </div>
      </section>

      {/* 2. 生理警戒門檻 */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">生理負荷與環境警戒門檻</h2>
              <p className="text-xs text-slate-500">
                調整後立即套用於全隊戰情燈號、準備度計分與課表疲勞自動連動
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
            key: thresholds
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs tabular-nums">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              準備度紅燈警示線 (0–100)
            </label>
            <input
              type="number"
              step="1"
              min="40"
              max="80"
              value={thresholds.readiness_alert ?? 60}
              onChange={(e) =>
                setThresholds((prev) => ({ ...prev, readiness_alert: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 font-extrabold text-rose-700 outline-none focus:border-blue-500"
            />
            <span className="text-[11px] text-slate-500">預設 60 分（嚴格低於此分才發紅燈警示）</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              HRV 個人通道寬容倍率 (×SD)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.5"
              max="1.5"
              value={thresholds.hrv_sd_multiplier ?? 1.0}
              onChange={(e) =>
                setThresholds((prev) => ({ ...prev, hrv_sd_multiplier: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 font-extrabold text-blue-700 outline-none focus:border-blue-500"
            />
            <span className="text-[11px] text-slate-500">預設 1.0（滿 7 筆自動轉個人平均）</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              HRV 最小保底通道比例 (0.05–0.20)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.05"
              max="0.20"
              value={thresholds.hrv_min_pct_band ?? 0.1}
              onChange={(e) =>
                setThresholds((prev) => ({ ...prev, hrv_min_pct_band: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 font-extrabold text-emerald-700 outline-none focus:border-blue-500"
            />
            <span className="text-[11px] text-slate-500">預設 0.10（保底 ±10% 避免標準差過窄誤報）</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              ACWR 黃燈警戒門檻
            </label>
            <input
              type="number"
              step="0.05"
              min="1.0"
              max="2.0"
              value={thresholds.acwr_warning}
              onChange={(e) =>
                setThresholds((prev) => ({ ...prev, acwr_warning: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 font-extrabold text-slate-900 outline-none focus:border-blue-500"
            />
            <span className="text-[11px] text-slate-500">預設 1.30（建議週增幅控制區）</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              ACWR 紅燈危險門檻
            </label>
            <input
              type="number"
              step="0.05"
              min="1.1"
              max="2.5"
              value={thresholds.acwr_danger}
              onChange={(e) =>
                setThresholds((prev) => ({ ...prev, acwr_danger: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 font-extrabold text-rose-700 outline-none focus:border-blue-500"
            />
            <span className="text-[11px] text-slate-500">預設 1.50（超過扣減準備度分數）</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              濕熱露點警戒溫度 (°C)
            </label>
            <input
              type="number"
              step="0.5"
              min="10"
              max="30"
              value={thresholds.dew_point_alert}
              onChange={(e) =>
                setThresholds((prev) => ({ ...prev, dew_point_alert: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 font-extrabold text-amber-800 outline-none focus:border-blue-500"
            />
            <span className="text-[11px] text-slate-500">預設 16.5°C（超過即提示配速折減）</span>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
          <div className="font-bold text-slate-700">
            手錶允許同步的運動類型（watch_sync_rules.allowed_activity_types）
          </div>
          <div className="flex flex-wrap gap-2">
            {['Run', 'Track', 'WeightTraining', 'Workout', 'VirtualRun', 'TrailRun', 'Other'].map(
              (typeId) => {
                const list = watchSyncRules.allowed_activity_types || [];
                const active = list.includes(typeId);
                return (
                  <button
                    key={typeId}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? list.length > 1
                          ? list.filter((x) => x !== typeId)
                          : list
                        : [...list, typeId];
                      setWatchSyncRules((prev) => ({
                        ...prev,
                        allowed_activity_types: next,
                      }));
                    }}
                    className={`px-3 py-1.5 rounded-lg border font-bold transition ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {typeId}
                  </button>
                );
              }
            )}
          </div>
        </div>
      </section>

      {/* 3. 選手回報跑鞋選項清單 */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">選手回報鞋款預設清單</h2>
            <p className="text-xs text-slate-500">
              供選手於手機端快速回報訓練時選取，自動歸納訓練用鞋類別
            </p>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
            key: shoe_options
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {shoeOptions.map((shoe) => (
            <span
              key={shoe}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800"
            >
              <span>{shoe}</span>
              <button
                type="button"
                onClick={() => setShoeOptions((prev) => prev.filter((s) => s !== shoe))}
                className="text-slate-400 hover:text-rose-600"
                title="移除選項"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 max-w-md">
          <input
            type="text"
            value={newShoe}
            onChange={(e) => setNewShoe(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddShoe();
              }
            }}
            placeholder="輸入新增鞋款名稱（如：場地馬拉松鞋）"
            className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={handleAddShoe}
            className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            新增
          </button>
        </div>
      </section>

      {/* 4. 教練登入密碼安全設定（透過 Supabase RPC update_coach_password 更新） */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-600" />
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">教練後台密碼修改</h2>
              <p className="text-xs text-slate-500">
                建議正式啟用後立即變更預設密碼，避免學生誤入後台修改課表與設定（驗證由 Supabase RPC 執行）
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
            RPC: update_coach_password
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs items-end">
          <div>
            <label className="block font-bold text-slate-700 mb-1">原密碼</label>
            <input
              type="password"
              value={oldPass}
              onChange={(e) => setOldPass(e.target.value)}
              placeholder="輸入原密碼"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">新密碼</label>
            <input
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="至少 4 位字元"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">確認新密碼</label>
            <input
              type="password"
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="再次輸入新密碼"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="button"
            disabled={pwSaving}
            onClick={handleChangePassword}
            className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold disabled:opacity-50"
          >
            {pwSaving ? '更新中...' : '更新教練密碼'}
          </button>
        </div>
      </section>

      {/* 5. 雲端整合狀態與資料備份管理 */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            {cloudStatus === 'connected' ? (
              <Cloud className="w-4 h-4 text-emerald-600" />
            ) : cloudStatus === 'schema_missing' ? (
              <AlertCircle className="w-4 h-4 text-amber-600" />
            ) : (
              <HardDrive className="w-4 h-4 text-slate-500" />
            )}
            <h2 className="text-sm font-extrabold text-slate-900">
              Supabase 雲端資料庫連線狀態與資料備份
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                cloudStatus === 'connected'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : cloudStatus === 'schema_missing'
                    ? 'bg-amber-50 text-amber-900 border border-amber-200'
                    : 'bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              {cloudStatus === 'connected'
                ? 'Supabase 雲端已連線同步'
                : cloudStatus === 'schema_missing'
                  ? '已連線專案｜待執行 supabase/schema.sql 建表'
                  : '離線快取模式'}
            </span>
            <button
              type="button"
              disabled={cloudSyncing}
              onClick={() => refreshFromCloud({ silent: false })}
              className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`w-3 h-3 ${cloudSyncing ? 'animate-spin' : ''}`} />
              重新檢測
            </button>
          </div>
        </div>

        {cloudStatus === 'schema_missing' && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
            <strong>初始化提示：</strong>已成功連上{' '}
            <code className="font-mono font-bold">updlfdgjmmtqcnyqyocq.supabase.co</code>
            ，但尚未偵測到 <code className="font-mono font-bold">athletes</code> 與{' '}
            <code className="font-mono font-bold">app_config</code> 資料表。請至 Supabase SQL Editor
            執行專案中的 <code className="font-mono font-bold">supabase/schema.sql</code>{' '}
            後點擊「重新檢測」，即立即啟用跨裝置即時同步。
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="font-extrabold text-slate-900">Netlify Functions 無伺服器 API</div>
            <div className="font-mono text-[11px] text-slate-600">
              • POST /api/sync-garmin（Intervals.icu 活動與 HRV 同步）
              <br />• POST /api/recalc-pmc（伺服器端指數衰減 PMC 重算）
            </div>
            <p className="text-[11px] text-slate-500">
              於 Netlify Environment Variables 設定 <code className="font-mono">SUPABASE_URL</code>{' '}
              與 <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> 即自動寫入雲端
              PostgreSQL。
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="font-extrabold text-slate-900">課表同步與全系統 JSON 備份</div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={jumpSyncing}
                onClick={async () => {
                  setJumpSyncing(true);
                  await handleSyncJumpWorkouts();
                  setJumpSyncing(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${jumpSyncing ? 'animate-spin' : ''}`} />
                同步 16 組跳部/重訓課表 (J01–J16)
              </button>
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-white border border-slate-300 text-slate-800 font-bold hover:bg-slate-100"
              >
                <Download className="w-3.5 h-3.5" />
                匯出備份檔
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-white border border-slate-300 text-slate-800 font-bold hover:bg-slate-100"
              >
                <Upload className="w-3.5 h-3.5" />
                匯入備份檔
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold hover:bg-rose-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                還原預設資料
              </button>
            </div>
          </div>
        </div>
      </section>
    </form>
  );
}
