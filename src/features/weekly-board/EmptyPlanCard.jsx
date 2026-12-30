/** 還是空白的課表：告訴教練可以怎麼開始 */
export default function EmptyPlanCard({ count, prevWeekSheet, onAuto, onPickPeople, onCopyPrevious }) {
  return (
    <div className="field-sheet space-y-3 p-4">
      <h2 className="text-sm font-bold text-ink">{count ? `給 ${count} 人的新課表，怎麼開始？` : '先選這份課表給誰'}</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {count
          ? <button type="button" onClick={onAuto} className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xs bg-track px-3 text-sm font-bold text-white">自動排一週</button>
          : <button type="button" onClick={onPickPeople} className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xs bg-track px-3 text-sm font-bold text-white">選選手</button>}
        {prevWeekSheet && <button type="button" onClick={onCopyPrevious} className="min-h-12 rounded-xs border border-line bg-surface px-3 font-bold text-ink">複製上週《{prevWeekSheet.title}》</button>}
      </div>
      <p className="leading-relaxed text-muted">也可以直接點下面任何一個時段，一堂一堂排。範本在上面的「⋯」。</p>
    </div>
  );
}
