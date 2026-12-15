import { useMemo } from 'react';
import { buildAthleteIndex, describeAuditRow } from './auditLogModel';

/**
 * Append-Only 資安稽核日誌：時間一律為台北時間；選手顯示姓名、年級與組別
 */
export default function AuditLogTable({ auditLogs = [], athletes = [], trainingGroups = [], staff = [] }) {
  const rows = useMemo(() => {
    const athleteIndex = buildAthleteIndex(athletes, trainingGroups);
    const staffByUsername = new Map((staff || []).map((c) => [c.username, c]));
    return (auditLogs || []).map((log) => describeAuditRow(log, athleteIndex, staffByUsername));
  }, [auditLogs, athletes, trainingGroups, staff]);

  return (
    <div className="overflow-x-auto border border-line rounded-xs">
      <table className="w-full text-left border-collapse text-[0.6875rem]">
        <thead>
          <tr className="bg-ink text-white">
            <th className="py-2 px-2.5 whitespace-nowrap">時間（台北）</th>
            <th className="py-2 px-2.5">事件</th>
            <th className="py-2 px-2.5">操作者</th>
            <th className="py-2 px-2.5">對象</th>
            <th className="py-2 px-2.5 whitespace-nowrap">來源 IP 雜湊</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-surface">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-muted">
                尚無資安稽核紀錄
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id} className="spec-table-row align-top">
                <td className="py-1.5 px-2.5 whitespace-nowrap font-mono">{r.timeText}</td>
                <td className="py-1.5 px-2.5">
                  <div className="font-bold text-ink">{r.eventLabel}</div>
                  {r.eventCode && r.eventCode !== r.eventLabel && (
                    <div className="font-mono text-[0.625rem] text-muted">{r.eventCode}</div>
                  )}
                </td>
                <td className="py-1.5 px-2.5">{r.actor}</td>
                <td className="py-1.5 px-2.5">{r.target}</td>
                <td className="py-1.5 px-2.5 font-mono text-muted">{r.ipHash}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
