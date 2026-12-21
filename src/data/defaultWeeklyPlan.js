import { toNumberOrNull } from '../utils/nullableNumber';
import { resolvePlanWorkout, workoutPlanOf } from '../features/workouts/planBlocks';

export const DAYS_OF_WEEK = [
  { key: 'mon', label: '週一', short: '一' },
  { key: 'tue', label: '週二', short: '二' },
  { key: 'wed', label: '週三', short: '三' },
  { key: 'thu', label: '週四', short: '四' },
  { key: 'fri', label: '週五', short: '五' },
  { key: 'sat', label: '週六', short: '六' },
  { key: 'sun', label: '週日', short: '日' },
];

export const SESSION_LABEL_OPTIONS = ['全隊訓練', '晨練', '上午', '下午', '夜間'];

export const BLOCK_CATEGORIES = [
  // 每一類一個顏色（2026-12）：熱身橘、主課表紅、輔助綠、收操藍、肌力紫；accentClass 是卡片左側色條
  { id: 'warmup', label: '熱身', badgeClass: 'bg-sand-tint text-sand border-sand/35', accentClass: 'bg-sand' },
  { id: 'main', label: '主課表', badgeClass: 'bg-track-tint text-track border-track/35', accentClass: 'bg-track' },
  { id: 'aux', label: '輔助訓練', badgeClass: 'bg-turf-tint text-turf border-turf/35', accentClass: 'bg-turf' },
  { id: 'cooldown', label: '緩和收操', badgeClass: 'bg-sky-tint text-sky border-sky/35', accentClass: 'bg-sky' },
  { id: 'strength', label: '肌力體能', badgeClass: 'bg-grape-tint text-grape border-grape/35', accentClass: 'bg-grape' },
  { id: 'custom', label: '自訂分類', badgeClass: 'bg-subtle text-ink border-line', accentClass: 'bg-muted' },
];

export const CUSTOM_INTENSITY_OPTIONS = [
  { id: 'low', label: '低強度有氧 (Z1–Z2)', rpe: 3.0 },
  { id: 'moderate', label: '閾值／節奏 (Z3)', rpe: 6.0 },
  { id: 'high', label: '高強度專項／速度 (Z4+)', rpe: 8.2 },
  { id: 'strength', label: '肌力／技術輔助', rpe: 5.0 },
];

export const BLOCK_CUSTOM_PRESETS = {
  warmup: [
    {
      label: '標準熱身（慢跑 2km + 馬克操 + 漸速）',
      customTitle: '慢跑 2000m + 動態伸展 + 馬克操 ABC + 4×60m 漸速跑',
      distanceM: 2300,
      durationMin: 22,
      intensityType: 'low',
    },
    {
      label: '專項高強度熱身（慢跑 2.4km + 欄架啟動 + 漸速）',
      customTitle: '慢跑 2400m + 欄架關節活動 + 專項彈跳 + 4×80m 漸速跑',
      distanceM: 2800,
      durationMin: 28,
      intensityType: 'low',
    },
    {
      label: '晨練簡易熱身（慢跑 1.2km + 關節活動）',
      customTitle: '慢跑 1200m + 動態關節活動',
      distanceM: 1200,
      durationMin: 12,
      intensityType: 'low',
    },
  ],
  aux: [
    {
      label: '緩和慢跑 1.6km + 靜態伸展',
      customTitle: '草地緩和慢跑 1600m + 靜態伸展放鬆',
      distanceM: 1600,
      durationMin: 15,
      intensityType: 'low',
    },
    {
      label: '核心穩定與髖關節補強 20min',
      customTitle: '核心抗旋轉穩定 + 臀中肌／腿後等長補強 20 分鐘',
      distanceM: 0,
      durationMin: 20,
      intensityType: 'strength',
    },
    {
      label: '欄架靈活度 + 腳踝剛度訓練',
      customTitle: '欄架跨欄步靈活度 6 組 + 腳踝彈性跳 3×20 次',
      distanceM: 300,
      durationMin: 18,
      intensityType: 'strength',
    },
    {
      label: '下肢重訓 35min',
      customTitle: '六角槓硬舉／分腿蹲 4×5 + 小腿離心肌力',
      distanceM: 0,
      durationMin: 35,
      intensityType: 'strength',
    },
  ],
};

const DEFAULT_SLOT_LABELS_BY_COUNT = {
  1: ['下午'],
  2: ['晨練', '下午'],
  3: ['晨練', '上午', '下午'],
};

function uid(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function makeTrainingBlock(partial = {}) {
  const category = partial.category || 'main';
  const defaultMode = partial.mode || (category === 'main' ? 'workout' : 'custom');
  return {
    id: partial.id || uid('blk'),
    category,
    customCategoryLabel: partial.customCategoryLabel || '',
    mode: defaultMode, // 'workout' | 'custom'
    workoutId: partial.workoutId ?? null,
    readiness: partial.readiness || 'normal',
    customTitle: partial.customTitle || '',
    distanceM: Number.isFinite(Number(partial.distanceM)) ? Number(partial.distanceM) : 0,
    durationMin: Number.isFinite(Number(partial.durationMin)) ? Number(partial.durationMin) : 15,
    intensityType: partial.intensityType || (category === 'strength' ? 'strength' : 'low'),
    note: partial.note || '',
    run: partial.run && typeof partial.run === 'object' ? partial.run : null, // 自訂文字另外設定的跑步內容
    // 自由組合：直接放在這份週課表裡的積木（跑步、肌力、跳躍、技術、核心）
    content: Array.isArray(partial.content) && partial.content.length ? partial.content : null,
    insight: partial.insight || null, // 組合內容的判讀結果
    plan: partial.plan || null, // 系統排出時的份數；教練改過內容就清掉
    plannedReps: toNumberOrNull(partial.plannedReps), // null = 用課表的趟數
    expectedRpe: toNumberOrNull(partial.expectedRpe), // null = 用課表的預期強度
  };
}

/** 這一段課的分類設定（顏色、名稱）；找不到就用自訂分類 */
export function getBlockCategory(block) {
  return BLOCK_CATEGORIES.find((c) => c.id === block?.category) || BLOCK_CATEGORIES[BLOCK_CATEGORIES.length - 1];
}

export function getBlockCategoryLabel(block) {
  if (block.category === 'custom' && block.customCategoryLabel?.trim()) {
    return block.customCategoryLabel.trim();
  }
  const found = BLOCK_CATEGORIES.find((c) => c.id === block.category);
  return found ? found.label : '訓練項目';
}

export function makeSessionSlot(partial = {}, index = 0, totalCount = 1) {
  const defaultLabels = DEFAULT_SLOT_LABELS_BY_COUNT[totalCount] || ['下午'];
  const periodLabel = partial.periodLabel || defaultLabels[index] || `第 ${index + 1} 練`;

  let blocks = partial.blocks;
  if (!Array.isArray(blocks) || blocks.length === 0) {
    // 若由舊版單一 workoutId 升級
    if (partial.workoutId !== undefined) {
      blocks = [
        makeTrainingBlock({
          category: 'main',
          mode: 'workout',
          workoutId: partial.workoutId,
          readiness: partial.readiness || 'normal',
          note: partial.note || '',
        }),
      ];
    } else if (periodLabel === '晨練') {
      // 晨練預設簡潔：熱身 + 主課表
      blocks = [
        makeTrainingBlock({
          category: 'warmup',
          mode: 'custom',
          customTitle: '動態關節活動',
          distanceM: 400,
          durationMin: 8,
          intensityType: 'low',
        }),
        makeTrainingBlock({
          category: 'main',
          mode: 'workout',
          workoutId: null,
        }),
      ];
    } else {
      // 標準訓練預設分為：熱身、主課表、輔助訓練 三個部分（仍可自由新增更多）
      blocks = [
        makeTrainingBlock({
          category: 'warmup',
          mode: 'custom',
          customTitle: '慢跑 2000m + 馬克操 + 4×60m 漸速跑',
          distanceM: 2300,
          durationMin: 20,
          intensityType: 'low',
        }),
        makeTrainingBlock({
          category: 'main',
          mode: 'workout',
          workoutId: null,
        }),
        makeTrainingBlock({
          category: 'aux',
          mode: 'custom',
          customTitle: '緩和慢跑 1600m + 伸展放鬆',
          distanceM: 1600,
          durationMin: 15,
          intensityType: 'low',
        }),
      ];
    }
  }

  return {
    id: partial.id || uid('slot'),
    periodLabel,
    startTime: partial.startTime || '', // 沒填時依時段名稱推估
    lenMin: Number(partial.lenMin) || 60,
    auto: Boolean(partial.auto), // 系統排的；教練改過就變成 false，重排時不會動
    blocks: blocks.map((b) => makeTrainingBlock(b)),
  };
}

/**
 * 將舊版 weeklyPlan 自動正規化為新版多區塊（blocks）結構
 */
export function normalizeWeeklyPlan(plan) {
  if (!plan || !Array.isArray(plan.days) || plan.days.length !== 7) {
    return buildWeeklyTemplate('clean_empty');
  }
  return {
    ...plan,
    targetPhase: plan.targetPhase || 'SPP',
    days: DAYS_OF_WEEK.map((d, idx) => {
      const rawDay = plan.days[idx] || { dayKey: d.key, sessionCount: 0, sessions: [] };
      const count = Number(rawDay.sessionCount) || 0;
      if (count === 0) {
        return {
          dayKey: d.key,
          sessionCount: 0,
          restNote: rawDay.restNote || '',
          sessions: [],
          _savedSessions: Array.isArray(rawDay._savedSessions)
            ? rawDay._savedSessions.map((s, si) => makeSessionSlot(s, si, rawDay._savedSessions.length))
            : [],
        };
      }
      const rawSessions = Array.isArray(rawDay.sessions) ? rawDay.sessions : [];
      const sessions = Array.from({ length: count }, (_, sIdx) =>
        makeSessionSlot(rawSessions[sIdx] || {}, sIdx, count)
      );
      return {
        dayKey: d.key,
        sessionCount: count,
        restNote: rawDay.restNote || '',
        sessions,
      };
    }),
  };
}

/**
 * 建立內建週課表範本（含熱身、主課表、輔助訓練與多內容示範）
 * @param {'spp_standard' | 'gpp_pyramidal' | 'comp_taper' | 'blank'} templateId
 */
export function buildWeeklyTemplate(templateId = 'clean_empty') {
  if (templateId === 'clean_empty') {
    return {
      title: '本週訓練課表',
      targetPhase: 'SPP',
      phaseNote: '',
      days: DAYS_OF_WEEK.map((d) => ({
        dayKey: d.key,
        sessionCount: 0,
        restNote: '尚未排課',
        sessions: [],
      })),
    };
  }

  if (templateId === 'blank') {
    return {
      title: '週訓練課表',
      targetPhase: 'SPP',
      phaseNote: '',
      days: DAYS_OF_WEEK.map((d) => ({
        dayKey: d.key,
        sessionCount: d.key === 'sun' ? 0 : 1,
        restNote: d.key === 'sun' ? '完全休息' : '',
        sessions:
          d.key === 'sun'
            ? []
            : [makeSessionSlot({ periodLabel: '下午' }, 0, 1)],
      })),
    };
  }

  if (templateId === 'gpp_pyramidal') {
    return {
      title: '一般準備期 (GPP) 有氧基礎週課表',
      targetPhase: 'GPP',
      phaseNote: '以閾值和基礎跑量為主，加一點短坡衝刺',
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
                    customTitle: '動態關節活動 + 慢跑 800m',
                    distanceM: 800,
                    durationMin: 10,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w14',
                    note: '草地執行，漸速跑不衝刺',
                  }),
                  makeTrainingBlock({
                    category: 'aux',
                    mode: 'custom',
                    customTitle: '核心穩定與髖部肌群 20min',
                    distanceM: 0,
                    durationMin: 20,
                    intensityType: 'strength',
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
        {
          dayKey: 'tue',
          sessionCount: 2,
          restNote: '',
          sessions: [
            makeSessionSlot(
              {
                periodLabel: '晨練',
                blocks: [
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w07',
                    readiness: 'fatigued',
                    note: '晨間輕鬆慢跑',
                  }),
                ],
              },
              0,
              2
            ),
            makeSessionSlot(
              {
                periodLabel: '下午',
                blocks: [
                  makeTrainingBlock({
                    category: 'warmup',
                    mode: 'custom',
                    customTitle: '慢跑 2000m + 馬克操 + 4×60m 漸速',
                    distanceM: 2250,
                    durationMin: 20,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w05',
                    note: 'RPE 控制在 6–7，組休嚴守 60 秒',
                  }),
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '緩和慢跑 1600m + 伸展',
                    distanceM: 1600,
                    durationMin: 15,
                  }),
                ],
              },
              1,
              2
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
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w07',
                    note: '心率低於 75% HRmax',
                  }),
                  makeTrainingBlock({
                    category: 'aux',
                    mode: 'custom',
                    customTitle: '欄架跨欄步靈活度 6 組',
                    distanceM: 200,
                    durationMin: 15,
                    intensityType: 'strength',
                  }),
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
                    customTitle: '慢跑 2400m + 動態伸展 + 漸速',
                    distanceM: 2600,
                    durationMin: 22,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w10',
                    note: '嚴守 10 秒內，慢走下坡完全恢復',
                  }),
                  makeTrainingBlock({
                    category: 'strength',
                    mode: 'custom',
                    customTitle: '下肢重訓 35min',
                    distanceM: 0,
                    durationMin: 35,
                    intensityType: 'strength',
                  }),
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '緩和慢跑 1200m',
                    distanceM: 1200,
                    durationMin: 10,
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
        {
          dayKey: 'fri',
          sessionCount: 0,
          restNote: '主動伸展與滾筒放鬆',
          sessions: [],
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
                  makeTrainingBlock({
                    category: 'warmup',
                    mode: 'custom',
                    customTitle: '慢跑 2000m + 馬克操 + 4×80m 漸速',
                    distanceM: 2320,
                    durationMin: 22,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w02',
                    note: '依個人跑距擺放角錐',
                  }),
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '緩和慢跑 1600m',
                    distanceM: 1600,
                    durationMin: 14,
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
        {
          dayKey: 'sun',
          sessionCount: 1,
          restNote: '',
          sessions: [
            makeSessionSlot(
              {
                periodLabel: '晨練',
                blocks: [
                  makeTrainingBlock({
                    category: 'warmup',
                    mode: 'custom',
                    customTitle: '慢跑 1600m 暖身',
                    distanceM: 1600,
                    durationMin: 12,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w06',
                    note: '配速穩定，末段不衝刺',
                  }),
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '緩和慢跑 1200m + 伸展',
                    distanceM: 1200,
                    durationMin: 12,
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
      ],
    };
  }

  if (templateId === 'comp_taper') {
    return {
      title: '比賽期 (Comp) 賽前減量週',
      targetPhase: 'COMP',
      phaseNote: '總跑量減 40–50%，保留比賽配速（週日比賽）',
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
                    customTitle: '慢跑 1600m + 馬克操 + 漸速',
                    distanceM: 1800,
                    durationMin: 18,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w08',
                    readiness: 'fatigued',
                    note: '低量極速喚醒，組間休滿 5 分鐘',
                  }),
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '緩和慢跑 1200m',
                    distanceM: 1200,
                    durationMin: 10,
                  }),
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
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w07',
                    readiness: 'fatigued',
                    note: '輕鬆慢跑排酸',
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
        {
          dayKey: 'wed',
          sessionCount: 0,
          restNote: '完全休息／物理治療放鬆',
          sessions: [],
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
                    customTitle: '動態伸展 + 馬克操',
                    distanceM: 400,
                    durationMin: 12,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w15',
                    note: '準確對錶，保留餘裕',
                  }),
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '緩和慢跑 800m',
                    distanceM: 800,
                    durationMin: 8,
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
        {
          dayKey: 'fri',
          sessionCount: 0,
          restNote: '休息日（補充碳水化合物與睡眠）',
          sessions: [],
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
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w22',
                    note: '賽前一天輕快跑，不要跑到痠',
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
        {
          dayKey: 'sun',
          sessionCount: 1,
          restNote: '',
          sessions: [
            makeSessionSlot(
              {
                periodLabel: '全隊訓練',
                blocks: [
                  makeTrainingBlock({
                    category: 'warmup',
                    mode: 'custom',
                    customTitle: '賽前專項檢錄熱身 2400m + 漸速',
                    distanceM: 2600,
                    durationMin: 30,
                  }),
                  makeTrainingBlock({
                    category: 'main',
                    mode: 'workout',
                    workoutId: 'w20',
                    note: '目標賽事／專項測驗',
                  }),
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '賽後緩和慢跑 1600m',
                    distanceM: 1600,
                    durationMin: 15,
                  }),
                ],
              },
              0,
              1
            ),
          ],
        },
      ],
    };
  }

  // 預設：SPP 專項準備期標準週（展示熱身＋主課表＋輔助訓練多內容架構）
  return {
    title: '專項準備期 (SPP) 標準週課表',
    targetPhase: 'SPP',
    phaseNote: '主課隔 48 小時，有氧上限和速度耐力都練到',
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
                  customTitle: '動態關節活動',
                  distanceM: 400,
                  durationMin: 10,
                }),
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w14',
                  note: '漸速跑維持步態放鬆',
                }),
                makeTrainingBlock({
                  category: 'aux',
                  mode: 'custom',
                  customTitle: '核心穩定與髖部補強 20min',
                  distanceM: 0,
                  durationMin: 20,
                  intensityType: 'strength',
                }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'tue',
        sessionCount: 2,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '晨練',
              blocks: [
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w07',
                  readiness: 'fatigued',
                  note: '晨間輕鬆慢跑喚醒',
                }),
              ],
            },
            0,
            2
          ),
          makeSessionSlot(
            {
              periodLabel: '下午',
              blocks: [
                makeTrainingBlock({
                  category: 'warmup',
                  mode: 'custom',
                  customTitle: '慢跑 2000m + 馬克操 + 4×60m 漸速',
                  distanceM: 2240,
                  durationMin: 20,
                }),
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w01',
                  note: '控制第 1 趟配速，組休維持慢跑',
                }),
                makeTrainingBlock({
                  category: 'aux',
                  mode: 'custom',
                  customTitle: '欄架靈活度 6 組',
                  distanceM: 200,
                  durationMin: 12,
                  intensityType: 'strength',
                }),
                makeTrainingBlock({
                  category: 'cooldown',
                  mode: 'custom',
                  customTitle: '緩和慢跑 1600m + 伸展',
                  distanceM: 1600,
                  durationMin: 15,
                }),
              ],
            },
            1,
            2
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
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w07',
                  note: '草地或軟質路面輕鬆跑',
                }),
                makeTrainingBlock({
                  category: 'aux',
                  mode: 'custom',
                  customTitle: '滾筒放鬆與靜態伸展 15min',
                  distanceM: 0,
                  durationMin: 15,
                  intensityType: 'low',
                }),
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
                  customTitle: '慢跑 2000m + 馬克操 + 4×80m 漸速',
                  distanceM: 2320,
                  durationMin: 22,
                }),
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w02',
                  note: '依個人跑距擺放角錐，哨音控制',
                }),
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w09',
                  readiness: 'fatigued',
                  note: '主課前或後進行技術步頻維持',
                }),
                makeTrainingBlock({
                  category: 'cooldown',
                  mode: 'custom',
                  customTitle: '緩和慢跑 1600m',
                  distanceM: 1600,
                  durationMin: 14,
                }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'fri',
        sessionCount: 0,
        restNote: '完全休息（準備週六專項高強度課）',
        sessions: [],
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
                makeTrainingBlock({
                  category: 'warmup',
                  mode: 'custom',
                  customTitle: '專項熱身：慢跑 2400m + 欄架活動 + 4×80m 漸速',
                  distanceM: 2800,
                  durationMin: 28,
                }),
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w11',
                  note: '穿釘鞋執行，組間休滿 6–8 分鐘',
                }),
                makeTrainingBlock({
                  category: 'strength',
                  mode: 'custom',
                  customTitle: '下肢肌力維持 25min',
                  distanceM: 0,
                  durationMin: 25,
                  intensityType: 'strength',
                }),
                makeTrainingBlock({
                  category: 'cooldown',
                  mode: 'custom',
                  customTitle: '草地緩和慢跑 2000m',
                  distanceM: 2000,
                  durationMin: 18,
                }),
              ],
            },
            0,
            1
          ),
        ],
      },
      {
        dayKey: 'sun',
        sessionCount: 1,
        restNote: '',
        sessions: [
          makeSessionSlot(
            {
              periodLabel: '晨練',
              blocks: [
                makeTrainingBlock({
                  category: 'warmup',
                  mode: 'custom',
                  customTitle: '慢跑 1600m 暖身',
                  distanceM: 1600,
                  durationMin: 12,
                }),
                makeTrainingBlock({
                  category: 'main',
                  mode: 'workout',
                  workoutId: 'w05',
                  note: '穩定閾值巡航，RPE 不超過 7',
                }),
                makeTrainingBlock({
                  category: 'cooldown',
                  mode: 'custom',
                  customTitle: '緩和慢跑 1200m + 伸展',
                  distanceM: 1200,
                  durationMin: 12,
                }),
              ],
            },
            0,
            1
          ),
        ],
      },
    ],
  };
}

/**
 * 預設歷週紀錄（預設清空系統示範週紀錄，僅保存教練實際封存之歷週課表）
 */
export function buildDefaultWeeklyHistory() {
  return [];
}

/**
 * 切換單日訓練次數（0 = 休息, 1 = 單練, 2 = 兩練, 3 = 三練）
 * 保留既有已設定之訓練區塊
 */
export function updateDaySessionCount(dayPlan, nextCount) {
  const count = Math.max(0, Math.min(3, Number(nextCount) || 0));
  if (count === 0) {
    return {
      ...dayPlan,
      sessionCount: 0,
      restNote: dayPlan.restNote || '休息恢復',
      _savedSessions: dayPlan.sessions?.length ? dayPlan.sessions : dayPlan._savedSessions || [],
      sessions: [],
    };
  }

  const source =
    dayPlan.sessions && dayPlan.sessions.length > 0
      ? dayPlan.sessions
      : dayPlan._savedSessions || [];

  const defaultLabels = DEFAULT_SLOT_LABELS_BY_COUNT[count] || ['下午'];
  const nextSessions = Array.from({ length: count }, (_, idx) => {
    const existing = source[idx];
    if (existing) {
      return makeSessionSlot(existing, idx, count);
    }
    return makeSessionSlot({ periodLabel: defaultLabels[idx] }, idx, count);
  });

  return {
    ...dayPlan,
    sessionCount: count,
    sessions: nextSessions,
  };
}

const DAY_HOURS = 24;
const HIGH_LOAD_RISKS = new Set(['high_cns', 'high_lactate', 'high_metabolic']);

/**
 * 分析一週排課結構統計與連續高強度提醒
 */
export function analyzeWeeklyPlan(rawWeeklyPlan, workouts) {
  const weeklyPlan = normalizeWeeklyPlan(rawWeeklyPlan);
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));

  let trainingDays = 0;
  let restDays = 0;
  let totalSessions = 0;
  let totalBlocks = 0;
  let assignedWorkoutBlocks = 0;

  const goalCounts = {
    vo2max: 0,
    threshold: 0,
    speed: 0,
    specific: 0,
    recovery: 0,
  };

  const hardDays = []; // { idx, hours, name }：當天最需要恢復的那一堂

  weeklyPlan.days.forEach((d, idx) => {
    if (d.sessionCount === 0) {
      restDays += 1;
      return;
    }
    trainingDays += 1;
    totalSessions += d.sessionCount;

    let hardest = null;
    const markHard = (hours, name) => {
      if (!hardest || hours > hardest.hours) hardest = { idx, hours, name };
    };
    d.sessions.forEach((s) => {
      (s.blocks || []).forEach((blk) => {
        totalBlocks += 1;
        const w = resolvePlanWorkout(blk, workoutMap);
        if (w || blk.mode === 'workout') {
          if (w) {
            assignedWorkoutBlocks += 1;
            goalCounts[w.goal] = (goalCounts[w.goal] || 0) + 1;
            const hours = workoutPlanOf(w)?.nextHardHours ?? 48;
            if (HIGH_LOAD_RISKS.has(w.fatigueRisk)) markHard(Math.max(48, hours), w.name);
          }
        } else if (blk.mode === 'custom' && blk.intensityType === 'high') {
          markHard(48, blk.customTitle?.trim() || '高強度項目');
        }
      });
    });
    if (hardest) hardDays.push(hardest);
  });

  const warnings = [];
  hardDays.slice(1).forEach((next, i) => {
    const prev = hardDays[i];
    const gap = (next.idx - prev.idx) * DAY_HOURS;
    if (gap < prev.hours) {
      warnings.push(
        `${DAYS_OF_WEEK[prev.idx].label}「${prev.name}」建議間隔 ${prev.hours} 小時，但${DAYS_OF_WEEK[next.idx].label}（約 ${gap} 小時後）又排高強度課表，建議間隔至少 ${prev.hours} 小時或穿插恢復課表。`
      );
    }
  });

  return {
    trainingDays,
    restDays,
    totalSessions,
    totalBlocks,
    assignedSessions: assignedWorkoutBlocks,
    goalCounts,
    warnings,
  };
}
