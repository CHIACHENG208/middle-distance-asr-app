import * as XLSX from 'xlsx';
import { inferEventCategory, parseHHMM, formatHHMM } from './raceDayModel';

const GROUP_ALIASES = [
  { re: /^(全體|全隊|全員|全部)$/, match: () => true },
  { re: /(中長跑|長跑|耐力|距離)/, match: (a) => (a.groupId || 'distance') === 'distance' },
  { re: /(短跑|速度|跨欄)/, match: (a) => a.groupId === 'sprint' },
  { re: /(跳部|跳躍)/, match: (a) => a.groupId === 'jumps' },
  { re: /(擲部|投擲)/, match: (a) => a.groupId === 'throws' },
];

/** 展開工作表中的合併儲存格，將左上角值填滿整個合併區域 */
export function expandMergedSheet(ws) {
  if (!ws) return [];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  const merges = ws['!merges'] || [];
  for (const { s, e } of merges) {
    const val = rows[s.r]?.[s.c] ?? '';
    for (let r = s.r; r <= e.r; r++) {
      if (!rows[r]) rows[r] = [];
      for (let c = s.c; c <= e.c; c++) {
        if (rows[r][c] === undefined || rows[r][c] === '') rows[r][c] = val;
      }
    }
  }
  return rows.map((row) => row.map((cell) => String(cell ?? '').trim()));
}

/** 偵測分頁類型：schedule（賽程表）｜assembly（集合通知單）｜unknown */
export function detectSheetType(rows = [], sheetName = '') {
  const sample = `${sheetName} ${rows.slice(0, 6).flat().join(' ')}`;
  if (/集合|隊服|集合地點|梯次|通知單/.test(sample)) return 'assembly';
  if (/賽程|起賽|項目|預賽|決賽|檢錄|賽別/.test(sample)) return 'schedule';
  return 'unknown';
}

/** 三段人名配對：1.全名精準 2.兩字簡稱 3.組別或主項反查 */
export function matchTokensToAthletes(rawText, athletes = []) {
  const tokens = String(rawText || '')
    .split(/[,，、;；/\n\r\t\s]+/)
    .map((t) => t.replace(/[（(][^）)]*[）)]/g, '').trim())
    .filter(Boolean);

  const matched = new Set();
  const unmatched = [];

  for (const token of tokens) {
    const exact = athletes.filter((a) => a.name === token);
    if (exact.length > 0) {
      exact.forEach((a) => matched.add(a.id));
      continue;
    }

    if (token.length === 2) {
      const shortHits = athletes.filter((a) => a.name && (a.name.endsWith(token) || a.name.includes(token)));
      if (shortHits.length > 0) {
        shortHits.forEach((a) => matched.add(a.id));
        continue;
      }
    }

    const alias = GROUP_ALIASES.find((g) => g.re.test(token));
    if (alias) {
      const grpHits = athletes.filter(alias.match);
      if (grpHits.length > 0) {
        grpHits.forEach((a) => matched.add(a.id));
        continue;
      }
    }

    const normTok = token.toLowerCase().replace(/公尺/g, 'm');
    const eventHits = athletes.filter((a) => {
      const ev = String(a.mainEvent || '').toLowerCase();
      return ev && (ev === normTok || ev.includes(normTok) || normTok.includes(ev));
    });
    if (eventHits.length > 0) {
      eventHits.forEach((a) => matched.add(a.id));
      continue;
    }

    unmatched.push(token);
  }

  return { matchedIds: [...matched], unmatchedTokens: [...new Set(unmatched)] };
}

function normalizeDateCell(raw, fallbackYear = '') {
  const s = String(raw || '').trim();
  const full = s.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (full) return `${full[1]}-${full[2].padStart(2, '0')}-${full[3].padStart(2, '0')}`;
  const md = s.match(/^(\d{1,2})[/-](\d{1,2})/);
  if (md && fallbackYear) return `${fallbackYear}-${md[1].padStart(2, '0')}-${md[2].padStart(2, '0')}`;
  if (md) return `${md[1].padStart(2, '0')}/${md[2].padStart(2, '0')}`;
  return s;
}

function extractTimeSlots(raw) {
  const matches = String(raw || '').match(/\d{1,2}:\d{2}/g) || [];
  const valid = matches
    .map((t) => parseHHMM(t))
    .filter((m) => m !== null)
    .map((m) => formatHHMM(m));
  const unique = [...new Set(valid)];
  return unique.map((time, idx) => ({
    label: unique.length > 1 ? `第${idx + 1}組` : '起賽',
    time,
  }));
}

function findHeaderIndex(rows, matcher) {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const hits = rows[i].filter((c) => matcher.test(c)).length;
    if (hits >= 2) return i;
  }
  return -1;
}

/** 解析賽程表分頁 */
export function parseScheduleRows(rows = [], athletes = [], defaultYear = '') {
  const hdrIdx = findHeaderIndex(rows, /日期|項目|賽別|組別|時間|起賽|選手|名單|檢錄|熱身/);
  const hdr = hdrIdx >= 0 ? rows[hdrIdx] : [];
  const col = (re, fb) => {
    const idx = hdr.findIndex((h) => re.test(h));
    return idx >= 0 ? idx : fb;
  };
  const cDate = col(/日期/, 0);
  const cEvent = col(/項目/, 1);
  const cRound = col(/賽別|輪次|組別/, 2);
  const cTime = col(/起賽|時間/, 3);
  const cAth = col(/選手|名單|出賽/, 4);
  const cCheckin = col(/檢錄/, 5);
  const cNote = col(/熱身|建議|備註/, 6);

  const entries = [];
  let lastDate = '';
  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((c) => !c)) continue;
    const eventName = r[cEvent] || '';
    const timeSlots = extractTimeSlots(r[cTime]);
    if (!eventName || (timeSlots.length === 0 && !r[cAth])) continue;

    const rawDate = r[cDate] ? normalizeDateCell(r[cDate], defaultYear) : lastDate;
    if (rawDate) lastDate = rawDate;

    const { matchedIds, unmatchedTokens } = matchTokensToAthletes(r[cAth], athletes);
    const checkinNum = Number(String(r[cCheckin] || '').replace(/[^\d]/g, ''));
    entries.push({
      id: `ent-${i}-${eventName}-${r[cRound] || 'r'}`,
      date: rawDate,
      eventName,
      round: r[cRound] || '決賽',
      category: inferEventCategory(eventName),
      timeSlots,
      checkinBeforeMin: Number.isFinite(checkinNum) && checkinNum > 0 ? checkinNum : null,
      coachWarmupNote: r[cNote] || '',
      athleteIds: matchedIds,
      unmatchedTokens,
      delayMins: 0,
    });
  }
  return entries;
}

/** 解析集合通知單分頁 */
export function parseAssemblyRows(rows = [], athletes = [], defaultYear = '') {
  const notices = [];
  const hdrIdx = findHeaderIndex(rows, /日期|時間|集合|地點|隊服|對象|名單|選手/);
  const hdr = hdrIdx >= 0 ? rows[hdrIdx] : [];
  const col = (re, fb) => {
    const idx = hdr.findIndex((h) => re.test(h));
    return idx >= 0 ? idx : fb;
  };
  const cDate = col(/日期/, 0);
  const cTime = col(/時間/, 1);
  const cLoc = col(/地點/, 2);
  const cUni = col(/隊服|服裝/, 3);
  const cAth = col(/對象|名單|選手/, 4);
  const cNote = col(/備註|說明/, 5);

  const assemblies = [];
  let inNoticeSection = false;
  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((c) => !c)) continue;
    const first = r[0] || '';
    if (/^注意事項|^備註事項|^提醒/.test(first)) {
      inNoticeSection = true;
      const inline = r.slice(1).filter(Boolean).join(' ');
      if (inline) notices.push(inline);
      continue;
    }
    if (inNoticeSection) {
      const line = r.filter(Boolean).join(' ');
      if (line) notices.push(line);
      continue;
    }

    const timeSlots = extractTimeSlots(r[cTime]);
    const time = timeSlots[0]?.time || r[cTime] || '';
    const location = r[cLoc] || '';
    if (!time && !location) continue;

    const dateLabel = r[cDate] || '';
    const { matchedIds, unmatchedTokens } = matchTokensToAthletes(r[cAth], athletes);
    assemblies.push({
      id: `asm-${i}-${time || 't'}`,
      date: normalizeDateCell(dateLabel, defaultYear),
      dateLabel,
      time,
      location,
      uniform: r[cUni] || '',
      note: r[cNote] || '',
      athleteIds: matchedIds,
      unmatchedTokens,
    });
  }
  return { assemblies, notices };
}

/** 解析單檔雙分頁或雙檔分開上傳的 Excel ArrayBuffer */
export function parseRaceExcelBuffers(inputs = [], athletes = [], { defaultYear = '' } = {}) {
  const entries = [];
  const assemblies = [];
  const notices = [];
  const sheetSummary = [];
  let meetName = '';

  for (const item of inputs) {
    const buf = item?.buffer ?? item;
    const fileName = item?.name || '';
    if (!meetName && fileName) meetName = fileName.replace(/\.(xlsx|xls|csv)$/i, '');

    const wb = XLSX.read(buf, { type: 'array' });
    for (const sheetName of wb.SheetNames) {
      const rows = expandMergedSheet(wb.Sheets[sheetName]);
      const type = detectSheetType(rows, sheetName);
      sheetSummary.push({ fileName, sheetName, type, rowCount: rows.length });
      if (type === 'schedule') {
        entries.push(...parseScheduleRows(rows, athletes, defaultYear));
      } else if (type === 'assembly') {
        const res = parseAssemblyRows(rows, athletes, defaultYear);
        assemblies.push(...res.assemblies);
        notices.push(...res.notices);
      }
    }
  }

  const allDates = [...entries.map((e) => e.date), ...assemblies.map((a) => a.date)]
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const unmatchedTokens = [
    ...new Set([
      ...entries.flatMap((e) => e.unmatchedTokens || []),
      ...assemblies.flatMap((a) => a.unmatchedTokens || []),
    ]),
  ];

  return {
    meetName: meetName || '未命名賽會',
    startDate: allDates[0] || '',
    endDate: allDates[allDates.length - 1] || '',
    entries,
    assemblies,
    notices: [...new Set(notices)],
    unmatchedTokens,
    sheetSummary,
  };
}

/** 建立含雙分頁範例的標準 .xlsx Workbook */
export function buildRaceTemplateWorkbook() {
  const wb = XLSX.utils.book_new();
  const scheduleSheet = XLSX.utils.aoa_to_sheet([
    ['日期', '項目', '賽別', '起賽時間', '出賽選手（全名／兩字簡稱／組別）', '檢錄提前(分)', '教練準備與熱身建議'],
    ['2026-04-18', '1500m', '預賽', '09:30 / 09:45', '中長跑組', '25', '賽前 50 分慢跑 12 分＋動態伸展＋4x80m 漸速'],
    ['2026-04-18', '100m', '預賽', '10:30 / 10:48 / 11:06', '短跑組', '25', '起跑架試跑 3 趟＋2x30m 加速'],
    ['2026-04-18', '跳遠', '決賽', '13:30', '跳部', '45', '提早步點丈量與 3 趟助跑起跳'],
  ]);
  const assemblySheet = XLSX.utils.aoa_to_sheet([
    ['日期', '集合時間', '集合地點', '穿著隊服', '集合對象（全體／組別／姓名）', '備註'],
    ['2026-04-18', '07:00', '明德大門口', '深藍短袖隊服', '全體', '準時搭車出發'],
    ['2026-04-18', '11:30', '田徑場西側看台', '深藍短袖隊服', '跳部', '下午場次集合點名'],
    ['注意事項', '請攜帶比賽服、號碼布、別針、學生證、健保卡與釘鞋'],
    ['注意事項', '檢錄前 15 分鐘務必向帶隊教練報到確認'],
  ]);
  XLSX.utils.book_append_sheet(wb, scheduleSheet, '賽程表');
  XLSX.utils.book_append_sheet(wb, assemblySheet, '集合通知單');
  return wb;
}

/** 觸發瀏覽器下載標準範本 .xlsx */
export function downloadRaceTemplateXlsx(filename = 'MDJH_比賽日通知與賽程範本.xlsx') {
  const wb = buildRaceTemplateWorkbook();
  XLSX.writeFile(wb, filename);
}
