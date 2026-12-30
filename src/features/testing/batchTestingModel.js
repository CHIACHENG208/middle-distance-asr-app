/**
 * 測驗登錄純函式模型：
 * 1. 3000m 嚴格 分:秒 解析（防範漏打冒號如 1035 被誤存為 1035 秒 = 17:15，並相容手機全形冒號「：」）
 * 2. 測驗草稿本機自動暫存（防範手機重整或切換 App 時未儲存成績蒸發）
 */

export const TESTING_DRAFTS_STORAGE_KEY = 'mdjh_batch_testing_drafts_v1';

/**
 * 解析 3000m 測驗輸入字串（強制要求 分:秒 格式）
 * @param {string} raw
 * @returns {{ ok: true, sec: number, normalized: string } | { ok: false, error: string }}
 */
export function parseStrict3000mSec(raw) {
  const clean = String(raw || '').trim().replace(/：/g, ':');
  if (!clean) return { ok: false, error: '請輸入 3000m 時間' };

  if (!clean.includes(':')) {
    if (/^\d{3,4}$/.test(clean)) {
      const mm = clean.slice(0, -2);
      const ss = clean.slice(-2);
      if (Number(ss) < 60 && Number(mm) >= 7 && Number(mm) <= 30) {
        return {
          ok: false,
          error: `請加冒號寫成 分:秒（例如 ${Number(mm)}:${ss}）`,
        };
      }
    }
    return {
      ok: false,
      error: '請用 分:秒 格式（例如 10:35），不要只填秒數',
    };
  }

  const m = clean.match(/^(\d{1,2}):(\d{1,2}(?:\.\d{1,2})?)$/);
  if (!m) {
    return { ok: false, error: '格式有誤，請填 分:秒（例如 10:35）' };
  }

  const mins = Number(m[1]);
  const secs = Number(m[2]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs) || secs >= 60) {
    return { ok: false, error: '秒數需在 00–59 之間（例如 10:35）' };
  }

  const totalSec = Number((mins * 60 + secs).toFixed(2));
  if (totalSec < 420 || totalSec > 1800) {
    return {
      ok: false,
      error: '3000m 時間需在 7:00–30:00 之間，請確認是否打錯',
    };
  }

  const secWhole = Math.floor(secs);
  const frac = m[2].includes('.') ? `.${m[2].split('.')[1]}` : '';
  const normalized = `${mins}:${String(secWhole).padStart(2, '0')}${frac}`;
  return { ok: true, sec: totalSec, normalized };
}

/** 清理空白欄位，只保留真正有輸入文字的草稿 */
export function pruneEmptyDrafts(draftsByType = {}) {
  if (!draftsByType || typeof draftsByType !== 'object') return {};
  const out = {};
  for (const [type, byAth] of Object.entries(draftsByType)) {
    if (!byAth || typeof byAth !== 'object') continue;
    const kept = {};
    for (const [athId, val] of Object.entries(byAth)) {
      if (String(val ?? '').trim() !== '') {
        kept[athId] = String(val);
      }
    }
    if (Object.keys(kept).length > 0) out[type] = kept;
  }
  return out;
}

export function readTestingDrafts(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) return {};
  try {
    const raw = storage.getItem(TESTING_DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return pruneEmptyDrafts(parsed?.drafts ?? parsed);
  } catch {
    return {};
  }
}

const SETTING_CHOICES = {
  timingSource: ['FAT', 'VIDEO_240', 'HAND_RAW'],
  fps: [240, 120, 60],
  surface: ['hard', 'sand'],
};

export const isRealDate = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? ''))) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/**
 * 讀回草稿當時的測驗項目、日期、計時方式、fps 和地面；draftDates 是每個項目的草稿各自的日期。
 * 任何一項缺少或不合理就回傳 null（舊版草稿沒有存），由畫面請教練確認，不自己猜。
 */
export function readTestingSettings(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) return null;
  try {
    const s = JSON.parse(storage.getItem(TESTING_DRAFTS_STORAGE_KEY) || 'null')?.settings;
    if (!s || !isRealDate(s.testDate)) return null;
    if (Object.entries(SETTING_CHOICES).some(([key, allowed]) => !allowed.includes(s[key]))) return null;
    const draftDates = s.draftDates || {};
    if (Object.keys(readTestingDrafts(storage)).some((type) => !isRealDate(draftDates[type]))) return null;
    return {
      testType: s.testType,
      testDate: s.testDate,
      timingSource: s.timingSource,
      fps: s.fps,
      surface: s.surface,
      draftDates,
    };
  } catch {
    return null;
  }
}

/** settings 傳 null 代表還沒確認過，草稿照存但不記設定 */
export function writeTestingDrafts(
  draftsByType,
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  settings = null
) {
  if (!storage) return;
  try {
    const cleaned = pruneEmptyDrafts(draftsByType);
    if (Object.keys(cleaned).length === 0) {
      storage.removeItem(TESTING_DRAFTS_STORAGE_KEY);
    } else {
      storage.setItem(
        TESTING_DRAFTS_STORAGE_KEY,
        JSON.stringify({ drafts: cleaned, ...(settings ? { settings } : {}), updatedAt: Date.now() })
      );
    }
  } catch {
    /* 無痕模式或空間不足時保留在記憶體內 */
  }
}
