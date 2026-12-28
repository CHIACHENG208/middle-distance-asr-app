/** 新課表的編號：現有數字編號的最大值＋1。用總數來算，刪過課表後會和舊的重複 */
export function nextWorkoutCode(workouts = []) {
  const used = workouts.map((w) => String(w?.code ?? '').trim()).filter((c) => /^\d{1,6}$/.test(c)).map(Number);
  return String(Math.max(0, ...used) + 1).padStart(2, '0');
}
