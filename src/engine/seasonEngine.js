/** 賽季、比賽日、成績的計算入口，只轉出；實作依主題放在 season/ */
export { MACRO_PHASE_SPECS, getCurrentWeekMacroPhase, buildSeasonMacrocycle } from './season/macrocycle';
export { DEFAULT_RACE_DAY_CUES, computeRaceDayTimeline } from './season/raceDay';
export { isFieldDistanceEvent, isCombinedPointsEvent, isHigherBetterEvent, isWindAffectedEvent, parseAthleticMark, formatAthleticMark, normalizeEventKey } from './season/marks';
export { checkMarkRange, markQuestion, markRangeOf } from './season/markRange';
export { evaluateAthleteResults } from './season/results';
export { DEFAULT_QUALIFYING_STANDARDS, evaluateQualifyingGap, buildTeamPbWall } from './season/standards';
