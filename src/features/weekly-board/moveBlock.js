/** 一堂課裡的項目和上一項（-1）或下一項（1）對調。內容原封不動，只換順序；到頭或到底就不動 */
export function moveBlock(blocks, id, dir) {
  const from = blocks.findIndex((b) => b.id === id);
  const to = from + dir;
  if (from < 0 || to < 0 || to >= blocks.length) return blocks;
  const next = [...blocks];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
