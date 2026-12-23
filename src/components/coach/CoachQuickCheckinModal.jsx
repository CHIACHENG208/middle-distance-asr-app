import { useEffect, useState } from 'react';
import ModalPortal from '../common/ModalPortal';
import { X } from 'lucide-react';
import { todayTaipei } from '../../utils/taipeiDate';
import { BONE_CHECK_SITES } from '../../features/pain/painCatalog';
import { createPainEntry } from '../../features/pain/painModel';
import { insertPainEntries } from '../../services/athleteSelfService';

// Hooper 嚴格為 1–5 分（見 checkinTriage.js HOOPER_MAX = 5），不可超過 5
const STATE_PRESETS = [
  { id: 'good', label: '正常', hooper: { sleep: 2, fatigue: 2, doms: 2, stress: 2 }, hasPain: false },
  { id: 'tired', label: '有點累', hooper: { sleep: 4, fatigue: 4, doms: 4, stress: 3 }, hasPain: false },
  { id: 'sore', label: '有地方痛', hooper: { sleep: 3, fatigue: 5, doms: 5, stress: 3 }, hasPain: true },
];

const QUICK_PAIN_SITES = [
  { code: 'hamstring', label: '大腿後側' },
  { code: 'shin_front', label: '小腿前側' },
  { code: 'achilles', label: '阿基里斯腱' },
  { code: 'knee_front', label: '膝蓋前面' },
  { code: 'calf', label: '小腿後側' },
  { code: 'heel_plantar', label: '腳跟、腳底' },
  { code: 'ankle', label: '腳踝' },
  { code: 'low_back', label: '下背' },
];

export default function CoachQuickCheckinModal({ athlete, defaultMinutes = 0, onSubmit, onClose }) {
  // 都不先選好：沒問就按儲存，會存進沒發生過的數字
  const [durationMin, setDurationMin] = useState('');
  const [cr10, setCr10] = useState(null);
  const [presetId, setPresetId] = useState('');
  const [painSiteCode, setPainSiteCode] = useState('');
  const [painNrs, setPainNrs] = useState(null);
  const [acuteRedFlag, setAcuteRedFlag] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!athlete) return null;
  const ready = Number(durationMin) > 0 && cr10 !== null && presetId && (presetId !== 'sore' || (painSiteCode && painNrs !== null));

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || !ready) return;
    const preset = STATE_PRESETS.find((p) => p.id === presetId);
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
          nrs: painNrs,
          timing: 'during',
        });
        // 同步寫入 athlete_pain_logs，讓今日課表與傷病監控立即連動（表缺失時不阻擋主回報）
        await insertPainEntries(athlete.id, today, [painEntry]).catch(() => null); // 沒存到痛點表也不擋回報，部位仍跟著回報送出
      }

      await onSubmit(athlete.id, {
        date: today,
        title: '教練代填',
        durationMin: Number(durationMin),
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

  const pill = (on, tone = 'border-ink bg-ink') => `h-11 rounded-xs border px-3 text-sm font-bold ${on ? `${tone} text-white` : 'border-line bg-surface text-ink hover:border-ink'}`;
  const minutes = [...new Set([defaultMinutes, 40, 60, 75, 90, 120].map((x) => Math.round(Number(x) || 0)).filter(Boolean))];

  return (
    <ModalPortal>
      <div role="dialog" aria-modal="true" aria-label={`代填${athlete.name}今天的回報`} className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-4">
        <form onSubmit={handleSave} className="max-h-[90dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-xs bg-surface p-5 text-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-ink">代填：{athlete.name}</h2>
            <button type="button" aria-label="關閉" onClick={onClose} className="-mr-2 flex h-11 w-11 items-center justify-center text-muted hover:text-ink"><X className="h-5 w-5" /></button>
          </div>

          <fieldset className="space-y-2">
            <legend className="font-bold text-ink">今天練幾分鐘</legend>
            <div className="flex flex-wrap gap-2">
              {minutes.map((m) => <button key={m} type="button" aria-pressed={Number(durationMin) === m} onClick={() => setDurationMin(String(m))} className={pill(Number(durationMin) === m)}>{m === defaultMinutes ? `照課表 ${m}` : m}</button>)}
              <input type="number" min="5" max="300" aria-label="其他分鐘數" placeholder="其他" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} className="h-11 w-20 rounded-xs border border-line bg-surface px-3 font-bold text-ink" />
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="font-bold text-ink">他說多累，10 最累</legend>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} type="button" aria-pressed={cr10 === n} onClick={() => setCr10(n)} className={pill(cr10 === n)}>{n}</button>)}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="font-bold text-ink">身體怎麼樣</legend>
            <div className="grid grid-cols-3 gap-2">
              {STATE_PRESETS.map((p) => <button key={p.id} type="button" aria-pressed={presetId === p.id} onClick={() => setPresetId(p.id)} className={pill(presetId === p.id, p.hasPain ? 'border-track bg-track' : undefined)}>{p.label}</button>)}
            </div>
          </fieldset>

          {presetId === 'sore' && (
            <div className="space-y-4 border-t border-line pt-4">
              <fieldset className="space-y-2">
                <legend className="font-bold text-ink">哪裡痛</legend>
                <div className="grid grid-cols-2 gap-2">
                  {QUICK_PAIN_SITES.map((x) => <button key={x.code} type="button" aria-pressed={painSiteCode === x.code} onClick={() => setPainSiteCode(x.code)} className={`${pill(painSiteCode === x.code)} text-left`}>{x.label}</button>)}
                </div>
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="font-bold text-ink">多痛，10 最痛</legend>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} type="button" aria-pressed={painNrs === n} onClick={() => setPainNrs(n)} className={pill(painNrs === n)}>{n}</button>)}
                </div>
              </fieldset>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-bold text-track">
                <input type="checkbox" checked={acuteRedFlag} onChange={(e) => setAcuteRedFlag(e.target.checked)} className="h-5 w-5 shrink-0 accent-track" />
                按一個點就很痛、突然拉到，或單腳跳會痛。今天停止跑跳
              </label>
            </div>
          )}

          <div className="flex gap-2">
            <button type="submit" disabled={saving || !ready} className="h-12 flex-1 rounded-xs bg-track text-base font-bold text-white disabled:opacity-40">{saving ? '儲存中…' : '儲存'}</button>
            <button type="button" onClick={onClose} className="h-12 rounded-xs border border-line px-5 text-base font-bold text-ink">取消</button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
