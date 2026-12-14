import { describe, it, expect } from 'vitest';
import { buildThresholdsPayload, createCustomGroupDraft, resolveSettingsTab } from '../settingsModel';

describe('settingsModel', () => {
  it('未知 tab 安全退回 team，空組名回傳 null', () => {
    expect(resolveSettingsTab('copy')).toBe('copy');
    expect(resolveSettingsTab('unknown')).toBe('team');
    expect(createCustomGroupDraft({ name: '  ' })).toBeNull();
    expect(buildThresholdsPayload({}).acwr_danger).toBe(1.5);
  });
});
