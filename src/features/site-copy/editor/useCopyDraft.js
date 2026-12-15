import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeOverrides } from '../copyModel';

export function useCopyDraft(saved, updateAppConfig) {
  const cleanSaved = useMemo(() => sanitizeOverrides(saved), [saved]);
  const savedJson = useMemo(() => JSON.stringify(cleanSaved), [cleanSaved]);

  const [draft, setDraft] = useState(() => cleanSaved);
  const [saving, setSaving] = useState(false);

  const dirty = useMemo(
    () => JSON.stringify(sanitizeOverrides(draft)) !== savedJson,
    [draft, savedJson]
  );

  // 比對上一次 savedJson：僅當草稿仍等於舊雲端值時，自動對齊新載入的雲端設定
  const prevSavedJsonRef = useRef(savedJson);
  useEffect(() => {
    const prevJson = prevSavedJsonRef.current;
    if (prevJson === savedJson) return;
    prevSavedJsonRef.current = savedJson;
    setDraft((currentDraft) =>
      JSON.stringify(sanitizeOverrides(currentDraft)) === prevJson ? cleanSaved : currentDraft
    );
  }, [savedJson, cleanSaved]);

  const setField = useCallback((key, text) => {
    setDraft((d) => ({ ...d, [key]: text }));
  }, []);

  const resetField = useCallback((key) => {
    setDraft((d) => {
      const next = { ...d };
      delete next[key];
      return next;
    });
  }, []);

  // 只還原指定前綴（例如只還原選手端），不動其他頁面的自訂文字
  const resetAll = useCallback((keyPrefix = '') => {
    setDraft((d) =>
      keyPrefix ? Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith(keyPrefix))) : {}
    );
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const payload = sanitizeOverrides(draft);
      const ok = await updateAppConfig({ site_copy: payload });
      if (ok) {
        prevSavedJsonRef.current = JSON.stringify(payload);
        setDraft(payload);
      }
      return ok;
    } finally {
      setSaving(false);
    }
  }, [draft, updateAppConfig]);

  return { draft, dirty, saving, setField, resetField, resetAll, save };
}
