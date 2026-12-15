import { useCallback } from 'react';
import { useOptionalConfig } from '../../contexts/ConfigContext';
import { resolveCopy } from './copyModel';

// 不在 ConfigProvider 內（例如單元測試）時一律使用預設文字
export function useCopy() {
  const overrides = useOptionalConfig()?.appConfig?.site_copy;
  return useCallback((key, vars) => resolveCopy(key, overrides, vars), [overrides]);
}
