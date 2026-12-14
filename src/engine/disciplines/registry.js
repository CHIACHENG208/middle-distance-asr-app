/**
 * 全田徑組別外掛註冊表 (v3.0)
 * 依 athlete.groupId 動態派發至中長跑、短跑、跳部與肌力引擎
 */
import { distanceDiscipline } from './distance';
import { jumpsDiscipline } from './jumps';
import { sprintDiscipline } from './sprint';
import { strengthDiscipline } from './strength';

export const NON_PACE_MODES = ['RM', 'PLYO', 'CIRCUIT', 'TECH'];

export const DISCIPLINE_REGISTRY = {
  distance: distanceDiscipline,
  jumps: jumpsDiscipline,
  sprint: sprintDiscipline,
};

export const SUPPORT_ENGINES = {
  strength: strengthDiscipline,
};

/**
 * 依組別代碼取得對應專項外掛模組（支援 strength 輔助模組；未知自訂組別回退至中長跑預設但放寬 800/1500m 必填限制）
 */
export function getDiscipline(groupId = 'distance') {
  if (DISCIPLINE_REGISTRY[groupId]) {
    return DISCIPLINE_REGISTRY[groupId];
  }
  if (SUPPORT_ENGINES[groupId]) {
    return SUPPORT_ENGINES[groupId];
  }
  return {
    ...distanceDiscipline,
    id: groupId || 'custom',
    label: '專項組',
    requiresDistanceTargets: false,
  };
}

export function listDisciplines() {
  return Object.values(DISCIPLINE_REGISTRY);
}

/**
 * 依課表區段模式與選手組別委派至正確的負荷換算模組
 */
export function computeDisciplineSegment(metrics, segment, athlete = null) {
  if (NON_PACE_MODES.includes(segment?.mode)) {
    return jumpsDiscipline.computeSegmentTarget(metrics, segment, athlete);
  }
  const disc = getDiscipline(athlete?.groupId || 'distance');
  if (disc.id === 'sprint') {
    return sprintDiscipline.computeSegmentTarget(metrics, segment, athlete);
  }
  return distanceDiscipline.computeSegmentTarget(metrics, segment, athlete);
}
