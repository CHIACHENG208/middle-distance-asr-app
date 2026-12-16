/** 沒有值就是 null。Number(null) 與 Number('') 都會變成 0，會把「沒回答」誤存成 0 分。 */
export function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
