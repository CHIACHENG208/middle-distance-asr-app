import { makeSessionSlot, makeTrainingBlock } from './defaultWeeklyPlan';

/**
 * 跳部／爆發肌力與專項技術標準週課表範本（使用 J01–J16 標準課表）
 */
export function buildJumpWeeklyTemplate() {
  return {
    title: '跳部・爆發肌力與專項技術週課表',
    targetPhase: 'SPP',
    phaseNote: '週一／週四安排高強度重訓與複合活化，週二／週五專項助跑與欄架控制，週三主動恢復',
    days: [
      {
        dayKey: 'mon',
        sessionCount: 1,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '下午',
              blocks: [
                makeTrainingBlock({
                  category: 'warmup',
                  mode: 'custom',
                  customTitle: '動態熱身 + 欄架髖部活動度 + 短距離漸速',
                  distanceM: 600,
                  durationMin: 20,
                  intensityType: 'low',
                }),
                makeTrainingBlock({ category: 'main', mode: 'workout', workoutId: 'j01' }),
                makeTrainingBlock({ category: 'aux', mode: 'workout', workoutId: 'j09' }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'tue',
        sessionCount: 1,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '下午',
              blocks: [
                makeTrainingBlock({
                  category: 'warmup',
                  mode: 'custom',
                  customTitle: '動態熱身 + 足踝剛性彈跳啟動',
                  distanceM: 500,
                  durationMin: 18,
                  intensityType: 'low',
                }),
                makeTrainingBlock({ category: 'main', mode: 'workout', workoutId: 'j13' }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'wed',
        sessionCount: 1,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '下午',
              blocks: [
                makeTrainingBlock({ category: 'main', mode: 'workout', workoutId: 'j11' }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'thu',
        sessionCount: 1,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '下午',
              blocks: [
                makeTrainingBlock({
                  category: 'warmup',
                  mode: 'custom',
                  customTitle: '動態熱身 + 圓盤啟動',
                  distanceM: 600,
                  durationMin: 18,
                  intensityType: 'low',
                }),
                makeTrainingBlock({ category: 'main', mode: 'workout', workoutId: 'j03' }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'fri',
        sessionCount: 1,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '下午',
              blocks: [
                makeTrainingBlock({ category: 'main', mode: 'workout', workoutId: 'j14' }),
                makeTrainingBlock({ category: 'aux', mode: 'workout', workoutId: 'j08' }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'sat',
        sessionCount: 1,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '上午',
              blocks: [
                makeTrainingBlock({ category: 'main', mode: 'workout', workoutId: 'j16' }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'sun',
        sessionCount: 0,
        restNote: '完全休息與放鬆恢復',
        sessions: [],
      },
    ],
  };
}
