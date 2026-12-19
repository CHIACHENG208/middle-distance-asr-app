import { describe, expect, it } from 'vitest';
import { PRESET_TAIPEI_MEET_RESULTS_TEXT } from '../../../data/presetMeetResults';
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

  it('能完整解析北市中正盃／青年盃全份成績單（含跨行風速、四棒接力與略過 DQ/DNS/DNF）', () => {
    const parsed = parseMeetResultPaste(PRESET_TAIPEI_MEET_RESULTS_TEXT);
    // 總筆數：國女 46 筆 + 國男 47 筆 = 93 筆（含 4 筆 DQ/DNF/DNS）
    expect(parsed.length).toBeGreaterThanOrEqual(90);

    const valid = parsed.filter((r) => r.status === 'valid');
    const skipped = parsed.filter((r) => r.status === 'skipped');
    expect(skipped).toHaveLength(4); // 高云臻 DQ, 石富鈞 DNF, 張庭睿 DNS, 范祺軒 DNS
    expect(valid.length).toBe(parsed.length - 4);

    // 驗證跨行風速解析
    const tseng100Final = valid.find(
      (r) => r.athleteName === '葉映彤' && r.event === '100m' && r.round === '決賽'
    );
    expect(tseng100Final).toMatchObject({
      sex: 'female',
      markRaw: '12.59',
      markValue: 12.59,
      wind: -1.0,
    });

    const chang110H = valid.find(
      (r) => r.athleteName === '簡明哲' && r.event === '110mH'
    );
    expect(chang110H).toMatchObject({
      sex: 'male',
      markRaw: '14.74',
      wind: -0.8,
    });

    // 驗證四組接力（跨 4 行隊員）
    const relays = valid.filter((r) => r.isRelay);
    expect(relays).toHaveLength(4);
    const girl4x100 = relays.find((r) => r.sex === 'female' && r.event === '4x100m接力');
    expect(girl4x100.markRaw).toBe('50.05');
    expect(girl4x100.relayMembers).toEqual(['謝沛涵', '葉映彤', '潘惟恩', '高云臻']);
    expect(girl4x100.notes).toBe('接力隊員：謝沛涵、葉映彤、潘惟恩、高云臻');

    const boy4x400 = relays.find((r) => r.sex === 'male' && r.event === '4x400m接力');
    expect(boy4x400.markRaw).toBe('3:37.89');
    expect(boy4x400.relayMembers).toEqual(['柯士軒', '馮宇翔', '廖宥廷', '連晏辰']);

    // 驗證選手配對統計
    const matched = matchParsedResultsToAthletes(parsed, [
      { id: 'ath-tseng', name: '葉映彤', sex: 'female' },
    ]);
    expect(matched.validCount).toBe(valid.length);
    expect(matched.skippedCount).toBe(4);
    expect(matched.matchedValidCount).toBe(5); // 葉映彤: 100預, 100決, 200預, 200決, 4x400第一棒
    expect(matched.missingAthletes.length).toBeGreaterThan(20);
  });
});
