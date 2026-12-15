import React, { useMemo } from 'react';
import { Award, Gauge, User } from 'lucide-react';
import { fmtPaceKm, fmtTime } from '../../engine/physiology';
import { formatAthleticMark, isHigherBetterEvent, isWindAffectedEvent, normalizeEventKey, parseAthleticMark } from '../../engine/seasonEngine';

const MAS_METHOD_LABEL = {
  '3000m': '3000m 測驗',
  '2000m': '2000m 測驗',
  '6min': '6 分鐘跑',
};

const MSS_METHOD_LABEL = {
  '30m_fly': '30m 飛躍跑',
  '200m': '200m 測驗',
  '400m': '400m 測驗',
};

function formatMasRaw(method, val) {
  if (!(Number(val) > 0)) return '待測';
  if (method === '6min') return `${Math.round(Number(val))} m`;
  return fmtTime(Number(val));
}

export default function AthleteProfileDataCard({ athlete, group, metrics, results = [] }) {
  const pbList = useMemo(() => {
    const byEvent = new Map();
    const put = (rawEvt, markStr, dateStr, source) => {
      const evt = normalizeEventKey(rawEvt);
      const val = parseAthleticMark(markStr, evt);
      if (!evt || !val) return;
      const higherBetter = isHigherBetterEvent(evt);
      const prev = byEvent.get(evt);
      if (!prev || (higherBetter ? val > prev.val : val < prev.val)) {
        byEvent.set(evt, {
          event: evt,
          mark: formatAthleticMark(val, evt),
          val,
          date: dateStr || '',
          source,
        });
      }
    };

    for (const pb of athlete?.personalBests || []) {
      put(pb.event, pb.mark, pb.date, '檔案 PB');
    }
    for (const r of results || []) {
      const evt = normalizeEventKey(r.event);
      const windNum = r.wind !== null && r.wind !== undefined && r.wind !== '' ? Number(r.wind) : null;
      const windLegal = !isWindAffectedEvent(evt) || windNum === null || windNum <= 2.0;
      if (!windLegal) continue;
      put(evt, r.mark_raw || r.markRaw, r.meet_date || r.meetDate, r.meet_name || r.meetName || '正式賽');
    }

    return [...byEvent.values()];
  }, [athlete?.personalBests, results]);

  if (!athlete) return null;

  const hasMas = Boolean(metrics?.hasMas && Number(metrics?.mas) > 0);
  const hasMss = Boolean(metrics?.hasMss && Number(metrics?.mss) > 0);
  const hasAsr = Boolean(hasMas && hasMss && Number(metrics?.asr) > 0);
  const heightCm = Number(athlete.heightCm) > 0 ? `${athlete.heightCm} cm` : '未填';
  const weightKg = Number(athlete.weightKg) > 0 ? `${athlete.weightKg} kg` : '未填';
  const rhrBase = Number(athlete.rhrBaseline) > 25 ? `${athlete.rhrBaseline} bpm` : '待測';
  const hrvMean = Number(athlete.hrv?.mean60) > 10 ? `${athlete.hrv.mean60} ms` : '待測';

  return (
    <section className="field-sheet overflow-hidden text-xs num-precision">
      <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
        <span className="flex items-center gap-1.5 font-bold text-ink">
          <User className="h-3.5 w-3.5 text-track" />
          個人資料與體能基準
        </span>
        <span className="font-mono text-[0.6875rem] text-muted">
          {group?.short_name || '田徑隊'} · {athlete.mainEvent || '未設主項'}
        </span>
      </div>

      <div className="space-y-3.5 p-4">
        {/* 基本檔案 */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xs border border-line bg-paper px-2.5 py-2">
            <div className="text-[0.625rem] text-muted">姓名／年級</div>
            <div className="mt-0.5 font-bold text-ink truncate">
              {athlete.name}
              {athlete.grade ? ` · ${athlete.grade}` : ''}
            </div>
          </div>
          <div className="rounded-xs border border-line bg-paper px-2.5 py-2">
            <div className="text-[0.625rem] text-muted">組別／主項</div>
            <div className="mt-0.5 font-bold text-ink truncate">
              {group?.short_name || '中長跑'} · {athlete.mainEvent || '未設'}
            </div>
          </div>
          <div className="rounded-xs border border-line bg-paper px-2.5 py-2">
            <div className="text-[0.625rem] text-muted">身高／體重</div>
            <div className="mt-0.5 font-mono font-bold text-ink">
              {heightCm} / {weightKg}
            </div>
          </div>
          <div className="rounded-xs border border-line bg-paper px-2.5 py-2">
            <div className="text-[0.625rem] text-muted">靜息心率／HRV 基準</div>
            <div className="mt-0.5 font-mono font-bold text-ink">
              {rhrBase} / {hrvMean}
            </div>
          </div>
        </div>

        {/* MAS / MSS / ASR 生理速度基準 */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold text-muted">
            <Gauge className="h-3.5 w-3.5 text-track" />
            速度與配速測驗基準（僅顯示實測資料）
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-xs border border-line bg-surface px-3 py-2">
              <div className="text-[0.625rem] text-muted">
                MAS 最大有氧速度（{MAS_METHOD_LABEL[athlete.masMethod] || '測驗'}）
              </div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-ink">
                {hasMas ? `${metrics.mas.toFixed(2)} m/s` : '待測'}
              </div>
              <div className="font-mono text-[0.6875rem] text-muted">
                {hasMas
                  ? `實測 ${formatMasRaw(athlete.masMethod, athlete.masValue)} · ${fmtPaceKm(metrics.mas)}/km`
                  : '補測後自動計算個人配速'}
              </div>
            </div>

            <div className="rounded-xs border border-line bg-surface px-3 py-2">
              <div className="text-[0.625rem] text-muted">
                MSS 最大衝刺速度（{MSS_METHOD_LABEL[athlete.mssMethod] || '測驗'}）
              </div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-ink">
                {hasMss ? `${metrics.mss.toFixed(2)} m/s` : '待測'}
              </div>
              <div className="font-mono text-[0.6875rem] text-muted">
                {hasMss
                  ? `實測 ${Number(athlete.mssValue).toFixed(2)} 秒`
                  : '補測後啟用 %MSS 與 %ASR'}
              </div>
            </div>

            <div className="rounded-xs border border-line bg-surface px-3 py-2">
              <div className="text-[0.625rem] text-muted">ASR 無氧速度儲備</div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-track">
                {hasAsr ? `${metrics.asr.toFixed(2)} m/s` : '待測'}
              </div>
              <div className="font-mono text-[0.6875rem] text-muted">
                {hasAsr
                  ? `比值 ${(metrics.mss / metrics.mas).toFixed(2)} · ${metrics.profile?.label || ''}`
                  : '需同時具備 MAS 與 MSS 實測'}
              </div>
            </div>
          </div>
        </div>

        {/* 個人最佳紀錄 PB 總覽 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[0.6875rem]">
            <span className="flex items-center gap-1.5 font-bold text-muted">
              <Award className="h-3.5 w-3.5 text-track" />
              個人最佳紀錄（PB）
            </span>
            <span className="font-mono text-muted">共 {pbList.length} 項</span>
          </div>
          {pbList.length === 0 ? (
            <div className="rounded-xs border border-dashed border-line bg-paper p-3 text-center text-[0.6875rem] text-muted">
              尚無個人最佳紀錄，待教練登錄正式賽事成績或檔案 PB 後自動顯示。
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {pbList.map((pb) => (
                <div key={pb.event} className="rounded-xs border border-line bg-paper px-2.5 py-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-ink">{pb.event}</span>
                    {pb.date && (
                      <span className="font-mono text-[0.625rem] text-muted">{pb.date}</span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-track">
                    {pb.mark}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
