import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { JUMP_WORKOUTS } from '../../../data/jumpWorkouts';
import { plainWording } from '../../../data/workoutWording';
import V2BlockCardList from '../components/V2BlockCardList';
import { hasOwnDose, isAsWritten, readDoseLine } from '../../../domain/workouts/legacyDose';
import { normalizeWorkoutToV2, restTextOf } from '../../../domain/workouts/workoutAdapter';
import { parseStrengthLines } from '../../../domain/workouts/workoutTextParser';

const jump = (id) => normalizeWorkoutToV2(plainWording(JUMP_WORKOUTS.find((w) => w.id === id)));
const itemsOf = (id) => jump(id).blocks.flatMap((b) => b.items || []);
const textOf = (workout) => renderToStaticMarkup(<V2BlockCardList workout={workout} athlete={{ id: 'a1' }} />).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const legacy = (segments, structure = {}, name = '測試課表') => ({ id: 'custom-1', name, segments, structure });

describe('舊課表的組數和次數', () => {
  it('「組×次」不會前後顛倒，名稱不會被切斷', () => {
    const items = itemsOf('j03');
    expect(items[0]).toMatchObject({ name: '半蹲', sets: 4, repsValue: 8, loadMode: 'pct_1rm', loadValue: 67, cue: '坐椅子控制深度' });
    expect(items.find((x) => x.name === '分腿蹲跳')).toMatchObject({ sets: 4, repsValue: 12 });
    expect(items.find((x) => x.name === '懸垂躬身擺腿')).toMatchObject({ sets: 3, repsValue: 6, measureMode: 'per_side' });
    expect(itemsOf('j02')[0]).toMatchObject({ name: '1/4 蹲', sets: 3, repsValue: 8, loadValue: 80 });
  });

  it('所有 J 系列：拆得開的每一行，組數次數都和原文一致', () => {
    for (const w of JUMP_WORKOUTS) for (const line of w.segments.flatMap((s) => s.exercises || [])) {
      const d = readDoseLine(line);
      if (d) expect(line).toMatch(new RegExp(`${d.sets}(–\\d+)?×${d.reps}`));
    }
  });

  it('一行寫好幾個動作時照原文，不補上預設的組數', () => {
    const line = itemsOf('j13').find((x) => x.name.startsWith('走欄'));
    expect(isAsWritten(line)).toBe(true);
    expect(isAsWritten({ ...line, sets: line.sets + 1 })).toBe(false);
    const text = textOf(jump('j13'));
    expect(text).toContain('走欄：5×8h');
    expect(text).not.toContain('5 組 × 8 趟');
    expect(textOf(jump('j07'))).not.toContain('13 趟');
  });

  it('範圍、秒數、每邊都讀得到；看不懂就不猜', () => {
    expect(readDoseLine('啞鈴肩推：3–4×8–12')).toMatchObject({ sets: 3, reps: 8, repsText: '8–12', note: '3–4 組' });
    expect(readDoseLine('踮腳半蹲推牆等長：4×20sec')).toMatchObject({ sets: 4, reps: 20, unit: 'seconds' });
    expect(readDoseLine('小欄架單腳跳：6×12h')).toBeNull();
    expect(readDoseLine('全蹲、背肌、高拉')).toBeNull();
    expect(hasOwnDose('全蹲、背肌、高拉')).toBe(false);
  });

  it('休息照原文：有寫的讀出來，沒寫的不顯示預設 2 分', () => {
    expect(readDoseLine('單腳藥球支撐：4×20 (休 ~3min)')).toMatchObject({ restSec: 180, note: '' });
    expect(readDoseLine('藥球大弓背：4×6 (3kg，休 3min)')).toMatchObject({ restSec: 180, note: '3kg' });
    const text = textOf(jump('j01'));
    expect(text).not.toContain('休 2 分');
    expect(text).toContain('主項組間休 3–4 分鐘');
    expect(textOf(jump('j13'))).not.toContain('起跳 300 次');
  });

  it('13 站循環拆成 13 站', () => {
    expect(jump('j09').blocks[0].items).toHaveLength(13);
    expect(jump('j09').blocks[0].items[1].name).toBe('推髖交換腿');
    expect(textOf(jump('j09'))).not.toContain('休 15 秒');
  });

  it('跑步的內容和休息照原文，不顯示預設秒數', () => {
    const w = jump('j14');
    expect(restTextOf(w.blocks[0])).toBe(w.structure.restText);
    expect(textOf(w)).toContain('10m ACC - 30m SPRINT');
  });
});

describe('舊編輯器建的課表', () => {
  const blank = { mode: 'MAS', label: '區塊 2', lowPct: 0.9, highPct: 0.95, unitVal: 200, unitType: 'dist', exercises: [] };
  it('核心課後面的空白預設段不會變成 200m 跑步；有改過的就留著', () => {
    const core = { mode: 'CIRCUIT', label: '主課段', unitVal: 20, unitType: 'reps', exercises: ['仰臥捲腹'] };
    expect(normalizeWorkoutToV2(legacy([core, blank])).blocks.map((b) => b.type)).toEqual(['circuit']);
    expect(normalizeWorkoutToV2(legacy([core, { ...blank, unitVal: 300 }])).blocks).toHaveLength(2);
  });
  it('距離 0、單位「次」的徒手動作不會變成 400m', () => {
    const w = normalizeWorkoutToV2(legacy([{ ...blank, label: '主課段', unitVal: 0 }], { sets: 2, reps: 12, unitDesc: '次' }, '背肌'));
    expect(w.blocks[0]).toMatchObject({ type: 'moves', items: [{ name: '背肌', sets: 2, amount: 12 }] });
  });
});

describe('貼上文字與給選手的提醒', () => {
  it('「4×8」是 4 組 8 下，原本的寫法照舊', () => {
    expect(parseStrengthLines('半蹲 4x8 (67%)')[0]).toMatchObject({ name: '半蹲', sets: 4, repsValue: 8, loadValue: 67 });
    expect(parseStrengthLines('1/4 蹲：3×8')[0]).toMatchObject({ name: '1/4 蹲', sets: 3, repsValue: 8 });
    expect(parseStrengthLines('半蹲 8(67%) x4')[0]).toMatchObject({ sets: 4, repsValue: 8 });
  });
  it('重訓、跳躍、跑步的提醒選手看得到', () => {
    const w = { schemaVersion: 2, blocks: [
      { id: 'a', type: 'strength', title: '重訓', items: [{ id: '1', name: '弓步走', sets: 3, repsValue: 10, measureMode: 'per_side', loadMode: 'bodyweight', cue: '膝蓋對準腳尖' }] },
      { id: 'b', type: 'plyo', title: '跳', items: [{ id: '2', name: 'Pogo', sets: 3, value: 10, unit: 'reps', cue: '觸地短' }] },
      { id: 'c', type: 'run', title: '跑', unit: 'dist', distanceM: 100, sets: 2, reps: 5, repRestSec: 75, setRestSec: 0, intensityMode: 'PB_100m', lowPct: 60, highPct: 75, cue: '走回來' },
    ] };
    const text = textOf(w);
    for (const cue of ['膝蓋對準腳尖', '觸地短', '走回來', '組間不停']) expect(text).toContain(cue);
  });
});
