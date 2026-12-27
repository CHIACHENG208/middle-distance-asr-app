/**
 * 比對重排前後每一列的位置，算出誰要滑、誰要淡入。
 * prev、next：Map(列的 id → 距離清單頂端幾 px)，照畫面順序。
 * shiftOf(id)：這一列上一次還沒滑完時，現在離定位還差幾 px。
 * 順序和人數都沒變（例如某一列展開變高）就不動。
 */
export function listMoves(prev, next, shiftOf = () => 0) {
  if (!prev.size) return [];
  const a = [...prev.keys()];
  const b = [...next.keys()];
  if (a.length === b.length && a.every((id, i) => id === b[i])) return [];
  const out = [];
  next.forEach((top, id) => {
    const before = prev.get(id);
    if (before === undefined) out.push({ id, enter: true });
    else if (before !== top) out.push({ id, from: before + shiftOf(id) - top });
  });
  return out;
}
