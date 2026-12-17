// 選手開通碼（學號）：貼上名單的對照與檢查。和後端 _lib/claimCode.mjs 用同一套格式。

export function normalizeClaimCode(raw) {
  const code = String(raw ?? '').normalize('NFKC').replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z0-9]{4,20}$/.test(code) ? code : null;
}

const nameKey = (s) => String(s || '').normalize('NFKC').replace(/\s/g, '').toLowerCase();

/**
 * 每行一位：「姓名 學號」或「學號 姓名」，空白、Tab、逗號都可以，多出的欄位（班級、座號）會略過。
 * 回傳 { items: [{athleteId, name, code}], problems: [{line, text, reason}] }
 */
export function parseClaimLines(text, athletes) {
  const byName = new Map();
  for (const a of athletes || []) {
    const key = nameKey(a.name);
    byName.set(key, [...(byName.get(key) || []), a]);
  }
  const items = [];
  const problems = [];
  String(text || '').split(/\r?\n/).forEach((rawLine, i) => {
    const raw = rawLine.trim();
    if (!raw) return;
    const bad = (reason) => problems.push({ line: i + 1, text: raw, reason });
    const cells = raw.split(/[\t,，、;；\s]+/).filter(Boolean);
    const nameIdx = cells.findIndex((c) => byName.has(nameKey(c)));
    const codes = cells.filter((c, j) => j !== nameIdx && /\d/.test(c) && normalizeClaimCode(c));
    if (nameIdx < 0) return bad('名單裡找不到這個名字');
    const matches = byName.get(nameKey(cells[nameIdx]));
    if (matches.length > 1) return bad('名單裡有同名的選手，請在下面個別設定');
    if (codes.length === 0) return bad('沒有看到 4–20 碼的學號');
    if (codes.length > 1) return bad('這行有兩個像學號的數字，請只留一個');
    items.push({ athleteId: matches[0].id, name: matches[0].name, code: normalizeClaimCode(codes[0]), line: i + 1, text: raw });
  });

  const count = (key) => items.reduce((m, x) => m.set(x[key], (m.get(x[key]) || 0) + 1), new Map());
  const byId = count('athleteId');
  const byCode = count('code');
  const good = items.filter((x) => {
    const reason = byId.get(x.athleteId) > 1 ? '同一個人出現兩次' : byCode.get(x.code) > 1 ? '學號和別人重複' : null;
    if (reason) problems.push({ line: x.line, text: x.text, reason });
    return !reason;
  });
  problems.sort((a, b) => a.line - b.line);
  return { items: good.map(({ athleteId, name, code }) => ({ athleteId, name, code })), problems };
}

const SAFE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 去掉容易看錯的 0 O 1 I L

/** 沒有學號的選手：產生 8 碼開通碼 */
export function randomClaimCode(length = 8) {
  const bytes = globalThis.crypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (n) => SAFE_CHARS[n % SAFE_CHARS.length]).join('');
}

/** 選手目前的開通狀態 */
export function claimStateOf(athlete, readyIds) {
  if (athlete.hasPin) return 'active';
  return readyIds?.has(athlete.id) ? 'ready' : 'missing';
}
