import React, { useEffect, useState } from 'react';
import ModalPortal from './ModalPortal';

let openDialogListener = null;

/**
 * 呼叫站內實色確認視窗（取代瀏覽器原生確認窗，支援電腦、手機與 iOS 主畫面 PWA）
 * @param {{ title: string, detail?: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean, focusCancel?: boolean } | string} options
 * @returns {Promise<boolean>}
 */
export function confirmAction(options) {
  const normalized =
    typeof options === 'string'
      ? { title: options, detail: '', confirmLabel: '確定', cancelLabel: '取消', danger: true }
      : {
          title: options?.title || '請確認是否繼續',
          detail: options?.detail || '',
          confirmLabel: options?.confirmLabel || '確定',
          cancelLabel: options?.cancelLabel || '取消',
          danger: options?.danger !== false,
          focusCancel: options?.focusCancel === true, // 先停在取消：連按兩下 Enter 不會直接過
        };

  if (typeof openDialogListener === 'function') {
    return new Promise((resolve) => {
      openDialogListener({ ...normalized, resolve });
    });
  }
  return Promise.resolve(true);
}

export function ConfirmDialogHost() {
  const [req, setReq] = useState(null);

  useEffect(() => {
    openDialogListener = (nextReq) => {
      setReq((prev) => {
        if (prev?.resolve) prev.resolve(false);
        return nextReq;
      });
    };
    return () => {
      openDialogListener = null;
    };
  }, []);

  useEffect(() => {
    if (!req) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        req.resolve(false);
        setReq(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [req]);

  if (!req) return null;

  const close = (ok) => {
    const r = req;
    setReq(null);
    r.resolve(Boolean(ok));
  };

  return (
    <ModalPortal>
      <div
        className="no-print fixed inset-0 z-[90] flex items-end justify-center bg-ink/60 p-3 sm:items-center sm:p-4"
        onClick={() => close(false)}
      >
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="mdjh-confirm-title"
          aria-describedby={req.detail ? 'mdjh-confirm-detail' : undefined}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-lg border border-line bg-surface p-5 text-ink shadow-2xl space-y-3.5"
        >
          <div className="space-y-1.5">
            <h2 id="mdjh-confirm-title" className="text-base font-black leading-snug text-ink">
              {req.title}
            </h2>
            {req.detail && (
              <p id="mdjh-confirm-detail" className="whitespace-pre-line text-sm leading-relaxed text-muted">
                {req.detail}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              autoFocus={req.focusCancel}
              onClick={() => close(false)}
              className="h-11 flex-1 rounded-xs border border-line bg-paper px-4 text-sm font-bold text-ink hover:border-ink sm:flex-none"
            >
              {req.cancelLabel}
            </button>
            <button
              type="button"
              autoFocus={!req.focusCancel}
              onClick={() => close(true)}
              className={`h-11 flex-1 rounded-xs px-5 text-sm font-bold text-white sm:flex-none ${
                req.danger ? 'bg-track hover:bg-track-dark' : 'bg-ink hover:opacity-90'
              }`}
            >
              {req.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
