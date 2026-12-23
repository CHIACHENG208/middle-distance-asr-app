import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { hasCheckedInToday } from '../../pages/coach/today/rosterModel';
import { BONE_CHECK_SITES } from '../../features/pain/painCatalog';
import { createPainEntry } from '../../features/pain/painModel';
import { insertPainEntries } from '../../services/athleteSelfService';
import { todayTaipei } from '../../utils/taipeiDate';

const QUICK_SITES = [
  { code: 'hamstring', label: '大腿後側' },
  { code: 'shin_front', label: '小腿前側' },
  { code: 'achilles', label: '阿基里斯腱' },
  { code: 'knee_front', label: '膝蓋前面' },
  { code: 'calf', label: '小腿後側' },
  { code: 'heel_plantar', label: '腳跟、腳底' },
  { code: 'ankle', label: '腳踝' },
  { code: 'low_back', label: '下背' },
];

/**
 * 雙層日訊號：
 * 1. 練前（寫入 timing: 'pre'）：「可以練」按一下就好；「有點累」「有地方痛」再多選一兩個，課表會跟著調
 * 2. 練後 15 秒回報（導向 /athlete/checkin，練前已答的 Hooper 不會重複再問）
 */
export default function PreCheckCard({ athlete, today }) {
  const { submitPreCheck, showToast } = useApp();
  const dateKey = today || todayTaipei();
  const checkedIn = hasCheckedInToday(athlete || {}, dateKey);
  const preDone = athlete?.todayCheck?.date === dateKey && athlete?.todayCheck?.timing === 'pre';

  const [mode, setMode] = useState(null); // null | 'tired' | 'pain'
  const [saving, setSaving] = useState(false);
  const [fatigueLevel, setFatigueLevel] = useState(4);
  const [domsLevel, setDomsLevel] = useState(4);
  const [siteCode, setSiteCode] = useState('hamstring');
  const [painNrs, setPainNrs] = useState(4);

  if (checkedIn || preDone) {
    return (
      <div className="field-sheet flex min-h-14 items-center justify-between gap-2 py-1.5 pl-4 pr-1.5 text-sm">
        <span className="flex items-center gap-2 font-bold text-turf"><Check className="h-5 w-5" />{checkedIn ? '今天的回報填好了' : '練前填好了'}</span>
        {checkedIn
          ? <Link to="/athlete/checkin" className="inline-flex h-11 items-center px-3 font-bold text-muted underline underline-offset-4">要改</Link>
          : <Link to="/athlete/checkin" className="inline-flex h-11 items-center gap-1 rounded-xs bg-track px-4 font-bold text-white">練完填回報<ChevronRight className="h-4 w-4" /></Link>}
      </div>
    );
  }

  const handleQuickGreen = async () => {
    if (!athlete?.id || saving) return;
    setSaving(true);
    try {
      await submitPreCheck(athlete.id, {
        date: dateKey,
        hooper: { sleep: 2, fatigue: 2, doms: 2, stress: 2 },
        hasPain: false,
        redflags: {},
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitTired = async () => {
    if (!athlete?.id || saving) return;
    setSaving(true);
    try {
      await submitPreCheck(athlete.id, {
        date: dateKey,
        hooper: { sleep: 3, fatigue: fatigueLevel, doms: domsLevel, stress: 3 },
        hasPain: false,
        redflags: {},
      });
      setMode(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitPain = async () => {
    if (!athlete?.id || saving) return;
    setSaving(true);
    try {
      const siteMeta = QUICK_SITES.find((s) => s.code === siteCode);
      const entry = createPainEntry({
        siteCode,
        siteLabel: siteMeta?.label || siteCode,
        side: 'unknown',
        painTypes: [painNrs >= 4 ? 'ache' : 'tight'],
        nrs: painNrs,
        timing: 'during',
      });
      // 部位沒存到雲端也不擋住問卷，但要讓選手知道，才會記得當面講
      await insertPainEntries(athlete.id, dateKey, [entry]).catch(() => showToast?.('痛的部位沒有存到，記得直接跟教練說', 'error'));
      const redflags = {};
      if (BONE_CHECK_SITES.has(siteCode) || painNrs >= 6) {
        if (siteCode === 'hamstring') redflags.hamstringAcutePull = true;
        else redflags.focalBoneTendernessLt5cm = true;
      }
      await submitPreCheck(athlete.id, {
        date: dateKey,
        hooper: { sleep: 3, fatigue: 4, doms: Math.min(5, Math.max(3, Math.ceil(painNrs / 2))), stress: 3 },
        hasPain: true,
        redflags,
      });
      setMode(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="field-sheet space-y-3 p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-black text-ink">今天身體怎麼樣？</h2>
        <Link to="/athlete/checkin" className="inline-flex h-11 items-center font-bold text-muted underline underline-offset-4">已經練完了</Link>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" disabled={saving} onClick={handleQuickGreen} className="h-14 rounded-xs bg-turf px-1 text-base font-bold text-white disabled:opacity-50">可以練</button>
        <button type="button" disabled={saving} aria-pressed={mode === 'tired'} onClick={() => setMode(mode === 'tired' ? null : 'tired')} className={`h-14 rounded-xs border px-1 text-base font-bold ${mode === 'tired' ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}>有點累</button>
        <button type="button" disabled={saving} aria-pressed={mode === 'pain'} onClick={() => setMode(mode === 'pain' ? null : 'pain')} className={`h-14 rounded-xs border px-1 text-base font-bold ${mode === 'pain' ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink'}`}>有地方痛</button>
      </div>

      {mode === 'tired' && (
        <div className="space-y-3 border-t border-line pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink">多累？5 最累</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setFatigueLevel(n)}
                  className={`h-11 w-11 rounded-xs border font-bold ${
                    fatigueLevel === n ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink">肌肉多緊？5 最緊</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDomsLevel(n)}
                  className={`h-11 w-11 rounded-xs border font-bold ${
                    domsLevel === n ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmitTired}
              className="h-11 rounded-xs bg-ink px-6 font-bold text-white disabled:opacity-50"
            >
              {saving ? '送出中…' : '送出'}
            </button>
          </div>
        </div>
      )}

      {mode === 'pain' && (
        <div className="space-y-3 border-t border-line pt-3">
          <p className="font-bold text-ink">哪裡痛？送出後教練會看到，課表也會跟著改。</p>
          <div className="grid grid-cols-2 gap-1.5">
            {QUICK_SITES.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setSiteCode(s.code)}
                className={`min-h-11 rounded-xs border px-3 text-left font-bold ${
                  siteCode === s.code
                    ? 'border-track bg-track text-white'
                    : 'border-line bg-surface text-ink'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink">多痛？10 最痛</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPainNrs(n)}
                  className={`h-11 w-11 rounded-xs border font-bold ${
                    painNrs === n ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmitPain}
              className="h-11 rounded-xs bg-track px-6 font-bold text-white disabled:opacity-50"
            >
              {saving ? '送出中…' : '送出'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
