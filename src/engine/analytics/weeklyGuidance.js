/** 下週開課表的建議 */

export const PHASE_TID_TARGETS = {
  GPP: {
    label: '一般準備期 (GPP 金字塔模型)',
    lowRange: [72, 82],
    modRange: [12, 20],
    highRange: [4, 10],
    desc: '低強度 Z1–Z2 佔 72–82%、閾值 Z3 佔 12–20%、速度與間歇 Z4+ 佔 4–10%',
  },
  SPP: {
    label: '專項準備期 (SPP 極化模型)',
    lowRange: [70, 80],
    modRange: [6, 15],
    highRange: [10, 20],
    desc: '低強度 Z1–Z2 佔 70–80%、閾值 Z3 佔 6–15%、VO2max 與專項無氧 Z4+ 佔 10–20%',
  },
  COMP: {
    label: '比賽期 (Comp 減量維持模型)',
    lowRange: [72, 84],
    modRange: [0, 10],
    highRange: [10, 20],
    desc: '總跑量下修，低強度恢復佔 72–84%、減少閾值累積、保留 10–20% 專項速度刺激',
  },
};

/**
 * 依據當週跑量結構、強度比重與前期週紀錄，產出「下次開立課表之量化依據」
 */
export function generateNextWeekGuidance(currentAnalytics, targetPhase = 'SPP', previousAnalytics = null) {
  const target = PHASE_TID_TARGETS[targetPhase] || PHASE_TID_TARGETS.SPP;
  const {
    tidPct,
    totalDistKm,
    totalLoadAu,
    monotony,
    systemStats,
    athlete,
    metrics,
    partDistKm,
    highCnsDays = 0,
    groupId = 'distance',
  } = currentAnalytics;

  const items = [];
  const isStrengthOrSpeed = groupId === 'jumps' || groupId === 'sprint';

  if (totalDistKm === 0 && totalLoadAu === 0) {
    return [
      {
        level: 'warn',
        category: '還沒排課',
        title: '這週還沒有課表',
        detail: '先排好這週的課，這裡就會算輕重比例和下週怎麼調。',
      },
    ];
  }

  if (isStrengthOrSpeed) {
    if (highCnsDays >= 4) {
      items.push({
        level: 'warn',
        category: '高強度天數',
        title: `這週重的課有 ${highCnsDays} 天，建議 2–3 天，中間隔 48 小時`,
        detail: '爆發力重訓、跳深和全速衝刺連著排，腿會恢復不過來；中間穿插 1–2 天欄架活動度或核心。',
      });
    } else if (highCnsDays >= 2) {
      items.push({
        level: 'good',
        category: '高強度天數',
        title: `這週重的課有 ${highCnsDays} 天，剛好`,
        detail: '重的日子和輕的日子有錯開，這樣安排很好。',
      });
    } else {
      items.push({
        level: 'info',
        category: '爆發力的課',
        title: `這週重的課只有 ${highCnsDays} 天`,
        detail: '如果不是賽前減量週，下週可以排 2 天重訓（J01 / J03）或腳踝彈跳（J12）。',
      });
    }
    if (previousAnalytics && previousAnalytics.totalLoadAu > 0) {
      const loadDeltaPct = ((totalLoadAu - previousAnalytics.totalLoadAu) / previousAnalytics.totalLoadAu) * 100;
      items.push({
        level: loadDeltaPct > 18 ? 'warn' : 'good',
        category: '和上週負荷比',
        title: `這週負荷 ${totalLoadAu}，比上週 ${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`,
        detail: loadDeltaPct > 18
          ? '總負荷比上週多 18% 以上，下週維持或減 10%，讓肌腱和關節適應。'
          : '負荷增加得平穩，下週可以照計畫加重量或技術難度。',
      });
    }
    if (monotony > 2.0) {
      items.push({
        level: 'warn',
        category: '輕重安排',
        title: '每天都差不多重',
        detail: '重的日子要夠重，輕的日子要夠輕，差距再拉開一點。',
      });
    }
    return items;
  }

  // 1. 週跑量增加幅度檢核（與前一週比對）
  if (previousAnalytics && previousAnalytics.totalDistKm > 0) {
    const volDeltaPct =
      ((totalDistKm - previousAnalytics.totalDistKm) / previousAnalytics.totalDistKm) * 100;
    const loadDeltaPct =
      previousAnalytics.totalLoadAu > 0
        ? ((totalLoadAu - previousAnalytics.totalLoadAu) / previousAnalytics.totalLoadAu) * 100
        : 0;

    if (targetPhase !== 'COMP' && volDeltaPct > 15) {
      items.push({
        level: 'warn',
        category: '跑量增加幅度',
        title: `跑量比上週多 ${volDeltaPct.toFixed(1)}%，負荷 ${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`,
        detail:
          '這週多了 15% 以上。下週跑量維持不變，或減 10–15% 當恢復週，不要連續加量。',
      });
    } else if (targetPhase === 'COMP' && volDeltaPct > -15) {
      items.push({
        level: 'info',
        category: '賽前減量',
        title: `比賽期的跑量比上週 ${volDeltaPct >= 0 ? '+' : ''}${volDeltaPct.toFixed(1)}%`,
        detail:
          '重要比賽前，總跑量比最高的時候減 35–50%，但保留幾趟短的比賽配速。',
      });
    } else {
      items.push({
        level: 'good',
        category: '和前幾週比',
        title: `跑量比上週 ${volDeltaPct >= 0 ? '+' : ''}${volDeltaPct.toFixed(1)}%，負荷 ${loadDeltaPct >= 0 ? '+' : ''}${loadDeltaPct.toFixed(1)}%`,
        detail: '跑量增加得穩定，下週照計畫走（最多加 10%）。',
      });
    }
  }

  // 2. 低強度有氧基底（Z1–Z2）比重檢核
  if (tidPct.low < target.lowRange[0]) {
    items.push({
      level: 'warn',
      category: '輕鬆跑太少',
      title: `輕鬆跑只占 ${tidPct.low}%，這個階段大約要 ${target.lowRange[0]}–${target.lowRange[1]}%`,
      detail: `重的課排得比較密，熱身只有 ${partDistKm.warmup} km。下週主課前後各慢跑 1.6–2.4 km，或把 1 堂重的課換成恢復跑（#07）。`,
    });
  } else if (tidPct.low > target.lowRange[1] && targetPhase !== 'COMP') {
    items.push({
      level: 'info',
      category: '輕鬆跑偏多',
      title: `輕鬆跑占 ${tidPct.low}%，這個階段大約到 ${target.lowRange[1]}% 就好`,
      detail:
        targetPhase === 'GPP'
          ? '有氧夠了；下週可以加 1 堂閾值跑（#05 或 #16）。'
          : '下週可以加 1 堂間歇（#01 或 #02），或比賽配速的課（#11 或 #12）。',
    });
  } else {
    items.push({
      level: 'good',
      category: '輕重比例',
      title: `輕鬆跑占 ${tidPct.low}%，剛好`,
      detail: '照這樣排。',
    });
  }

  // 3. 目標週期核心刺激檢核（Z3 閾值 vs Z4+ 高強度）
  if (targetPhase === 'GPP' && tidPct.moderate < target.modRange[0]) {
    items.push({
      level: 'info',
      category: '閾值跑',
      title: `閾值跑占 ${tidPct.moderate}%，準備期大約要 ${target.modRange[0]}–${target.modRange[1]}%`,
      detail:
        '這個階段先把閾值練起來。下週可以排 6×1000m（#05）、20 分鐘節奏跑（#06）或挪威式閾值（#16）。',
    });
  } else if (targetPhase === 'SPP' && tidPct.high < target.highRange[0]) {
    items.push({
      level: 'info',
      category: '高強度偏少',
      title: `高強度跑占 ${tidPct.high}%，這個階段大約要 ${target.highRange[0]}–${target.highRange[1]}%`,
      detail: `他的主項是 ${athlete.mainEvent}，下週可以排 1 堂間歇，加 1 堂比賽配速的課（例如 ${
        athlete.mainEvent === '800m' ? '3×300m #11 或 200m+200m #13' : '5×400m #12 或 4×1200m #18'
      }）。`,
    });
  } else if (tidPct.high > target.highRange[1] + 4) {
    items.push({
      level: 'warn',
      category: '高強度太多',
      title: `高強度跑占 ${tidPct.high}%，超過這個階段的 ${target.highRange[1]}%`,
      detail:
        '連兩週這樣會太累。下週少 1 堂很痠的課，改成閾值跑或恢復跑。',
    });
  }

  // 4. 選手個人化輪廓與最高速度（MSS）刺激檢核
  if (systemStats.speed.count === 0) {
    items.push({
      level: 'info',
      category: '全速跑',
      title: '這週沒有全速跑',
      detail:
        metrics.effectiveProfile === 'endurance'
          ? `${athlete.name} 是耐力型，整年都要練一點全速跑。下週加 4×40m Flying Run（#08）或陡坡衝刺（#10）。`
          : '下週找腿輕鬆的一天，加 1 次 Flying Run（#08）或 Wicket Run（#09）。',
    });
  }

  // 5. 負荷單調性（Hard-Easy 輕重安排）
  if (monotony > 2.0) {
    items.push({
      level: 'warn',
      category: '輕重安排',
      title: '每天都差不多重',
      detail:
        '這樣沒有真的休息到。下週重的日子練重一點，輕的日子練輕一點。',
    });
  }

  return items;
}
