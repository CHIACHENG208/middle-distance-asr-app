/**
 * 明德田徑訓練課表管理系統 v4.0 — 法規告知、非醫療聲明與法定代理人同意書常數庫
 * 對齊：台灣《個人資料保護法》（含 2025 年修法）、《民法》未成年同意權、《醫療器材管理法》與《醫師法》
 */

export const LEGAL_POLICY_VERSION = '2026.12-v1';

export const NON_MEDICAL_NOTICE =
  '本系統依運動科學模型提供訓練負荷參考與停練提醒，非醫療診斷或治療建議。如有持續性疼痛、腫脹或跛行，請立即停止跑跳並由合格醫師或運動防護員評估。';

export const NO_MEDICAL_RECORD_PLACEHOLDER =
  '僅記錄訓練感受與動作調整，請勿輸入身分證字號、住址、電話或醫院病歷內容。';

export const PRIVACY_NOTICE_SECTIONS = [
  {
    code: '01',
    title: '一、蒐集機關與適用對象',
    content:
      '本系統由「明德國中田徑隊」（以下簡稱本隊）建置與管理，專供本隊在籍選手、帶隊教練及授權運動防護人員進行日常運動訓練課表規劃、主客觀訓練負荷監控與賽事成績紀錄使用。',
  },
  {
    code: '02',
    title: '二、蒐集目的與個人資料類別（個資法第 6、8 條）',
    content:
      '蒐集目的限於教育與體育訓練管理（特定目的代碼 109、158）。蒐集類別包含：姓名、年級、組別、專項成績、身高／體重生長速率、主觀疲勞與訓練不適部位回饋（RPE / Hooper）、以及經主動開啟後同步之穿戴裝置運動紀錄（距離、時間、心率、睡眠時數與晨間心率變異度參考值）。本系統嚴格禁止登載身分證字號、住址、聯絡電話及任何醫院病歷或醫療文書內容。',
  },
  {
    code: '03',
    title: '三、未成年選手法定代理人同意機制（民法保護規範）',
    content:
      '未滿 18 歲之選手須取得法定代理人（家長或監護人）簽署之同意書並由教練登錄核對後，系統始開放該選手填報每日生理與訓練不適回饋；未完成同意前，選手端僅提供檢視課表與公開說明之唯讀功能。',
  },
  {
    code: '04',
    title: '四、穿戴裝置自主授權與隨時停用權（個資法第 7 條）',
    content:
      'Garmin / Intervals.icu 等穿戴裝置同步功能預設為「關閉（Opt-in）」。僅於法定代理人於同意書明確勾選同意、且選手或教練主動啟用後才會同步運動數據；選手與法定代理人可隨時於個人頁面一鍵暫停同步並撤銷連線金鑰。',
  },
  {
    code: '05',
    title: '五、資料儲存位置、加密保護與保存期間',
    content:
      '雲端資料庫採用託管於非中資境外機房（日本東京／新加坡 AWS 區域）之 Supabase PostgreSQL，強制啟用資料列層級存取控制（FORCE RLS）、傳輸層 TLS 加密、第三方金鑰 AES-256-GCM 密文儲存及不可竄改資安稽核日誌。資料保存於選手在隊訓練期間；選手畢業或離隊後，依同意書勾選之處置方式執行「去識別化統計封存」或「完整硬刪除」。',
  },
  {
    code: '06',
    title: '六、當事人與法定代理人權利（個資法第 3、11 條）',
    content:
      '選手本人及其法定代理人得隨時向本隊總管教練申請：(1) 查詢或閱覽個人訓練紀錄、(2) 匯出完整個人資料 JSON 副本、(3) 補充或更正資料、(4) 撤回同意並停止蒐集處理利用、或 (5) 請求刪除個人資料。聯絡窗口：明德國中體育組／田徑隊總教練辦公室。',
  },
];

export const GUARDIAN_CONSENT_ITEMS = [
  '本人已詳閱〈個人資料蒐集、處理及利用告知事項（版本 2026.12-v1）〉與〈非醫療聲明〉，了解本系統僅作田徑訓練負荷管理參考，不涉及任何醫療行為。',
  '同意貴隊於選手在隊期間記錄與分析訓練課表、測驗成績、生長速率與主觀訓練負荷回饋，且理解欄位內不得填寫任何醫院病歷內容。',
  '穿戴裝置選項（二擇一勾選）：□ 同意開啟穿戴裝置運動數據同步 ／ □ 不同意（僅使用手動時間與主觀自評）。',
  '畢業或離隊後資料處置（二擇一勾選）：□ 去識別化封存（抹除姓名與帳號，僅留匿名運動科學統計） ／ □ 完整刪除全部個人紀錄。',
];

export const DEFAULT_CONSENT_TEMPLATE = {
  title: '未成年選手法定代理人同意書',
  version: LEGAL_POLICY_VERSION,
  nonMedicalNotice: NON_MEDICAL_NOTICE,
  items: [...GUARDIAN_CONSENT_ITEMS],
  footerNote: '本同意書經法定代理人線上親簽後即時生效並存檔備查；如需撤回或查詢，請聯繫田徑隊總教練。',
};

/** 合併教練自訂的同意書文字與系統預設值 */
export function resolveConsentTemplate(appConfig = null) {
  const custom = appConfig?.consent_template;
  if (!custom || typeof custom !== 'object') {
    return { ...DEFAULT_CONSENT_TEMPLATE, items: [...DEFAULT_CONSENT_TEMPLATE.items] };
  }
  const items = Array.isArray(custom.items)
    ? custom.items.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  return {
    title: String(custom.title || '').trim() || DEFAULT_CONSENT_TEMPLATE.title,
    version: String(custom.version || '').trim() || DEFAULT_CONSENT_TEMPLATE.version,
    nonMedicalNotice:
      String(custom.nonMedicalNotice || '').trim() || DEFAULT_CONSENT_TEMPLATE.nonMedicalNotice,
    items: items.length > 0 ? items : [...DEFAULT_CONSENT_TEMPLATE.items],
    footerNote: String(custom.footerNote || '').trim() || DEFAULT_CONSENT_TEMPLATE.footerNote,
  };
}
