import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, ChevronRight } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { hasCheckedInToday } from '../../pages/coach/today/rosterModel';
import { BONE_CHECK_SITES } from '../../features/pain/painCatalog';
import { createPainEntry } from '../../features/pain/painModel';
import { insertPainEntries } from '../../services/athleteSelfService';
import { todayTaipei } from '../../utils/taipeiDate';

const QUICK_SITES = [
  { code: 'hamstring', label: '大腿後側（膕繩肌）' },
  { code: 'shin_front', label: '小腿前側（脛骨）' },
  { code: 'achilles', label: '阿基里斯腱' },
  { code: 'knee_front', label: '膝前（髕腱）' },
  { code: 'calf', label: '小腿後側' },
  { code: 'heel_plantar', label: '腳跟／足底' },
  { code: 'ankle', label: '踝關節' },
  { code: 'low_back', label: '下背' },
];

/**
 * 雙層日訊號：
 * 1. 開練前 3 秒快篩（寫入 timing: 'pre'，點「正常開練」1 秒完成；點「有點累」或「有局部痛」展開快選並即時連動課表調整）
 * 2. 練後 15 秒回報（導向 /athlete/checkin，練前已答的 Hooper 不會重複再問）
 */
export default function PreCheckCard({ athlete, today }) {
  const { submitPreCheck } = useApp();
  const dateKey = today || todayTaipei();
  const checkedIn = hasCheckedInToday(athlete || {}, dateKey);
  const preDone = athlete?.todayCheck?.date === dateKey && athlete?.todayCheck?.timing === 'pre';

  const [mode, setMode] = useState(null); // null | 'tired' | 'pain'
  const [saving, setSaving] = useState(false);
  const [fatigueLevel, setFatigueLevel] = useState(4);
  const [domsLevel, setDomsLevel] = useState(4);
  const [siteCode, setSiteCode] = useState('hamstring');
  const [painNrs, setPainNrs] = useState(4);

  if (checkedIn) {
    return (
      <div className="field-sheet flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
        <span className="flex items-center gap-1.5 font-bold text-turf">
          <Check className="h-4 w-4" />
          今日練後回報已完成
        </span>
        <Link to="/athlete/checkin" className="font-bold text-muted underline underline-offset-2 hover:text-track">
          修改今日回報
        </Link>
      </div>
    );
  }

  if (preDone) {
    return (
      <div className="field-sheet flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-turf px-4 py-2.5 text-xs">
        <span className="flex items-center gap-1.5 font-bold text-turf">
          <Check className="h-4 w-4" />
          練前快篩已完成，開練順利！
        </span>
        <Link
          to="/athlete/checkin"
          className="inline-flex items-center gap-1 rounded-xs bg-track px-2.5 py-1 font-bold text-white hover:bg-track-dark"
        >
          練完填回報
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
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
      await insertPainEntries(athlete.id, dateKey, [entry]).catch(() => null); // 表尚未建立時不阻擋練前問卷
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
    <section className="field-sheet space-y-2.5 border-l-4 border-l-track px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-ink">練前 3 秒快篩：今天身體狀況？</span>
        <Link to="/athlete/checkin" className="text-[0.6875rem] font-bold text-muted underline underline-offset-2 hover:text-track">
          練完直接填回報 →
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          disabled={saving}
          onClick={handleQuickGreen}
          className="min-h-10 rounded-xs border border-turf/50 bg-turf-tint px-2 py-1.5 font-bold text-turf hover:bg-turf hover:text-white disabled:opacity-50"
        >
          🟢 正常開練
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => setMode(mode === 'tired' ? null : 'tired')}
          className={`min-h-10 rounded-xs border px-2 py-1.5 font-bold ${
            mode === 'tired'
              ? 'border-sand bg-sand text-white'
              : 'border-sand/50 bg-sand-tint text-sand hover:bg-sand hover:text-white'
          }`}
        >
          🟡 有點累／緊繃
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => setMode(mode === 'pain' ? null : 'pain')}
          className={`min-h-10 rounded-xs border px-2 py-1.5 font-bold ${
            mode === 'pain'
              ? 'border-track bg-track text-white'
              : 'border-track/50 bg-track-tint text-track hover:bg-track hover:text-white'
          }`}
        >
          🔴 有局部痛
        </button>
      </div>

      {mode === 'tired' && (
        <div className="space-y-2 rounded-xs border border-sand/40 bg-paper p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink">疲勞感（1 輕 ～ 5 很累）</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setFatigueLevel(n)}
                  className={`h-7 w-7 rounded-xs border font-mono font-bold ${
                    fatigueLevel === n ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink">肌肉緊繃（1 輕 ～ 5 很緊）</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDomsLevel(n)}
                  className={`h-7 w-7 rounded-xs border font-mono font-bold ${
                    domsLevel === n ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <Link to="/athlete/precheck" className="text-[0.6875rem] font-bold text-muted underline">
              填完整練前問卷
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmitTired}
              className="h-8 rounded-xs bg-ink px-3 font-bold text-white disabled:opacity-50"
            >
              {saving ? '送出中...' : '送出練前狀態'}
            </button>
          </div>
        </div>
      )}

      {mode === 'pain' && (
        <div className="space-y-2 rounded-xs border border-track/40 bg-track-tint/40 p-2.5">
          <div className="flex items-center gap-1 font-bold text-track">
            <AlertTriangle className="h-3.5 w-3.5" />
            選擇不適部位（送出後今日課表會自動調整保護）
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {QUICK_SITES.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setSiteCode(s.code)}
                className={`rounded-xs border px-2 py-1 text-left font-bold ${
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
            <span className="font-bold text-ink">痛感程度（1–10 分）</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPainNrs(n)}
                  className={`h-7 w-7 rounded-xs border font-mono font-bold ${
                    painNrs === n ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <Link to="/athlete/precheck" className="text-[0.6875rem] font-bold text-muted underline">
              詳細記錄痛點
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmitPain}
              className="h-8 rounded-xs bg-track px-3 font-bold text-white disabled:opacity-50"
            >
              {saving ? '送出中...' : '送出並調整今日課表'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
