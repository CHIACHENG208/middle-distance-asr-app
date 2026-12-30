import { useMemo } from 'react';
import { AlertTriangle, Check, Search } from 'lucide-react';
import { evaluateInput } from '../../features/testing/evaluateInput';

// 按 Enter 跳到下一位，測驗現場不用一直點
const focusNextInput = (e) => {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
  e.preventDefault();
  const all = [...document.querySelectorAll('[data-test-input]')];
  all[all.indexOf(e.currentTarget) + 1]?.focus();
};

/** 一人一列填成績，右邊馬上換算；setup 是目前的項目、日期和計時方式 */
export default function TestEntryTable({ athletes, trainingGroups, grades, filter, onFilter, meta, setup, draftValues, onChange, pickedId, onPick }) {
  const groupMap = useMemo(() => new Map(trainingGroups.map((g) => [g.id, g.short_name])), [trainingGroups]);
  return (
    <div className="field-sheet overflow-hidden lg:col-span-2">
      <div data-guide="find" className="flex flex-wrap items-center gap-2 border-b border-line bg-paper p-3 text-sm">
        <div className="relative min-w-[150px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={filter.search}
            onChange={(e) => onFilter({ search: e.target.value })}
            aria-label="找選手"
            placeholder="姓名或座號"
            className="h-11 w-full rounded-xs border border-line bg-surface pl-9 pr-3 text-ink outline-none focus:border-track"
          />
        </div>
        <select
          value={filter.group}
          onChange={(e) => onFilter({ group: e.target.value })}
          className="h-11 rounded-xs border border-line bg-surface px-3 font-bold text-ink"
        >
          <option value="all">全部組別</option>
          {trainingGroups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <select
          value={filter.grade}
          onChange={(e) => onFilter({ grade: e.target.value })}
          className="h-11 rounded-xs border border-line bg-surface px-3 font-bold text-ink"
        >
          <option value="all">全部年級</option>
          {grades.map((gr) => (
            <option key={gr} value={gr}>{gr}</option>
          ))}
        </select>
      </div>

      <div data-guide="entry" className="overflow-x-auto">
        <table className="w-full text-left text-base">
          <thead className="border-b border-line bg-paper text-sm text-muted">
            <tr>
              <th className="px-3.5 py-2.5">選手</th>
              <th className="hidden px-3.5 py-2.5 sm:table-cell">組別</th>
              <th className="px-3.5 py-2.5">{meta.label}（{meta.unit}）</th>
              <th className="px-3.5 py-2.5">換算</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {athletes.map((ath) => {
              const val = draftValues[ath.id] || '';
              const check = val.trim() ? evaluateInput(setup, ath, val) : null;
              const isInvalid = Boolean(check && !check.ok);
              return (
                <tr
                  key={ath.id}
                  onClick={() => onPick(ath.id)}
                  className={`spec-table-row cursor-pointer ${
                    isInvalid
                      ? 'bg-alert-tint/60'
                      : pickedId === ath.id
                        ? 'bg-track-tint'
                        : ''
                  }`}
                >
                  <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-ink">
                    {ath.classSeat && (
                      <span className="mr-1.5 font-mono text-xs text-muted">
                        {ath.classSeat}
                      </span>
                    )}
                    {ath.name}
                    <span className="ml-1.5 text-xs font-normal text-muted">{ath.grade}</span>
                  </td>
                  <td className="hidden whitespace-nowrap px-3.5 py-2.5 text-sm text-muted sm:table-cell">
                    {groupMap.get(ath.groupId || 'distance') || '中長跑'}
                  </td>
                  <td className="px-3.5 py-2">
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => onChange(ath.id, e.target.value)}
                      aria-label={`${ath.name} ${meta.label}`}
                      aria-invalid={isInvalid || undefined}
                      data-test-input
                      data-test-invalid={isInvalid ? 'true' : undefined}
                      enterKeyHint="next"
                      onKeyDown={focusNextInput}
                      placeholder={meta.placeholder}
                      className={`h-11 w-36 rounded-xs border px-3 font-mono text-base font-bold text-ink num-precision outline-none ${
                        isInvalid
                          ? 'border-2 border-track bg-track-tint/40 focus:border-track'
                          : 'border-line bg-surface focus:border-track'
                      }`}
                    />
                  </td>
                  <td className="px-3.5 py-2.5 text-sm">
                    {!check ? (
                      <span className="text-muted">—</span>
                    ) : check.ok ? (
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-turf">
                        <Check className="h-4 w-4 shrink-0" />
                        {check.displaySummary}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-alert">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        {check.error}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
