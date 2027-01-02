import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { EMPTY_SPECIALTY_FORM, diagnosisOf, evaluateSpecialtyForm } from '../../features/testing/specialtyTests';
import { saveAssessmentLogsCloud } from '../../services/assessmentService';
import { todayTaipei } from '../../utils/taipeiDate';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';
import ConversionForm from './specialty/ConversionForm';
import DropJumpForm from './specialty/DropJumpForm';
import ForceVelocityForm from './specialty/ForceVelocityForm';
import RepeatJumpForm from './specialty/RepeatJumpForm';
import SymmetryForm from './specialty/SymmetryForm';

const MODES = [
  { id: 'fv', label: 'SJ 兩點 F-V 曲線' },
  { id: 'dj', label: '下落跳 DJ / ODH' },
  { id: 'rjt', label: '10/5 RJT 連續跳' },
  { id: 'lsi', label: '單腳 LSI 對稱性' },
  { id: 'conv', label: '跳遠 / 三級跳 / 跳高轉換' },
];

/**
 * My Jump 240fps 跳部爆發力與專項生物力學評估工作站 (模組 A)
 */
export default function SpecialtyAssessmentDrawer({ initialAthleteId = '', ...props }) {
  const [athleteId, setAthleteId] = useState(initialAthleteId || props.athletes?.[0]?.id || '');
  // 換一位選手就整張重來，上一位的數字不會存到下一位
  return <AssessmentForm key={athleteId} {...props} athleteId={athleteId} onPickAthlete={setAthleteId} />;
}

function AssessmentForm({
  open,
  athletes = [],
  athleteId,
  onPickAthlete,
  onClose,
  onSaveAthletePatch,
  showToast,
}) {
  const [mode, setMode] = useState('fv');
  const [fps, setFps] = useState(240);
  const [surface, setSurface] = useState('hard');
  const [saving, setSaving] = useState(false);

  const athlete = useMemo(
    () => athletes.find((a) => a.id === athleteId) || athletes[0] || null,
    [athletes, athleteId]
  );

  // 五項的數字放在這裡，切換項目再回來還在
  const [form, setForm] = useState(EMPTY_SPECIALTY_FORM);
  const set = (key, next) => setForm((prev) => ({ ...prev, [key]: typeof next === 'function' ? next(prev[key]) : next }));
  const { convEvent } = form;
  const results = useMemo(() => (athlete ? evaluateSpecialtyForm(form, athlete, { fps, surface }) : null), [form, athlete, fps, surface]);

  if (!open || !athlete) return null;

  const handleSaveDiagnosis = async () => {
    setSaving(true);
    try {
      const today = todayTaipei();
      const { error, testType, computed, specPatch } = diagnosisOf(mode, convEvent, results, today);
      if (error) {
        showToast?.(error, 'error');
        return;
      }

      const prevHistory = Array.isArray(athlete.specialtyMetrics?.assessmentHistory)
        ? athlete.specialtyMetrics.assessmentHistory
        : [];
      const updated = {
        ...athlete,
        specialtyMetrics: {
          ...(athlete.specialtyMetrics || {}),
          ...specPatch,
          assessmentHistory: [
            ...prevHistory,
            { date: today, testType, value: computed.fvPctOpt ?? computed.bestRsi ?? computed.rjtRsi ?? computed.lsiPct ?? computed.totalM ?? computed.v10 ?? computed.approachGainPct ?? 0, computed },
          ],
        },
      };

      await onSaveAthletePatch?.(updated);
      await saveAssessmentLogsCloud([
        {
          athleteId: athlete.id,
          assessedAt: `${today}T08:00:00Z`,
          testType,
          equipmentMeta: { fps, surface },
          rawPayload: { mode, convEvent },
          computedMetrics: computed,
          isValid: true,
        },
      ]).catch(reportCloudWriteFailure('專項測驗'));

      showToast?.(`${athlete.name}的測驗存好了`);
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-ink/60">
      <div className="w-full max-w-2xl h-full bg-paper border-l border-line flex flex-col overflow-hidden">
        <div className="track-lane-bar" />
        <div className="px-5 safe-top pb-3.5 border-b border-line bg-surface text-ink flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-editorial-title text-lg font-bold mt-0.5 flex items-center gap-2">
              跳部詳細測驗
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-btn p-1.5 rounded-xs text-muted hover:text-ink hover:bg-subtle"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* 對象與器材精度閘門 */}
          <div className="field-sheet p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-ink mb-1">檢測選手</label>
              <select
                value={athlete.id}
                onChange={(e) => onPickAthlete(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
              >
                {athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}（{a.age}歲 · {a.mainEvent}）
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-ink mb-1">拍攝速度</label>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
              >
                <option value={240}>240 fps 手動標幀（合格）</option>
                <option value={120}>120 fps（不能用）</option>
                <option value={60}>60 fps AI（不能用）</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-ink mb-1">測試場地軟硬</label>
              <select
                value={surface}
                onChange={(e) => setSurface(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
              >
                <option value="hard">硬地／跑道（合格）</option>
                <option value="sand">沙地／軟墊（不能用）</option>
              </select>
            </div>
          </div>

          {/* 5 項檢測模式切換 */}
          <div className="wk-seg flex flex-wrap rounded-lg p-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`min-h-9 px-3 rounded-full font-bold transition ${
                  mode === m.id
                    ? 'wk-seg-on text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'fv' && <ForceVelocityForm form={form} set={set} result={results.fv} />}
          {mode === 'dj' && <DropJumpForm form={form} set={set} result={results.dj} />}
          {mode === 'rjt' && <RepeatJumpForm form={form} set={set} result={results.rjt} />}
          {mode === 'lsi' && <SymmetryForm form={form} set={set} result={results.lsi} />}
          {mode === 'conv' && <ConversionForm form={form} set={set} tj={results.tj} lj={results.lj} hj={results.hj} />}
        </div>

        <div className="px-5 pt-3 safe-bottom bg-surface border-t border-line flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 rounded-xs border border-line bg-paper text-xs font-bold text-ink"
          >
            關閉
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDiagnosis}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? '寫入中...' : '儲存評估至選手紀錄'}
          </button>
        </div>
      </div>
    </div>
  );
}
