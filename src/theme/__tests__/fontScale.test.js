import { afterEach, describe, expect, it } from 'vitest';
import {
  normalizeFontScaleConfig,
  resolveFontScale,
  isValidFontScale,
} from '../fontScale';
import { normalizeAppConfig } from '../../utils/storage';
import { mergeAppConfigPartial } from '../../utils/appConfigMerge';

describe('字級設定', () => {
  it('設定值清理：無效值回到標準', () => {
    expect(normalizeFontScaleConfig(undefined)).toEqual({ coach: 'md', athlete: 'md' });
    expect(normalizeFontScaleConfig({ coach: 'xl', athlete: 'huge' })).toEqual({ coach: 'xl', athlete: 'md' });
  });

  it('個人設定優先，否則用總管預設', () => {
    const cfg = { coach: 'lg', athlete: 'sm' };
    expect(resolveFontScale({ side: 'athlete', fontScaleConfig: cfg, personal: null })).toBe('sm');
    expect(resolveFontScale({ side: 'athlete', fontScaleConfig: cfg, personal: 'xl' })).toBe('xl');
    expect(resolveFontScale({ side: 'coach', fontScaleConfig: cfg, personal: 'bad' })).toBe('lg');
    expect(isValidFontScale('md')).toBe(true);
  });

  it('系統設定：預設為標準，只改一端時另一端保留', () => {
    const base = normalizeAppConfig({});
    expect(base.font_scale).toEqual({ coach: 'md', athlete: 'md' });
    const merged = normalizeAppConfig(mergeAppConfigPartial(base, { font_scale: { athlete: 'lg' } }));
    expect(merged.font_scale).toEqual({ coach: 'md', athlete: 'lg' });
  });
});
