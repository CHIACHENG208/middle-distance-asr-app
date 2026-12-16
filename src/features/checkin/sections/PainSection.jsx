import { useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { NON_MEDICAL_NOTICE } from '../../../constants/legalTexts';
import { evaluateLocalRedFlags } from '../../../engine/core/youthSafety';
import { REDFLAG_CHECKS } from '../checkinConfig';
import { addPainEntry } from '../../pain/painModel';
import { MAX_PAIN_ENTRIES, findSiteLabel, findTimingLabel, findTypeLabel, nrsBand } from '../../pain/painCatalog';
import PainEntryForm from './PainEntryForm';
import { SectionHead, FieldError } from './formAtoms';
import { useCopy } from '../../site-copy/useCopy';

// 步驟 3：有沒有局部不適。有的話，可以逐一記錄部位、痛感、程度與時機
export default function PainSection({ draft, patch, errors, showErrors, step = '3' }) {
  const t = useCopy();
  const { hasPain, redflags, painEntries } = draft;
  const flagEval = evaluateLocalRedFlags(redflags);
  const [limitError, setLimitError] = useState('');

  const answer = (value) => {
    if (value) {
      patch({ hasPain: true });
      return;
    }
    // 回答「沒有」時清掉所有痛點與紅旗，避免殘留
    patch({ hasPain: false, redflags: {}, painEntries: [] });
  };

  const addEntry = (entry) => {
    const result = addPainEntry(painEntries, entry);
    if (result.error) {
      setLimitError(result.error);
      return;
    }
    setLimitError('');
    patch({ painEntries: result.list });
  };

  const removeEntry = (uid) => patch({ painEntries: painEntries.filter((e) => e.uid !== uid) });
  const toggleFlag = (key, checked) => patch({ redflags: { ...redflags, [key]: checked } });

  return (
    <section className="space-y-4">
      <SectionHead step={step} title={t('athlete.checkin.step3Title')} required hint={t('athlete.checkin.step3Hint')} />

      <div role="radiogroup" aria-label="局部不適" className="grid max-w-[540px] grid-cols-2 gap-3">
        <AnswerButton active={hasPain === false} onClick={() => answer(false)}>{t('athlete.checkin.noPain')}</AnswerButton>
        <AnswerButton active={hasPain === true} tone="track" onClick={() => answer(true)}>{t('athlete.checkin.hasPain')}</AnswerButton>
      </div>
      <FieldError message={showErrors ? errors.hasPain : undefined} />

      {hasPain === true && (
        <div className="max-w-[540px] space-y-4">
          {painEntries.length > 0 && (
            <ul className="space-y-2">
              {painEntries.map((e) => (
                <li key={e.uid} className="flex items-start justify-between gap-2 rounded-xs border border-line bg-surface p-2.5 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-bold text-ink">
                      {e.siteLabel || findSiteLabel(e.siteCode)}
                      <span className="ml-1.5 font-mono text-track">{e.nrs} 分 · {nrsBand(e.nrs).label}</span>
                    </div>
                    <div className="text-muted">
                      {e.painTypes.map(findTypeLabel).join('、')} · {findTimingLabel(e.timing)}
                    </div>
                  </div>
                  <button type="button" onClick={() => removeEntry(e.uid)} className="shrink-0 font-bold text-muted hover:text-track">
                    {t('athlete.pain.remove')}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <PainEntryForm disabled={painEntries.length >= MAX_PAIN_ENTRIES} onAdd={addEntry} />
          {limitError && <p role="alert" className="text-[0.75rem] font-bold text-track">{limitError}</p>}
          <FieldError message={showErrors ? errors.painEntries : undefined} />

          <div className="space-y-2 border-l-4 border-track bg-track-tint p-3.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-track" />
              <span className="text-sm font-bold text-ink">有以下情形嗎？（可複選）</span>
            </div>
            <p className="text-xs text-muted">只供調整訓練參考，請勿輸入醫院病歷內容。</p>
            <div className="space-y-1.5">
              {REDFLAG_CHECKS.map((rf) => {
                const checked = Boolean(redflags[rf.key]);
                return (
                  <label
                    key={rf.key}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xs border p-2.5 text-sm ${
                      checked ? 'border-track bg-track font-bold text-white' : 'border-line bg-surface text-ink hover:bg-subtle/60'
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
            {flagEval.hasHardOverride && (
              <div role="alert" className="space-y-1 border-l-4 border-split bg-ink p-3 text-xs text-white">
                <div className="flex items-center gap-1.5 font-bold text-split">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  今天先不要跑跳，請馬上告訴教練
                </div>
                <p className="text-white/85">{NON_MEDICAL_NOTICE}</p>
              </div>
            )}
          </div>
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
