import { useMemo, useState } from 'react';
import { Check, Copy, Users } from 'lucide-react';
import { copyTextToClipboard } from '../../../utils/clipboardFormatter';
import { normalizeWorkoutToV2 } from '../workoutAdapter';
import { buildGroupPrescriptionMatrix } from '../workoutFormatter';

export default function GroupPrescriptionMatrixView({ workout, athletes = [], defaultGroupId = '' }) {
  const [onlySameGroup, setOnlySameGroup] = useState(Boolean(defaultGroupId));
  const [copied, setCopied] = useState(false);

  const v2 = useMemo(() => normalizeWorkoutToV2(workout), [workout]);
  const targetAthletes = useMemo(() => {
    if (!onlySameGroup || !defaultGroupId) return athletes;
    const filtered = athletes.filter((a) => (a.groupId || 'distance') === defaultGroupId);
    return filtered.length > 0 ? filtered : athletes;
  }, [athletes, onlySameGroup, defaultGroupId]);

  const matrix = useMemo(
    () => buildGroupPrescriptionMatrix(v2, targetAthletes),
    [v2, targetAthletes]
  );

  const handleCopyMatrix = async () => {
    const header = `【#${v2.code || ''} ${v2.name}｜全組配速／配重對照表】`;
    const colLine = ['選手', ...matrix.columns.map((c) => c.label)].join(' ｜ ');
    const body = matrix.rows.map((r) => [r.name, ...r.values].join(' ｜ ')).join('\n');
    await copyTextToClipboard(`${header}\n${colLine}\n${body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (matrix.columns.length === 0) {
    return (
      <div className="rounded-xs border border-line bg-paper p-5 text-center text-xs text-muted">
        此課表為純核心／技術／增強式清單（無個別配速或 %1RM 配重差異），全員依統一組數執行即可。
      </div>
    );
  }

  return (
    <div className="space-y-3 text-xs num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-track" />
          <span className="font-bold text-ink">全組個人化配速／配重矩陣（{matrix.rows.length} 人）</span>
        </div>
        <div className="flex items-center gap-2">
          {defaultGroupId && (
            <label className="inline-flex items-center gap-1 font-bold text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={onlySameGroup}
                onChange={(e) => setOnlySameGroup(e.target.checked)}
                className="accent-[#C83E2B]"
              />
              僅看同組
            </label>
          )}
          <button
            type="button"
            onClick={handleCopyMatrix}
            className={`inline-flex h-7 items-center gap-1 rounded-xs px-2.5 font-bold text-white ${
              copied ? 'bg-turf' : 'bg-ink hover:bg-ink/90'
            }`}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? '已複製全組表' : '複製全組表'}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xs border border-line bg-surface">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-paper font-mono text-[0.625rem] text-muted">
              <th className="sticky left-0 bg-paper px-3 py-2 font-bold text-ink">選手</th>
              {matrix.columns.map((col) => (
                <th key={col.id} className="px-3 py-2 whitespace-nowrap">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {matrix.rows.map((row) => (
              <tr key={row.athleteId} className="hover:bg-paper/60">
                <td className="sticky left-0 bg-surface px-3 py-2 font-bold text-ink whitespace-nowrap">
                  {row.name}
                </td>
                {row.values.map((val, i) => (
                  <td key={i} className="px-3 py-2 font-mono font-bold text-track whitespace-nowrap">
                    {val}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
