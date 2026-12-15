/**
 * 選手端資料隱私隔離器 (P0-4)
 * 學生登入狀態下僅保留本人完整生理與訓練紀錄，隊友資料僅保留登入選單所需的公開辨識欄位，
 * 徹底移除他人之 Garmin API Key、出生日期、傷病備註與歷史日誌。
 */

export function sanitizeAthletesForStudent(athletes = [], selfAthleteId = null) {
  if (!Array.isArray(athletes)) return [];
  return athletes.map((ath) => {
    if (selfAthleteId && ath.id === selfAthleteId) {
      // 本人亦移除前端無須曝光的明文 API Key（雲端由 athlete_secrets 保護）
      return { ...ath, intervalsApiKey: '' };
    }
    return {
      id: ath.id,
      name: ath.name,
      groupId: ath.groupId || 'distance',
      grade: ath.grade || '',
      classSeat: ath.classSeat || '',
      sex: ath.sex || 'male',
      mainEvent: ath.mainEvent || '',
      hasPin: Boolean(ath.hasPin),
      // 隊友的生理基準不公開；生理引擎會把 null 視為待測（S6）
      masMethod: '3000m',
      masValue: null,
      mssMethod: '30m_fly',
      mssValue: null,
      target800Sec: 150,
      target1500Sec: 300,
      intervalsAthleteId: '',
      intervalsApiKey: '',
      hasGarminKey: false,
      birthDate: '',
      notes: '',
      injuryStatus: [],
      trainingLog: [],
      personalBests: [],
      specialtyMetrics: {},
    };
  });
}
