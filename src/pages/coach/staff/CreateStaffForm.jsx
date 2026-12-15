import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { parseRoleChoice, roleOptions } from './roleModel';

/**
 * 新增教練／防護員帳號。角色可選內建或總管自訂的角色。
 * onCreate(payload) 回傳 true 代表建立成功，表單會清空。
 */
export default function CreateStaffForm({ trainingGroups = [], roleTemplates = [], loading, onCreate }) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [roleChoice, setRoleChoice] = useState('builtin:coach');
  const [scopeAll, setScopeAll] = useState(false);
  const [groupIds, setGroupIds] = useState(['distance']);

  const canSubmit = !loading && username.trim() && displayName.trim();

  const submit = async () => {
    if (!canSubmit) return;
    const choice = parseRoleChoice(roleChoice);
    const ok = await onCreate({
      username: username.trim().toLowerCase(),
      display_name: displayName.trim(),
      // 自訂角色時，後端會改用角色的資料層級
      role: choice.role || 'coach',
      ...(choice.role_template_id ? { role_template_id: choice.role_template_id } : {}),
      allowed_group_ids: scopeAll ? null : groupIds,
    });
    if (ok) {
      setUsername('');
      setDisplayName('');
    }
  };

  return (
    <div className="p-4 rounded-xs border border-line bg-paper space-y-3">
      <div className="font-bold text-ink flex items-center gap-1.5">
        <UserPlus className="w-4 h-4 text-track" />
        <span>新增教練、防護員或其他人員帳號</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <label className="space-y-1">
          <span className="text-muted font-bold">登入帳號（英數）*</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="如 coach_jumps"
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-bold">顯示姓名／職稱 *</span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="如 李教練（跳部）"
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-bold">角色</span>
          <select
            value={roleChoice}
            onChange={(e) => setRoleChoice(e.target.value)}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
          >
            {roleOptions(roleTemplates).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={submit}
            className="w-full h-9 px-3 rounded-xs bg-track hover:bg-track-dark text-white font-bold disabled:opacity-45"
          >
            建立並配發臨時密碼
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="font-bold text-muted">授權可存取組別：</span>
        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-surface border border-line cursor-pointer font-bold">
          <input
            type="checkbox"
            checked={scopeAll}
            onChange={(e) => setScopeAll(e.target.checked)}
            className="accent-track"
          />
          <span>全隊所有組別</span>
        </label>
        {!scopeAll &&
          trainingGroups.map((g) => {
            const checked = groupIds.includes(g.id);
            return (
              <label
                key={g.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs border cursor-pointer font-bold ${
                  checked ? 'bg-ink text-white border-ink' : 'bg-surface text-muted border-line'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    setGroupIds((prev) =>
                      e.target.checked
                        ? [...prev, g.id]
                        : prev.length > 1
                          ? prev.filter((id) => id !== g.id)
                          : prev
                    );
                  }}
                  className="accent-track"
                />
                <span>{g.name}</span>
              </label>
            );
          })}
      </div>
    </div>
  );
}
