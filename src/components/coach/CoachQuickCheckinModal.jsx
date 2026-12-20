import React, { useState } from 'react';
import ModalPortal from '../common/ModalPortal';
import { AlertTriangle, Check, X } from 'lucide-react';
import { todayTaipei } from '../../utils/taipeiDate';
import { BONE_CHECK_SITES } from '../../features/pain/painCatalog';
import { createPainEntry } from '../../features/pain/painModel';
import { insertPainEntries } from '../../services/athleteSelfService';

// Hooper 嚴格為 1–5 分（見 checkinTriage.js HOOPER_MAX = 5），不可超過 5
const STATE_PRESETS = [
  { id: 'good', label: '狀態正常', hooper: { sleep: 2, fatigue: 2, doms: 2, stress: 2 }, hasPain: false },
  { id: 'tired', label: '稍微疲勞', hooper: { sleep: 4, fatigue: 4, doms: 4, stress: 3 }, hasPain: false },
  { id: 'sore', label: '痠痛明顯', hooper: { sleep: 3, fatigue: 5, doms: 5, stress: 3 }, hasPain: true },
];

const QUICK_PAIN_SITES = [
  { code: 'hamstring', label: '大腿後側（膕繩肌）' },
  { code: 'shin_front', label: '小腿前側（脛骨）' },
  { code: 'achilles', label: '阿基里斯腱' },
  { code: 'knee_front', label: '膝前（髕腱）' },
  { code: 'calf', label: '小腿後側（腓腸肌）' },
  { code: 'heel_plantar', label: '腳跟／足底' },
  { code: 'ankle', label: '踝關節' },
  { code: 'low_back', label: '下背' },
];

export default function CoachQuickCheckinModal({ athlete, defaultMinutes = 60, onSubmit, onClose }) {
  const [durationMin, setDurationMin] = useState(defaultMinutes || 60);
  const [cr10, setCr10] = useState(6);
  const [presetId, setPresetId] = useState('good');
  const [painSiteCode, setPainSiteCode] = useState('hamstring');
  const [painNrs, setPainNrs] = useState(5);
  const [acuteRedFlag, setAcuteRedFlag] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!athlete) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    const preset = STATE_PRESETS.find((p) => p.id === presetId) || STATE_PRESETS[0];
    const today = todayTaipei();
    const redflags = {};
    if (preset.hasPain && (acuteRedFlag || (BONE_CHECK_SITES.has(painSiteCode) && painNrs >= 4))) {
      if (painSiteCode === 'hamstring') redflags.hamstringAcutePull = true;
      else redflags.focalBoneTendernessLt5cm = true;
    }

    setSaving(true);
    try {
      let painEntry = null;
      if (preset.hasPain && painSiteCode) {
        const siteMeta = QUICK_PAIN_SITES.find((s) => s.code === painSiteCode);
        painEntry = createPainEntry({
          siteCode: painSiteCode,
          siteLabel: siteMeta?.label || painSiteCode,
          side: 'unknown',
          painTypes: [acuteRedFlag ? 'sharp' : 'ache'],
          nrs: Math.max(1, Math.min(10, Number(painNrs) || 5)),
          timing: 'during',
        });
        // 同步寫入 athlete_pain_logs，讓今日課表與傷病監控立即連動（表缺失時不阻擋主回報）
        await insertPainEntries(athlete.id, today, [painEntry]).catch(() => null); // 舊版無痛點表時安全降級
      }

      await onSubmit(athlete.id, {
        date: today,
        title: '教練現場代填回報',
        durationMin: Number(durationMin) || 60,
        cr10: Number(cr10),
        doms: preset.hooper.doms,
        hooperSleep: preset.hooper.sleep,
        hooperFatigue: preset.hooper.fatigue,
        hooperStress: preset.hooper.stress,
        hasPain: preset.hasPain,
        redflags,
        painEntries: painEntry ? [painEntry] : [],
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-4">
        <div className="w-full max-w-md overflow-hidden rounded-xs border border-line bg-surface text-xs">
        <div className="track-lane-bar" />
        <div className="flex items-center justify-between bg-ink px-4 py-3 text-white">
          <div>
            <div className="text-[0.6875rem] font-bold text-split">教練 3 秒快速代填（無手機／無網路隊員）</div>
            <h2 className="font-editorial-title text-base font-bold">{athlete.name} · 今日回報</h2>
          </div>
          <button
            type="button"
            aria-label="關閉"
            onClick={onClose}
            className="rounded-xs p-1 text-white/75 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-4">
          <div>
            <label className="mb-1.5 block font-bold text-ink">1. 今日訓練時間（分鐘）</label>
            <div className="flex flex-wrap gap-1.5">
              {[40, 60, 75, 90, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDurationMin(m)}
                  className={`h-9 rounded-xs border px-3 font-mono font-bold ${
                    Number(durationMin) === m
                      ? 'border-track bg-track text-white'
                      : 'border-line bg-paper text-ink hover:bg-subtle'
                  }`}
                >
                  {m} 分
                </button>
              ))}
              <input
                type="number"
                min="5"
                max="300"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="h-9 w-20 rounded-xs border border-line bg-paper px-2 font-mono font-bold text-ink"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-bold text-ink">2. 訓練自覺強度 RPE（1 輕鬆 ～ 10 極限）</label>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCr10(n)}
                  className={`h-9 rounded-xs border font-mono font-extrabold ${
                    cr10 === n
                      ? 'border-track bg-track text-white'
                      : 'border-line bg-paper text-ink hover:bg-subtle'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-bold text-ink">3. 當面觀察／口頭詢問狀態</label>
            <div className="grid grid-cols-3 gap-1.5">
              {STATE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`h-10 rounded-xs border px-2 font-bold ${
                    presetId === p.id
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-paper text-ink hover:bg-subtle'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {presetId === 'sore' && (
            <div className="space-y-2.5 rounded-xs border border-track/40 bg-track-tint/40 p-3">
              <div className="flex items-center gap-1.5 font-bold text-track">
                <AlertTriangle className="h-3.5 w-3.5" />
                記錄不適部位（同步寫入痛點紀錄並觸發課表保護）
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_PAIN_SITES.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setPainSiteCode(s.code)}
                    className={`rounded-xs border px-2 py-1.5 text-left font-bold ${
                      painSiteCode === s.code
                        ? 'border-track bg-track text-white'
                        : 'border-line bg-surface text-ink hover:bg-subtle'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-ink">痛感程度（1–10 分）</span>
                <div className="flex items-center gap-1">
                  {[2, 4, 5, 7, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPainNrs(n)}
                      className={`h-7 w-7 rounded-xs border font-mono font-bold ${
                        painNrs === n
                          ? 'border-ink bg-ink text-white'
                          : 'border-line bg-surface text-ink'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 font-bold text-track">
                <input
                  type="checkbox"
                  checked={acuteRedFlag}
                  onChange={(e) => setAcuteRedFlag(e.target.checked)}
                  className="h-4 w-4 accent-track"
                />
                <span>有單點壓痛／急性拉扯／單腳跳痛（亮紅燈，今日停跑跳）</span>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xs border border-line bg-surface px-4 font-bold text-muted"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-1.5 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {saving ? '儲存中...' : '完成代填'}
            </button>
          </div>
        </form>
      </div>
      </div>
    </ModalPortal>
  );
}
