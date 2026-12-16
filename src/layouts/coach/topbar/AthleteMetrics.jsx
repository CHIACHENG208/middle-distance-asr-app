import { Menu } from 'lucide-react';
import { GROUP_BADGE_DARK } from '../../../data/defaultGroups';
import { AthleteBibBadge } from '../../../components/ui/TrackPrimitives';
import { useApp } from '../../../contexts/AppContext';
import { readLayoutSettings } from '../layoutSettings';
import { fmtSpeedWithUnit } from '../../../engine/core/baselineStatus';

// 頂部狀態條左半：選手號碼布、姓名、組別，以及依組別變動的核心指標
export default function AthleteMetrics({ onOpenMenu }) {
  const { currentAthlete, currentGroup, currentMetrics, fullPhysiology, appConfig } = useApp();
  const { headerDensity } = readLayoutSettings(appConfig);
  const groupId = currentAthlete?.groupId || 'distance';
  const groupBadgeCls = GROUP_BADGE_DARK[currentGroup?.color] || GROUP_BADGE_DARK.blue;
  const spec = currentAthlete?.specialtyMetrics || {};
  const cnsStatusText =
    fullPhysiology.subjective.doms >= 3 || fullPhysiology.hrv.hrvStatus === 'red' ? 'CNS 疲勞注意' : 'CNS 正常';
  return (
              <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar lg:flex-wrap lg:overflow-visible">
                <button
                  type="button"
                  onClick={() => onOpenMenu?.()}
                  className="lg:hidden min-h-[34px] min-w-[34px] p-1.5 rounded-xs bg-white/10 text-white hover:bg-white/20 shrink-0 flex items-center justify-center"
                  aria-label="開啟功能選單"
                >
                  <Menu className="w-4 h-4" />
                </button>

                <span className="shrink-0">
                  <AthleteBibBadge
                    code="MD"
                    number={currentAthlete.classSeat || currentAthlete.grade || 'ATH'}
                    dark
                  />
                </span>

                <span className="font-editorial-title text-sm font-bold tracking-tight shrink-0 whitespace-nowrap">
                  {currentAthlete.name}
                  {currentAthlete.grade && (
                    <span className="ml-1 font-sans text-[0.6875rem] font-semibold text-white/60">
                      {currentAthlete.grade}
                    </span>
                  )}
                </span>

                <span
                  className={`shrink-0 min-h-[28px] lg:min-h-0 inline-flex items-center px-2 py-0.5 rounded-xs text-[0.625rem] font-bold border whitespace-nowrap ${groupBadgeCls}`}
                >
                  {currentGroup?.name || '中長跑組'} · {currentAthlete.mainEvent}
                </span>

                {currentAthlete.mssStatus === 'estimated' && (
                  <span
                    className="hidden xl:inline px-2 py-0.5 rounded-xs bg-split/20 text-split border border-split/35 text-[0.625rem] font-bold"
                    title="尚未完成 30m 飛躍跑實測，目前採用預設估計值"
                  >
                    MSS 待補測
                  </span>
                )}

                {/* 依組別動態呈現核心指標 */}
                {groupId === 'sprint' ? (
                  <>
                    <span className="hidden sm:inline px-2 py-0.5 rounded-xs bg-white/10 text-split font-mono font-semibold">
                      MSS {fmtSpeedWithUnit(currentMetrics.mss, currentMetrics.pendingLabel)}
                    </span>
                    <span className="hidden md:inline px-2 py-0.5 rounded-xs bg-white/10 text-white/90 font-mono font-semibold">
                      30m飛躍 {spec.fly30m || currentAthlete.mssValue ? `${spec.fly30m || currentAthlete.mssValue}s` : '待測'}
                    </span>
                    {fullPhysiology.biomechanics.gctMs > 0 && (
                      <span className="hidden sm:inline px-2 py-0.5 rounded-xs bg-white/10 text-white/85 font-mono font-semibold">
                        GCT {fullPhysiology.biomechanics.gctMs} ms
                      </span>
                    )}
                    <span className="hidden lg:inline px-2 py-0.5 rounded-xs bg-white/10 text-split font-semibold">
                      {cnsStatusText}
                    </span>
                  </>
                ) : groupId === 'jumps' ? (
                  <>
                    <span className="hidden sm:inline px-2 py-0.5 rounded-xs bg-white/10 text-split font-mono font-semibold">
                      助跑 MSS {spec.approachMss ? `${spec.approachMss} m/s` : fmtSpeedWithUnit(currentMetrics.mss, currentMetrics.pendingLabel)}
                    </span>
                    <span className="hidden md:inline px-2 py-0.5 rounded-xs bg-white/10 text-white/90 font-mono font-semibold">
                      LSS {fullPhysiology.biomechanics.effectiveLss ?? '--'} kN/m
                    </span>
                    {spec.rsi && (
                      <span className="hidden sm:inline px-2 py-0.5 rounded-xs bg-white/10 text-white/85 font-mono font-semibold">
                        RSI {spec.rsi}
                      </span>
                    )}
                    <span className="hidden lg:inline px-2 py-0.5 rounded-xs bg-white/10 text-white/85 font-semibold">
                      {cnsStatusText} · DOMS {fullPhysiology.subjective.doms ?? '—'}/5
                    </span>
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline px-2 py-0.5 rounded-xs bg-white/10 text-[#9FE3BE] font-mono font-semibold">
                      MAS {fmtSpeedWithUnit(currentMetrics.mas, currentMetrics.pendingLabel)}
                      {Number.isFinite(currentMetrics.mas) ? ` (${currentMetrics.masPaceKm})` : ''}
                    </span>
                    <span className="hidden md:inline px-2 py-0.5 rounded-xs bg-white/10 text-split font-mono font-semibold">
                      MSS {fmtSpeedWithUnit(currentMetrics.mss, currentMetrics.pendingLabel)}
                    </span>
                    <span className="hidden sm:inline px-2 py-0.5 rounded-xs bg-white/10 text-white/85 font-mono font-semibold">
                      ASR {fmtSpeedWithUnit(currentMetrics.asr, currentMetrics.pendingLabel)}
                    </span>
                  </>
                )}

                {headerDensity === 'full' &&
                  Array.isArray(currentAthlete.personalBests) &&
                  currentAthlete.personalBests.length > 0 && (
                    <span className="hidden lg:inline text-[0.6875rem] text-white/75 font-mono">
                      PB：{currentAthlete.personalBests.map((p) => `${p.event} ${p.mark}`).join(' / ')}
                    </span>
                  )}
              </div>
  );
}
