import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { BASE_LEVELS, PERM_LABELS, countAccountsUsing } from './roleModel';
import { confirmAction } from '../../../components/common/ConfirmDialog';

/**
 * 角色設定（總管）：自訂角色名稱、資料層級與功能權限。
 * 修改角色的層級或權限，會套用到所有使用這個角色的帳號。
 */
export default function RoleTemplatesPanel({ templates = [], coaches = [], loading, callRoleApi }) {
  const [newName, setNewName] = useState('');
  const [newBase, setNewBase] = useState('coach');

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    const ok = await callRoleApi({ action: 'create_role', name, base_role: newBase }, `已新增角色「${name}」`);
    if (ok) setNewName('');
  };

  const remove = async (tpl) => {
    const n = countAccountsUsing(tpl.id, coaches);
    const detail = n > 0 ? `目前有 ${n} 個帳號使用這個角色；刪除後他們會保留目前的權限。` : '';
    const ok = await confirmAction({
      title: `要刪除角色「${tpl.name}」嗎？`,
      detail,
      confirmLabel: '刪除角色',
    });
    if (!ok) return;
    await callRoleApi({ action: 'delete_role', roleId: tpl.id }, `已刪除角色「${tpl.name}」`);
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xs border border-line bg-paper space-y-2">
        <div className="font-bold text-ink">新增角色</div>
        <p className="text-muted">
          角色名稱可以自訂，例如「助理教練」「隊醫」「體能教練」。資料層級決定能不能修改訓練資料；功能權限在建立後勾選。
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={newName}
            maxLength={20}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="角色名稱，例：助理教練"
            className="sm:col-span-2 h-11 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
          />
          <select
            value={newBase}
            onChange={(e) => setNewBase(e.target.value)}
            className="h-11 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
            aria-label="資料層級"
          >
            {BASE_LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}（{l.hint}）
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loading || !newName.trim()}
            onClick={create}
            className="inline-flex items-center justify-center gap-1 h-11 px-3 rounded-xs bg-track hover:bg-track-dark text-white font-bold disabled:opacity-45"
          >
            新增角色
          </button>
        </div>
      </div>

      {templates.length === 0 ? (
        <p className="p-4 text-center text-muted border border-dashed border-line rounded-xs">
          還沒有自訂角色。目前帳號使用內建的「分組教練」與「運動防護員」。
        </p>
      ) : (
        <div className="space-y-2">
          {templates.map((tpl) => {
            const perms = tpl.permissions || {};
            const used = countAccountsUsing(tpl.id, coaches);
            return (
              <div key={tpl.id} className="p-3.5 rounded-xs border border-line bg-surface space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-ink">{tpl.name}</span>
                    <span className="text-muted">使用中帳號：{used}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={tpl.base_role}
                      disabled={loading}
                      onChange={(e) =>
                        callRoleApi(
                          { action: 'update_role', roleId: tpl.id, base_role: e.target.value },
                          `已更新「${tpl.name}」的資料層級`
                        )
                      }
                      className="h-11 px-2 rounded-xs border border-line bg-paper font-bold text-ink"
                      aria-label={`${tpl.name} 的資料層級`}
                    >
                      {BASE_LEVELS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => remove(tpl)}
                      className="link-btn inline-flex items-center gap-1 px-2.5 h-11 rounded-xs border border-track/40 bg-track-tint text-track font-bold hover:bg-track hover:text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                      刪除
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line/70">
                  {PERM_LABELS.map((p) => (
                    <label
                      key={p.key}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xs bg-paper border border-line cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(perms[p.key])}
                        disabled={loading}
                        onChange={(e) =>
                          callRoleApi(
                            {
                              action: 'update_role',
                              roleId: tpl.id,
                              permissions: { [p.key]: e.target.checked },
                            },
                            `已更新「${tpl.name}」的權限（套用到 ${used} 個帳號）`
                          )
                        }
                        className="accent-track"
                      />
                      <span className="font-semibold text-ink">{p.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
