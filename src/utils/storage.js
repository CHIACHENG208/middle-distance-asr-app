/** 後台設定、本機存檔、備份的總入口：只負責轉出，實作在 ./storage/ 底下 */
export {
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_VISIBLE_WORKOUT_COLUMNS,
  DEFAULT_APP_CONFIG,
} from './storage/appConfigDefaults';

export {
  normalizeExamWeeks,
  normalizeTeamCalendarEvents,
  normalizeAppConfig,
} from './storage/appConfigNormalize';

export { stripDemoDataFromAthlete } from './storage/demoData';

export { STORAGE_KEY, SCHEMA_VERSION, loadAppState, saveAppState } from './storage/appState';

export { validateBackupPayload, exportBackupJson } from './storage/backup';
