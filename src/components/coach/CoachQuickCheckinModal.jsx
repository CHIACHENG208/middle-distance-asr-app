import React, { useState } from 'react';
import ModalPortal from '../common/ModalPortal';
import { Check, X } from 'lucide-react';
import { todayTaipei } from '../../utils/taipeiDate';

const STATE_PRESETS = [
  { id: 'good', label: '狀態正常', hooper: { sleep: 2, fatigue: 2, doms: 2, stress: 2 }, hasPain: false },
  { id: 'tired', label: '稍微疲勞', hooper: { sleep: 4, fatigue: 5, doms: 4, stress: 3 }, hasPain: false },
  { id: 'sore', label: '痠痛明顯', hooper: { sleep: 3, fatigue: 5, doms: 6, stress: 3 }, hasPain: true },
];

export default function CoachQuickCheckinModal({ athlete, defaultMinutes = 60, onSubmit, onClose }) {
  const [durationMin, setDurationMin] = useState(defaultMinutes || 60);
  const [cr10, setCr10] = useState(6);
  const [presetId, setPresetId] = useState('good');
  const [saving, setSaving] = useState(false);

  if (!athlete) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    const preset = STATE_PRESETS.find((p) => p.id === presetId) || STATE_PRESETS[0];
    setSaving(true);
    try {
      await onSubmit(athlete.id, {
        date: todayTaipei(),
        title: '教練現場代填回報',
        durationMin: Number(durationMin) || 60,
        cr10: Number(cr10),
        doms: preset.hooper.doms,
        hooperSleep: preset.hooper.sleep,
        hooperFatigue: preset.hooper.fatigue,
        hooperStress: preset.hooper.stress,
        hasPain: preset.hasPain,
        redflags: {},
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
