import { describe, expect, it } from 'vitest';
import { SAMPLE_MEET_RESULTS_TEXT } from '../../../data/sampleMeetResults';
import {
  matchParsedResultsToAthletes,
  normalizeMeetEventName,
  parseMeetResultPaste,
} from '../meetResultPasteParser';

describe('官方成績單貼上批次解析器 (meetResultPasteParser)', () => {
  it('能正確正規化括號器材規格與接力名稱', () => {
    expect(normalizeMeetEventName('100公尺跨欄(0.762m)')).toBe('100mH');
    expect(normalizeMeetEventName('110公尺跨欄(0.914m)')).toBe('110mH');
    expect(normalizeMeetEventName('400公尺跨欄(0.838m)')).toBe('400mH');
    expect(normalizeMeetEventName('標槍(500g)')).toBe('標槍');
    expect(normalizeMeetEventName('鏈球(5kg)')).toBe('鏈球');
    expect(normalizeMeetEventName('4×100公尺接力')).toBe('4x100m接力');
    expect(normalizeMeetEventName('4×400公尺接力')).toBe('4x400m接力');
  });

  it('能完整解析範例格式成績單（含跨行風速、四棒接力與略過 DQ/DNS/DNF）', () => {
    const parsed = parseMeetResultPaste(SAMPLE_MEET_RESULTS_TEXT);
    // 女子 7 筆 + 男子 8 筆 = 15 筆（含 4 筆 DQ/DNF/DNS）
    expect(parsed).toHaveLength(15);

    const valid = parsed.filter((r) => r.status === 'valid');
    const skipped = parsed.filter((r) => r.status === 'skipped');
    expect(skipped).toHaveLength(4); // 李小華 DQ, 黃建國 DNF, 張大偉 DNS, 劉志明 DNS
    expect(valid.length).toBe(parsed.length - 4);

    // 驗證跨行風速解析
    const lin100Final = valid.find(
      (r) => r.athleteName === '林小芳' && r.event === '100m' && r.round === '決賽'
    );
    expect(lin100Final).toMatchObject({
      sex: 'female',
      markRaw: '13.05',
      markValue: 13.05,
      wind: -1.0,
    });

    const wu110H = valid.find((r) => r.athleteName === '吳家豪' && r.event === '110mH');
    expect(wu110H).toMatchObject({
      sex: 'male',
      markRaw: '16.80',
      wind: -0.8,
    });

    // 驗證接力（跨 4 行隊員）
    const relays = valid.filter((r) => r.isRelay);
    expect(relays).toHaveLength(2);
    const girl4x100 = relays.find((r) => r.sex === 'female' && r.event === '4x100m接力');
    expect(girl4x100.markRaw).toBe('52.10');
    expect(girl4x100.relayMembers).toEqual(['林小芳', '李小華', '王小玲', '陳小美']);
    expect(girl4x100.notes).toBe('接力隊員：林小芳、李小華、王小玲、陳小美');

    const boy4x400 = relays.find((r) => r.sex === 'male' && r.event === '4x400m接力');
    expect(boy4x400.markRaw).toBe('3:50.10');
    expect(boy4x400.relayMembers).toEqual(['張大偉', '劉志明', '黃建國', '吳家豪']);

    // 驗證選手配對統計
    const matched = matchParsedResultsToAthletes(parsed, [
      { id: 'ath-lin', name: '林小芳', sex: 'female' },
    ]);
    expect(matched.validCount).toBe(valid.length);
    expect(matched.skippedCount).toBe(4);
    expect(matched.matchedValidCount).toBe(3); // 林小芳: 100預, 100決, 4x100 第一棒
    expect(matched.missingAthletes.length).toBeGreaterThan(5);
  });
});
