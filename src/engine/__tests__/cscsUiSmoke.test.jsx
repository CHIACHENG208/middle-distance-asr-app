import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import TrainingStandardsGuide from '../../features/standards/TrainingStandardsGuide';
import StrengthPrescriptionGuide from '../../features/technical/StrengthPrescriptionGuide';
import RmConversionTableTab from '../../features/technical/RmConversionTableTab';
import TestDayPlanner from '../../components/testing/TestDayPlanner';
import StrengthBlockEditor from '../../features/workouts/editors/StrengthBlockEditor';

const AI_WORDS = ['賦能', '無縫', '一站式', '全方位', '沉浸式', '助力', '打造', '智能', '智慧化', '黑箱', '閉環', '極致', '完美'];

describe('CSCS 規範畫面', () => {
  it('規範頁、重訓處方、測驗日都能畫出來，並標示出處', () => {
    const html = [
      renderToString(<TrainingStandardsGuide />),
      renderToString(<StrengthPrescriptionGuide base1Rm="60" plateStep={2.5} />),
      renderToString(<RmConversionTableTab currentAthlete={null} onSaveBenchmark={() => {}} />),
      renderToString(<TestDayPlanner />),
    ].join('');
    expect(html).toContain('CSCS 第四版');
    expect(html).toContain('出處');
    expect(html).toContain('最大肌力');
    expect(html).toContain('52.5–60 kg'); // 60kg × 85–100%：下限往上取到 2.5kg
    AI_WORDS.forEach((w) => expect(html).not.toContain(w));
  });

  it('重訓編輯：選目標後顯示範圍、安全標籤與提醒來源', () => {
    const block = {
      id: 'b1',
      type: 'strength',
      goal: 'hypertrophy',
      items: [
        { id: 'a', name: '半蹲', sets: 4, repsValue: 5, measureMode: 'reps', loadMode: 'pct_1rm', loadValue: 90, restSec: 180 },
        { id: 'b', name: '懸垂上搏', sets: 3, repsValue: 5, measureMode: 'reps', loadMode: 'pct_1rm', loadValue: 60, restSec: 150 },
      ],
    };
    const html = renderToString(<StrengthBlockEditor block={block} onChange={() => {}} />);
    expect(html).toContain('套用到全部動作');
    expect(html).toContain('67–85%');
    expect(html).toContain('要護槓');
    expect(html).toContain('不要護槓');
    expect(html).toContain('教練規範（CSCS 第四版）');
    AI_WORDS.forEach((w) => expect(html).not.toContain(w));
  });
});
