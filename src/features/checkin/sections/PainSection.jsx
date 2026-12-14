import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { NON_MEDICAL_NOTICE } from '../../../constants/legalTexts';
import { evaluateLocalRedFlags } from '../../../engine/core/youthSafety';
import { INJURY_LEVELS, REDFLAG_CHECKS } from '../checkinConfig';
import { SectionHead, FieldError } from './formAtoms';

export default function PainSection({ draft, patch, errors, showErrors }) {
  const { hasPain, redflags, injuryStatus } = draft;
  const flagEval = evaluateLocalRedFlags(redflags);

  const answer = (value) => {
    if (value) {
      patch({ hasPain: true });
      return;
    }
    // 回答「沒有」時清掉紅旗與部位標記，避免殘留
    patch({
      hasPain: false,
      redflags: {},
      injuryStatus: injuryStatus.map((item) => ({ ...item, level: 'normal' })),
    });
  };

  const toggleFlag = (key, checked) => patch({ redflags: { ...redflags, [key]: checked } });
  const setPartLevel = (part, level) =>
    patch({ injuryStatus: injuryStatus.map((item) => (item.part === part ? { ...item, level } : item)) });

  return (
    <section className="space-y-4">
      <SectionHead step="3" title="身體有沒有局部不適？" required hint="沒有就點左邊；有痠痛、壓痛或疼痛就點右邊" />

      <div role="radiogroup" aria-label="局部不適" className="grid max-w-[540px] grid-cols-2 gap-3">
        <AnswerButton active={hasPain === false} onClick={() => answer(false)}>
          沒有不適
        </AnswerButton>
        <AnswerButton active={hasPain === true} tone="track" onClick={() => answer(true)}>
          有不適或疼痛
        </AnswerButton>
      </div>
      <FieldError message={showErrors ? errors.hasPain : undefined} />

      {hasPain === true && (
        <div className="max-w-[540px] space-y-4 border-l-4 border-track bg-track-tint p-3.5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-track" />
              <span className="text-sm font-bold text-ink">哪一項符合？（可複選）</span>
            </div>
            <p className="text-xs text-muted">只供調整訓練參考，請勿輸入醫院病歷內容。</p>
            <div className="space-y-1.5">
              {REDFLAG_CHECKS.map((rf) => {
                const checked = Boolean(redflags[rf.key]);
                return (
                  <label
                    key={rf.key}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xs border p-2.5 text-sm ${
                      checked
                        ? 'border-track bg-track font-bold text-white'
                        : 'border-line bg-surface text-ink hover:bg-subtle/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleFlag(rf.key, e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[#111110]"
                    />
                    <span>{rf.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {flagEval.hasHardOverride && (
            <div role="alert" className="space-y-1 border-l-4 border-split bg-ink p-3 text-xs text-white">
              <div className="flex items-center gap-1.5 font-bold text-split">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                今天先不要跑跳，請馬上告訴教練
              </div>
              <p className="text-white/85">{NON_MEDICAL_NOTICE}</p>
            </div>
          )}

          {injuryStatus.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-bold text-ink">下肢部位標記</div>
              {injuryStatus.map((item) => (
                <div
                  key={item.part}
                  className="flex items-center justify-between gap-2 rounded-xs border border-line bg-paper px-3 py-2 text-xs"
                >
                  <span className="font-bold text-ink">{item.part}</span>
                  <div className="inline-flex gap-1">
                    {INJURY_LEVELS.map((level) => (
                      <button
                        key={level.id}
                        type="button"
                        aria-pressed={item.level === level.id}
                        onClick={() => setPartLevel(item.part, level.id)}
                        className={`h-8 rounded-xs border px-2.5 text-xs font-bold transition ${
                          item.level === level.id ? level.active : 'border-line bg-surface text-muted'
                        }`}
                      >
                        {level.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function AnswerButton({ active, tone = 'ink', onClick, children }) {
  const activeClass = tone === 'track' ? 'border-track bg-track text-white' : 'border-ink bg-ink text-white';
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`h-12 rounded-xs border-2 text-sm font-bold transition ${
        active ? activeClass : 'border-line bg-surface text-ink hover:bg-subtle'
      }`}
    >
      {children}
    </button>
  );
}
