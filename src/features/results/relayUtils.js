/**
 * 接力項目共用解析與 4 棒隊員彙整工具（教練端年度紀錄 + 選手端全隊榜共用）
 */

export function isRelayEvent(event) {
  return /接力|4x100|4x400|4×100|4×400|mixed4x/i.test(String(event || ''));
}

export function parseRelayMembersFromText(raw) {
  const s = String(raw || '').trim();
  if (!s) return [];
  const stripped = s
    .replace(/^接力隊員[:：]\s*/, '')
    .replace(/^隊員[:：]\s*/, '')
    .trim();
  if (!stripped) return [];
  return stripped
    .split(/[、,，/・|]+/)
    .map((x) => x.replace(/^\d+棒\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 4);
}

export function parseRelayMembersFromNotes(notes) {
  const s = String(notes || '').trim();
  if (!s) return [];
  const m = s.match(/接力隊員[:：]\s*([^。\n;；]+)/);
  if (m) return parseRelayMembersFromText(m[1]);
  return [];
}

export function resolveRelayMembers({
  relayMembers = null,
  members = null,
  notes = '',
  fallbackName = '',
} = {}) {
  const fromArray = Array.isArray(relayMembers)
    ? relayMembers
    : Array.isArray(members)
      ? members
      : [];
  const cleanArr = fromArray
    .map((x) => String(x || '').trim())
    .filter(Boolean)
    .slice(0, 4);
  if (cleanArr.length > 0) return cleanArr;

  const fromNotes = parseRelayMembersFromNotes(notes);
  if (fromNotes.length > 0) return fromNotes;

  const fromName = parseRelayMembersFromText(fallbackName);
  if (fromName.length > 1) return fromName;

  const single = String(fallbackName || '').trim();
  return single ? [single] : [];
}

export function formatRelayNotes(members = [], extraNote = '') {
  const clean = (Array.isArray(members) ? members : [])
    .map((x) => String(x || '').trim())
    .filter(Boolean)
    .slice(0, 4);
  const base = clean.length > 0 ? `接力隊員：${clean.join('、')}` : '';
  const extra = String(extraNote || '')
    .replace(/接力隊員[:：][^。\n;；]*/g, '')
    .trim();
  return [base, extra].filter(Boolean).join(' · ');
}

/**
 * 將接力項目的個人或單筆紀錄合併為「每組 1 列（含完整 4 棒隊員）」：
 * - 若已有完整隊員名單（如 4 人），同成績＋同隊員組合去重為 1 組。
 * - 若 4 位選手各自存了同一場接力成績（同性別＋同秒數＋同日期），自動合併成 1 組顯示 4 人。
 */
export function groupRelayEntries(entries = [], { getValue, getSex, getDate, getMembers, getName, getIsMe }) {
  const groups = new Map();

  for (const item of entries) {
    const val = getValue(item);
    const sex = getSex(item) || 'all';
    const date = String(getDate(item) || '').slice(0, 10);
    const members = getMembers(item);
    const sortedSig =
      members.length >= 2 ? [...members].sort().join('|') : '';
    // 同場接力以「性別 + 成績(至0.01秒) + 日期 + 隊員組合(若有)」分組，若 4 人各自登錄則依性別+成績+日期合併
    const valKey = Number.isFinite(val) ? val.toFixed(2) : String(val);
    const key = sortedSig
      ? `${sex}::${valKey}::${date}::${sortedSig}`
      : `${sex}::${valKey}::${date}`;

    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        primary: item,
        members: [...members],
        isMe: Boolean(getIsMe?.(item)),
        items: [item],
      });
    } else {
      existing.items.push(item);
      if (getIsMe?.(item)) existing.isMe = true;
      for (const m of members) {
        if (m && !existing.members.includes(m) && existing.members.length < 4) {
          existing.members.push(m);
        }
      }
      // 若後來的資料本身帶完整 4 棒順序，優先採用完整順序
      if (members.length > existing.members.length) {
        existing.members = [...members].slice(0, 4);
      }
    }
  }

  return [...groups.values()].map((g) => {
    const members = g.members.length > 0 ? g.members : [getName(g.primary)].filter(Boolean);
    return {
      ...g.primary,
      isRelay: true,
      relayMembers: members,
      isMe: g.isMe,
    };
  });
}
