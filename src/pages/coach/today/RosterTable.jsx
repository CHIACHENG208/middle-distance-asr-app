import { Check } from 'lucide-react';
import { GROUP_BADGE_LIGHT } from '../../../data/defaultGroups';
import { AthleteBibBadge } from '../../../components/ui/TrackPrimitives';
import DailyActionChip from '../../../components/common/DailyActionChip';
import TrialScore from './TrialScore';

// 全隊名單：7 欄。狀態分為試行，只給教練對照。詳細指標（MAS、CTL/ATL、HRV、Garmin）在個人監控頁，不擠在這裡
export default function RosterTable({ rows, thresholds, trainingGroups, onOpenAthlete, onAssignGroup, onOpenResults, onQuickCheckin }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-collapse text-left text-xs num-precision">
        <thead>
          <tr className="border-b border-line bg-surface font-mono text-[0.625rem] font-bold uppercase tracking-wider text-muted">
            <th className="px-3 py-2.5">選手</th>
            <th className="px-3 py-2.5">今日建議</th>
            <th className="px-3 py-2.5">
              狀態分（試行）
              <div className="font-normal normal-case tracking-normal">對照用，不影響課表</div>
            </th>
            <th className="px-3 py-2.5">今日回報</th>
            <th className="px-3 py-2.5">本週負荷</th>
            <th className="px-3 py-2.5">主項最佳</th>
            <th className="px-3 py-2.5 text-right" aria-label="操作" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="py-10 text-center text-muted">
                沒有符合篩選條件的選手
              </td>
            </tr>
          )}
          {rows.map((row, idx) => (
            <RosterRow
              key={row.athlete.id}
              row={row}
              idx={idx}
              thresholds={thresholds}
              trainingGroups={trainingGroups}
              onOpenAthlete={onOpenAthlete}
              onAssignGroup={onAssignGroup}
              onOpenResults={onOpenResults}
              onQuickCheckin={onQuickCheckin}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RosterRow({ row, idx, thresholds, trainingGroups, onOpenAthlete, onAssignGroup, onOpenResults, onQuickCheckin }) {
  const { athlete, phys, compliance, qualGap, reason, checkedIn } = row;
  const readiness = phys.readinessEval;
  const group = trainingGroups.find((g) => g.id === (athlete.groupId || 'distance'));

  return (
    <tr className={row.attention ? 'bg-track-tint/40' : ''}>
      <td className="px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <AthleteBibBadge code="MD" number={athlete.classSeat || String(idx + 1).padStart(2, '0')} />
          <span className="font-bold text-ink">{athlete.name}</span>
          <select
            aria-label={`調整 ${athlete.name} 所屬組別`}
            value={athlete.groupId || 'distance'}
            onChange={(e) => onAssignGroup(athlete, e.target.value)}
            className={`cursor-pointer rounded-xs border px-1.5 py-0.5 text-[0.625rem] font-bold outline-none ${
              GROUP_BADGE_LIGHT[group?.color] || GROUP_BADGE_LIGHT.blue
            }`}
          >
            {trainingGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.short_name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-0.5 text-[0.6875rem] text-muted">
          {athlete.mainEvent}
          {athlete.grade ? ` · ${athlete.grade}` : ''}
        </div>
      </td>

      <td className="px-3 py-2.5">
        <DailyActionChip action={phys.dailyAction} fallbackScore={readiness.scoreText ?? readiness.readinessScore} />
        {reason && !phys.dailyAction && <div className="mt-0.5 text-[0.6875rem] font-bold text-track">{reason}</div>}
      </td>

      <td className="px-3 py-2.5 align-top">
        <TrialScore {...row.trial} />
      </td>

      <td className="px-3 py-2.5">
        {row.leaveInfo ? (
          <span className="inline-flex items-center rounded-xs border border-sand/45 bg-sand-tint px-2 py-0.5 text-[0.6875rem] font-bold text-sand">
            請假 · {row.leaveInfo.label}
          </span>
        ) : checkedIn || row.preChecked ? (
          <ReportStatus label="今日" done />
        ) : (
          <div className="space-y-1">
            <ReportStatus label="今日" done={false} />
            {onQuickCheckin && (
              <button
                type="button"
                onClick={() => onQuickCheckin(athlete)}
                className="rounded-xs border border-line bg-paper px-2 py-0.5 text-[0.6875rem] font-bold text-track hover:border-track hover:bg-track-tint"
              >
                3秒代填
              </button>
            )}
          </div>
        )}
        {row.painEntries?.length > 0 && (
          <div className="mt-0.5 text-[0.6875rem] font-bold text-track">痛點 {row.painEntries.length} 處</div>
        )}
      </td>

      <td className="px-3 py-2.5">
        {compliance.hasPlan && compliance.compliancePct !== null ? (
          <div className="font-mono font-bold text-ink">{compliance.compliancePct}%</div>
        ) : (
          <div className="font-mono text-muted">未排表</div>
        )}
        <span
          className={`mt-0.5 inline-block rounded-xs border px-1.5 py-0.5 font-mono text-[0.6875rem] font-extrabold ${acwrTone(
            phys.pmc,
            thresholds
          )}`}
        >
          {phys.pmc.buildingPhase
            ? '負荷建立期'
            : phys.pmc.loadUnreadable
              ? '強度資料不足'
              : `負荷變化 ${phys.pmc.acwr.toFixed(2)}`}
        </span>
      </td>

      <td className="px-3 py-2.5 font-mono">
        {qualGap?.bestMarkValue ? (
          <>
            <div className="font-bold text-ink">{qualGap.bestFormatted}</div>
            <div className={`text-[0.625rem] font-bold ${qualGap.qualified ? 'text-turf' : 'text-track'}`}>
              {qualGap.shortBadge}
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onOpenResults(athlete.id)}
            className="text-[0.6875rem] text-muted underline underline-offset-2 hover:text-track"
          >
            登錄 PB
          </button>
        )}
      </td>

      <td className="px-3 py-2.5 text-right">
        <button
          type="button"
          onClick={() => onOpenAthlete(athlete.id)}
          className="h-8 rounded-xs border border-line bg-surface px-3 text-[0.75rem] font-bold text-ink hover:bg-ink hover:text-white"
        >
          查看
        </button>
      </td>
    </tr>
  );
}

function ReportStatus({ label, done }) {
  return (
    <div className={`flex items-center gap-1 whitespace-nowrap font-bold ${done ? 'text-turf' : 'text-muted'}`}>
      {done && <Check className="h-3.5 w-3.5" />}
      {label}
      {done ? '已填' : '未填'}
    </div>
  );
}

function acwrTone(pmc, thresholds) {
  if (pmc.buildingPhase || pmc.loadUnreadable) return 'border-line bg-paper text-muted';
  const value = pmc.acwr;
  if (value > thresholds.acwr_danger) return 'border-track/45 bg-track-tint text-track';
  if (value > thresholds.acwr_warning) return 'border-sand/45 bg-sand-tint text-sand';
  return 'border-turf/35 bg-turf-tint text-turf';
}
