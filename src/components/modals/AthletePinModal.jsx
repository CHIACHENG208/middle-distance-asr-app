import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';

function FourDigitInput({ digits, onChange, disabled, firstInputRef }) {
  const inputRefs = useRef([]);

  const handleChange = (idx, raw) => {
    const cleaned = String(raw || '').replace(/\D/g, '');
    if (cleaned.length >= 4) {
      onChange(cleaned.slice(0, 4).split(''));
      inputRefs.current[3]?.focus();
      return;
    }
    const ch = cleaned.slice(-1);
    const next = [...digits];
    next[idx] = ch;
    onChange(next);
    if (ch && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-4 gap-3 max-w-[260px] mx-auto">
      {[0, 1, 2, 3].map((idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
            if (idx === 0 && firstInputRef) firstInputRef.current = el;
          }}
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          disabled={disabled}
          value={digits[idx]}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          aria-label={`密碼第 ${idx + 1} 碼`}
          className="h-14 w-full text-center font-scoreboard text-3xl font-extrabold rounded-xs border-2 border-line focus:border-track outline-none num-precision bg-paper focus:bg-surface text-ink transition"
        />
      ))}
    </div>
  );
}

export default function AthletePinModal({
  mode = 'verify', // 'verify' | 'set'
  athleteName = '',
  onSubmitPin,
  onClose,
}) {
  const [step, setStep] = useState('first'); // 'first' | 'confirm' (for mode === 'set')
  const [firstPin, setFirstPin] = useState('');
  const [digits, setDigits] = useState(['', '', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const firstInputRef = useRef(null);

  useEffect(() => {
    firstInputRef.current?.focus();
  }, [step]);

  const pinValue = digits.join('');
  const isComplete = pinValue.length === 4;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isComplete || submitting) return;
    setErrorMsg('');

    if (mode === 'set' && step === 'first') {
      setFirstPin(pinValue);
      setDigits(['', '', '', '']);
      setStep('confirm');
      return;
    }

    if (mode === 'set' && step === 'confirm' && pinValue !== firstPin) {
      setErrorMsg('兩次不一樣，再打一次');
      setDigits(['', '', '', '']);
      setStep('first');
      setFirstPin('');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onSubmitPin(pinValue);
      if (!ok) {
        setErrorMsg(mode === 'verify' ? '不對。忘記了請教練重設' : '沒有設定成功，再試一次');
        setDigits(['', '', '', '']);
        firstInputRef.current?.focus();
      }
    } catch (err) {
      setErrorMsg(err?.message || '現在連不上，等一下再試');
      setDigits(['', '', '', '']);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/65 p-4">
      <div className="w-full max-w-sm field-sheet overflow-hidden">
        <div className="track-lane-bar" />
        <div className="px-5 py-4 bg-ink text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'verify' ? (
              <Lock className="w-4 h-4 text-split" />
            ) : (
              <KeyRound className="w-4 h-4 text-split" />
            )}
            <h2 className="font-editorial-title text-sm font-bold">
              {mode === 'verify'
                ? `${athleteName}，輸入 PIN`
                : step === 'first'
                  ? '設一組 4 位數字 PIN'
                  : '再打一次'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xs text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 bg-surface">
          <p className="text-xs text-muted text-center leading-relaxed">
            {mode === 'verify'
              ? '打對一次，這支手機之後就不用再打。'
              : step === 'first'
                ? '換手機或登出再進來時要打，別人就看不到你的紀錄。'
                : '打一樣的 4 個數字。'}
          </p>

          <FourDigitInput
            digits={digits}
            onChange={setDigits}
            disabled={submitting}
            firstInputRef={firstInputRef}
          />

          {errorMsg && (
            <div className="p-2.5 rounded-xs bg-track-tint border-l-4 border-l-track border border-track/35 text-xs font-bold text-track text-center">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 h-11 rounded-xs border border-line bg-paper text-xs font-bold text-muted hover:text-ink"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!isComplete || submitting}
              className="w-2/3 h-11 rounded-xs bg-track hover:bg-track-dark disabled:opacity-40 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {submitting
                ? '確認中…'
                : mode === 'verify'
                  ? '進入'
                  : step === 'first'
                    ? '下一步'
                    : '完成'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
