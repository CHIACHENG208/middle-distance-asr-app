import { AlertTriangle, CheckCircle2, CheckSquare, Info, Square, Trash2, XCircle } from 'lucide-react';

const STATUS_BADGE = {
  imported: {
    label: '新增匯入',
    className: 'bg-turf-tint text-turf border-turf/35',
  },
  updated: {
    label: '已更新',
    className: 'bg-paper text-ink border-line',
  },
  skipped: {
    label: '已略過',
    className: 'bg-subtle text-muted border-line',
  },
  removed: {
    label: '已移除',
    className: 'bg-track-tint text-track border-track/40',
  },
  forced: {
    label: '仍要匯入',
    className: 'bg-sand-tint text-sand border-sand/40',
  },
};

function getSanitySummary(item) {
  if (item.status === 'skipped') {
    return {
      level: 'skipped',
      label: '類型略過',
      icon: Info,
      badgeClass: 'text-muted bg-subtle border border-line',
    };
  }
  const checks = Array.isArray(item.checks) ? item.checks : [];
  if (checks.some((c) => c.level === 'error')) {
    return {
      level: 'error',
      label: '資料異常',
      icon: XCircle,
      badgeClass: 'text-track bg-track-tint border border-track/40',
    };
  }
  if (checks.some((c) => c.level === 'warn')) {
    return {
      level: 'warn',
      label: '部分缺值',
      icon: AlertTriangle,
      badgeClass: 'text-sand bg-sand-tint border border-sand/40',
    };
  }
  return {
    level: 'ok',
    label: '沒問題',
    icon: CheckCircle2,
    badgeClass: 'text-turf bg-turf-tint border border-turf/35',
  };
}

/** 可以勾選、修改和移除的：已經進到訓練紀錄的才算 */
export const canRemove = (item) => item.status === 'imported' || item.status === 'updated' || item.status === 'forced';

/** 一筆手錶活動：數值、狀態、檢查結果和修改按鈕 */
export default function AuditItemRow({ item, checked, onToggle, onEdit, onRemove, onForceImport }) {
  const badge = STATUS_BADGE[item.status] || STATUS_BADGE.imported;
  const sanity = getSanitySummary(item);
  const SanityIcon = sanity.icon;
  const canSelect = canRemove(item);
  return (
    <tr
      className={`spec-table-row ${
        sanity.level === 'error'
          ? 'bg-track-tint/40'
          : item.status === 'removed'
            ? 'opacity-50 bg-paper'
            : ''
      }`}
    >
      <td className="py-2.5 px-2.5 text-center align-top">
        {canSelect ? (
          <button
            type="button"
            onClick={() => onToggle(item.external_id)}
            className="text-muted hover:text-track"
          >
            {checked ? (
              <CheckSquare className="w-4 h-4 text-track" />
            ) : (
              <Square className="w-4 h-4" />
            )}
          </button>
        ) : (
          <span className="text-muted">—</span>
        )}
      </td>
      <td className="py-2.5 px-2.5 font-mono text-ink whitespace-nowrap align-top">
        {item.date}
      </td>
      <td className="py-2.5 px-2.5 align-top">
        <div className="font-bold text-ink">{item.title}</div>
        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded-xs bg-paper border border-line text-[0.625rem] font-mono text-muted">
          {item.activity_type}
        </span>
      </td>
      <td className="py-2.5 px-2.5 font-mono text-ink whitespace-nowrap align-top">
        <div>
          {item.summary?.distance_km ?? 0} km · {item.summary?.duration_min ?? 0} min
        </div>
        <div className="text-[0.6875rem] text-muted">
          HR {item.summary?.avg_hr ? `${item.summary.avg_hr} bpm` : '無'} · HRV{' '}
          {item.summary?.hrv_ms ? `${item.summary.hrv_ms} ms` : '無'}
        </div>
      </td>
      <td className="py-2.5 px-2.5 whitespace-nowrap align-top">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-xs border text-[0.6875rem] font-bold ${badge.className}`}
        >
          {badge.label}
        </span>
      </td>
      <td className="py-2.5 px-2.5 align-top">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[0.6875rem] font-bold ${sanity.badgeClass}`}
        >
          <SanityIcon className="w-3.5 h-3.5 shrink-0" />
          {sanity.label}
        </span>
        {(item.checks || []).length > 0 && (
          <ul className="mt-1 space-y-0.5">
            {item.checks.map((chk, cIdx) => (
              <li
                key={cIdx}
                className={`text-[0.6875rem] leading-snug ${
                  chk.level === 'error'
                    ? 'text-track font-semibold'
                    : chk.level === 'warn'
                      ? 'text-sand'
                      : 'text-muted'
                }`}
              >
                • {chk.msg}
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className="py-2.5 px-2.5 text-right whitespace-nowrap align-top">
        <div className="row-btns inline-flex items-center gap-1">
          {canSelect && (
            <>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-line bg-surface hover:bg-subtle text-[0.6875rem] font-bold text-ink"
              >
                編輯數值
              </button>
              <button
                type="button"
                onClick={() => onRemove && onRemove([item.external_id])}
                className="link-btn inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-track/35 bg-track-tint hover:bg-track hover:text-white text-[0.6875rem] font-bold text-track transition"
              >
                <Trash2 className="w-3 h-3" />
                移除
              </button>
            </>
          )}
          {item.status === 'skipped' && onForceImport && (
            <button
              type="button"
              onClick={() => onForceImport(item)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-sand hover:opacity-90 text-white text-[0.6875rem] font-bold"
            >
              仍要匯入
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
