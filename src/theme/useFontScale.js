import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_FONT_SCALE,
  applyFontScale,
  isValidFontScale,
  loadPersonalFontScale,
  normalizeFontScaleConfig,
  resolveFontScale,
  savePersonalFontScale,
} from './fontScale';

const CHANGE_EVENT = 'mingde-font-scale-change';

/**
 * 讀取並套用字級。版面（CoachLayout／AthleteLayout）與字級選單各自呼叫，
 * 透過自訂事件同步個人設定，避免兩邊狀態不一致。
 * apply=true 的那一個負責把字級套到 <html> 上。
 */
export function useFontScale(side, fontScaleConfig, { apply = false } = {}) {
  const [personal, setPersonal] = useState(() => loadPersonalFontScale(side));

  useEffect(() => {
    const onChange = (e) => {
      if (!e?.detail || e.detail.side === side) setPersonal(loadPersonalFontScale(side));
    };
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, [side]);

  const effective = resolveFontScale({ side, fontScaleConfig, personal });

  useEffect(() => {
    if (apply) applyFontScale(effective);
  }, [apply, effective]);

  useEffect(() => {
    if (!apply) return undefined;
    // 離開這個版面（例如登出回登入頁）時回到標準字級
    return () => applyFontScale(DEFAULT_FONT_SCALE);
  }, [apply]);

  const choose = useCallback(
    (id) => {
      savePersonalFontScale(side, id);
      setPersonal(isValidFontScale(id) ? id : null);
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { side } }));
    },
    [side]
  );

  return {
    effective,
    personal,
    defaultScale: normalizeFontScaleConfig(fontScaleConfig)[side],
    choose,
  };
}
