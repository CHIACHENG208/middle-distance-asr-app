import {
  isHigherBetterEvent,
  normalizeEventKey,
  parseAthleticMark,
} from '../../engine/seasonEngine';

const NON_RESULT_RE = /^(違規|未完賽|棄權|無成績|失格|dq|dnf|dns|nm)/i;
const WIND_ONLY_RE = /^\(([+-]?\d+(?:\.\d+)?)\)$/;
const GROUP_LINE_RE = /(國中女子|國中男子|國女|國男|高中女子|高中男子|女子|男子)/;

/**
 * 清理賽事項目文字，移除括號內器材規格（如 (0.762m)、(500g)、(1kg)）並正規化為系統標準鍵名
 */
export function normalizeMeetEventName(rawEvent = '') {
  const cleaned = String(rawEvent || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[×✕xX]/g, 'x')
    .replace(/\s+/g, '')
    .trim();
  return normalizeEventKey(cleaned);
}

/**
 * 解析單一選手字串（如 "3048 顏宇婕" -> { bib: "3048", name: "顏宇婕" }）
 */
export function parseAthleteToken(raw = '') {
  const clean = String(raw || '')
    .replace(/\u00a0/g, ' ')
    .trim();
  if (!clean) return { bib: '', name: '' };
  const match = clean.match(/^(\d{2,6})\s+(.+)$/);
  if (match) {
    return { bib: match[1].trim(), name: match[2].trim() };
  }
  return { bib: '', name: clean };
}

/**
 * 依專項推斷訓練組別（供自動建立未建檔選手使用）
 */
export function inferGroupIdForEvent(event = '', availableGroupIds = ['distance', 'sprint', 'jumps']) {
  const evt = normalizeEventKey(event);
  const has = (id) => availableGroupIds.includes(id);
  if (/^(800m|1500m|3000m|5000m|2000m障礙|3000m競走)$/.test(evt)) {
    return has('distance') ? 'distance' : availableGroupIds[0] || 'distance';
  }
  if (/跳高|跳遠|撐竿跳|三級跳/.test(evt)) {
    return has('jumps') ? 'jumps' : availableGroupIds[0] || 'jumps';
  }
  if (/鉛球|鐵餅|標槍|鏈球/.test(evt)) {
    if (has('throws')) return 'throws';
    if (has('jumps')) return 'jumps';
    return availableGroupIds[0] || 'sprint';
  }
  return has('sprint') ? 'sprint' : availableGroupIds[0] || 'sprint';
}

/**
 * 解析台灣田徑賽會（如北市青年盃、中正盃、市中運、全中運）複製貼上的多行 Tab 分隔成績表。
 * 支援：
 *  - 跨行風速（如 `12.98 \n(-0.2)`）
 *  - 跨行接力隊員（如 4×100 / 4×400 接力四位隊員分四行）
 *  - DQ / DNF / DNS 狀態標記略過
 */
export function parseMeetResultPaste(rawText = '') {
  const rawLines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .split('\n');

  const records = [];
  let pendingRelay = null;
  let lastRecord = null;

  const finalizeMarkAndWind = (rawMarkCell = '') => {
    const trimmed = String(rawMarkCell || '').trim();
    if (!trimmed) return { markRaw: '', wind: null, skipReason: '缺少成績' };
    if (NON_RESULT_RE.test(trimmed)) {
      return { markRaw: trimmed, wind: null, skipReason: trimmed };
    }
    const inlineWind = trimmed.match(/^([^\s(]+)\s*\(([+-]?\d+(?:\.\d+)?)\)$/);
    if (inlineWind) {
      return {
        markRaw: inlineWind[1].trim(),
        wind: Number(inlineWind[2]),
        skipReason: null,
      };
    }
    return { markRaw: trimmed, wind: null, skipReason: null };
  };

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 1. 獨立一行的風速，如 "(-0.2)" 或 "(+1.4)" -> 補掛到上一筆成績
    const windMatch = trimmed.match(WIND_ONLY_RE);
    if (windMatch && lastRecord && !pendingRelay) {
      lastRecord.wind = Number(windMatch[1]);
      continue;
    }

    // 2. 若正在收集跨行接力隊員
    if (pendingRelay) {
      const cols = line.split('\t').map((c) => c.trim());
      if (cols.length >= 2 && cols[0] && cols[1]) {
        // 最後一棒 + 成績在同一行，例如 "3049 許云均\t50.05"
        const ath = parseAthleteToken(cols[0]);
        if (ath.name) pendingRelay.relayMembers.push(ath);
        const { markRaw, wind, skipReason } = finalizeMarkAndWind(cols[1]);
        const markValue = skipReason ? null : parseAthleticMark(markRaw, pendingRelay.event);
        const memberNames = pendingRelay.relayMembers.map((m) => m.name).filter(Boolean);
        const firstMember = pendingRelay.relayMembers[0] || { bib: '', name: '' };

        const rec = {
          rowIndex: pendingRelay.rowIndex,
          sex: pendingRelay.sex,
          groupLabel: pendingRelay.groupLabel,
          event: pendingRelay.event,
          rawEvent: pendingRelay.rawEvent,
          round: pendingRelay.round,
          school: pendingRelay.school,
          bib: firstMember.bib,
          athleteName: firstMember.name,
          isRelay: true,
          relayMembers: memberNames,
          markRaw,
          markValue,
          wind,
          notes: memberNames.length > 0 ? `接力隊員：${memberNames.join('、')}` : '',
          status: skipReason || !markValue ? 'skipped' : 'valid',
          skipReason: skipReason || (!markValue ? '成績格式無法解析' : null),
        };
        records.push(rec);
        lastRecord = rec;
        pendingRelay = null;
        continue;
      }

      // 中間棒次只有單一欄（如 "3056 曾映甯"）
      if (cols.length === 1 && !GROUP_LINE_RE.test(trimmed)) {
        const ath = parseAthleteToken(trimmed);
        if (ath.name) pendingRelay.relayMembers.push(ath);
        continue;
      }

      // 若遇到全新一筆紀錄卻未收到成績，先結束 pendingRelay
      pendingRelay = null;
    }

    // 3. 一般成績列（至少 5 欄：組別 \t 項目 \t 賽別 \t 單位 \t 選手 [\t 成績]）
    const cols = line.split('\t').map((c) => c.trim());
    if (cols.length < 5) continue;

    const [groupLabel, rawEvent, rawRound, school, rawAthlete, rawMark = ''] = cols;
    if (!GROUP_LINE_RE.test(groupLabel)) continue;

    const sex = /女/.test(groupLabel) ? 'female' : 'male';
    const event = normalizeMeetEventName(rawEvent);
    const round = rawRound || '決賽';
    const ath = parseAthleteToken(rawAthlete);
    const isRelay = /接力/.test(event);

    // 若是接力且該行沒有成績（隊員跨多行），進入 pendingRelay 模式
    if (isRelay && !rawMark) {
      pendingRelay = {
        rowIndex: i + 1,
        sex,
        groupLabel,
        event,
        rawEvent,
        round,
        school,
        relayMembers: ath.name ? [ath] : [],
      };
      continue;
    }

    const { markRaw, wind, skipReason } = finalizeMarkAndWind(rawMark);
    const markValue = skipReason ? null : parseAthleticMark(markRaw, event);

    const rec = {
      rowIndex: i + 1,
      sex,
      groupLabel,
      event,
      rawEvent,
      round,
      school,
      bib: ath.bib,
      athleteName: ath.name,
      isRelay,
      relayMembers: isRelay && ath.name ? [ath.name] : [],
      markRaw,
      markValue,
      wind,
      notes: ath.bib ? `號碼布 ${ath.bib}` : '',
      status: skipReason || !markValue ? 'skipped' : 'valid',
      skipReason: skipReason || (!markValue ? '成績格式無法解析' : null),
    };
    records.push(rec);
    lastRecord = rec;
  }

  return records;
}

/**
 * 將解析後的成績與系統現有選手名單配對，回傳預覽統計與每筆配對狀態
 */
export function matchParsedResultsToAthletes(parsedRows = [], athletes = []) {
  const byExactName = new Map();
  for (const a of Array.isArray(athletes) ? athletes : []) {
    const key = String(a?.name || '').trim();
    if (key) byExactName.set(key, a);
  }

  const missingAthletesMap = new Map();
  let validCount = 0;
  let skippedCount = 0;
  let matchedValidCount = 0;

  const matchedRows = parsedRows.map((row) => {
    const found = byExactName.get(row.athleteName) || null;
    if (row.status === 'valid') {
      validCount += 1;
      if (found) {
        matchedValidCount += 1;
      } else if (row.athleteName) {
        if (!missingAthletesMap.has(row.athleteName)) {
          missingAthletesMap.set(row.athleteName, {
            name: row.athleteName,
            sex: row.sex,
            bib: row.bib,
            mainEvent: row.event,
            events: [row.event],
          });
        } else {
          const item = missingAthletesMap.get(row.athleteName);
          if (!item.events.includes(row.event)) item.events.push(row.event);
        }
      }
    } else {
      skippedCount += 1;
    }

    return {
      ...row,
      matchedAthleteId: found?.id || null,
      matchedAthleteName: found?.name || null,
      isHigherBetter: isHigherBetterEvent(row.event),
    };
  });

  return {
    rows: matchedRows,
    validCount,
    skippedCount,
    matchedValidCount,
    missingAthletes: Array.from(missingAthletesMap.values()),
  };
}
