import { useCallback } from 'react';
import { useConfig } from '../../contexts/ConfigContext';
import { resolveCopy } from './copyModel';

export function useCopy() {
  const { appConfig } = useConfig();
  const overrides = appConfig?.site_copy;
  return useCallback((key, vars) => resolveCopy(key, overrides, vars), [overrides]);
}
