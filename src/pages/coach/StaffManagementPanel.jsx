import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { callProtectedApi } from '../../services/supabaseClient';

const PERM_LABELS = [
  { key: 'can_edit_athletes', label: '編輯選手資料' },
  { key: 'can_edit_plans', label: '編排課表／測驗' },
  { key: 'can_manage_consent', label: '登錄家長同意書' },
  { key: 'can_edit_config', label: '修改系統設定' },
  { key: 'can_export_data', label: '匯出個人資料 JSON' },
];

/**
 * mdjh 總管專屬：教練／防護員分權帳號管理與 Append-Only 資安稽核日誌檢視面板 (v4.0)
 */
export default function StaffManagementPanel({ trainingGroups = [], showToast }) {
  const [loading, setLoading] = useState(false);
  const [cutoverPending, setCutoverPending] = useState(false);
  const [coaches, setCoaches] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [showAuditTab, setShowAuditTab] = useState(false);

  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState('coach');
  const [newScopeAll, setNewScopeAll] = useState(false);
  const [newGroupIds, setNewGroupIds] = useState(['distance']);
  const [issuedCred, setIssuedCred] = useState(null); // { username, initialPassword }

  const fetchStaffList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/manage-coaches', { action: 'list' });
      if (res.status === 503 || res.data?.code === 'V4_CUTOVER_PENDING') {
        setCutoverPending(true);
        return;
      }
      if (!res.ok) {
        if (res.status !== 401) {
          showToast?.(res.data?.error || '載入人員清單失敗', 'error');
        }
        return;
      }
      setCutoverPending(false);
      setCoaches(Array.isArray(res.data?.coaches) ? res.data.coaches : []);
      setAuditLogs(Array.isArray(res.data?.auditLogs) ? res.data.auditLogs : []);
    } catch {
      setCutoverPending(true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchStaffList();
  }, [fetchStaffList]);

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (!newUsername.trim() || !newDisplayName.trim()) return;
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/manage-coaches', {
        action: 'create',
        username: newUsername.trim().toLowerCase(),
        display_name: newDisplayName.trim(),
        role: newRole,
        allowed_group_ids: newScopeAll ? null : newGroupIds,
      });
      if (!res.ok) {
        showToast?.(res.data?.error || '新增帳號失敗', 'error');
        return;
      }
      setIssuedCred({
        username: res.data.coach.username,
        initialPassword: res.data.initialPassword,
      });
      setNewUsername('');
      setNewDisplayName('');
      await fetchStaffList();
      showToast?.(`已建立帳號 ${res.data.coach.username}（首次登入強制改密碼）`);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateCoach = async (coachId, patch, successMsg) => {
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/manage-coaches', {
        action: 'update',
        coachId,
        ...patch,
      });
      if (!res.ok) {
        showToast?.(res.data?.error || '更新失敗', 'error');
        return;
      }
      await fetchStaffList();
      if (successMsg) showToast?.(successMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (coach) => {
    if (!window.confirm(`確定要重設「${coach.display_name} (${coach.username})」的密碼並踢出所有連線嗎？`)) {
      return;
    }
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/manage-coaches', {
        action: 'reset_password',
        coachId: coach.id,
      });
      if (!res.ok) {
        showToast?.(res.data?.error || '重設密碼失敗', 'error');
        return;
      }
      setIssuedCred({
        username: coach.username,
        initialPassword: res.data.initialPassword,
      });
      showToast?.(`已產生 ${coach.username} 臨時 10 碼密碼`);
    } finally {
      setLoading(false);
    }
  };

  const handleUnlock = async (coach) => {
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/manage-coaches', {
        action: 'unlock',
        coachId: coach.id,
      });
      if (res.ok) {
        showToast?.(`已解除 ${coach.username} 登入頻率鎖定`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="field-sheet p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-track" />
          <div>
            <h2 className="font-editorial-title text-sm font-bold text-ink">
              教練／防護員分權管理與資安稽核日誌（mdjh 總管專區）
            </h2>
            <p className="text-xs text-muted">
              依專項組別與 5 項細部權限控管教練及運動防護員存取邊界，並留存不可竄改之稽核軌跡
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAuditTab(false)}
            className={`px-2.5 h-8 rounded-xs font-bold border ${
              !showAuditTab ? 'bg-ink text-white border-ink' : 'bg-paper text-ink border-line'
            }`}
          >
            人員與權限 ({coaches.length})
          </button>
          <button
            type="button"
            onClick={() => setShowAuditTab(true)}
            className={`px-2.5 h-8 rounded-xs font-bold border ${
              showAuditTab ? 'bg-ink text-white border-ink' : 'bg-paper text-ink border-line'
            }`}
          >
            資安稽核日誌 ({auditLogs.length})
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={fetchStaffList}
            className="p-2 rounded-xs border border-line bg-surface hover:bg-subtle text-ink"
            title="重新整理"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {cutoverPending && (
        <div className="p-3.5 rounded-xs bg-sand-tint border-l-4 border-sand text-sand space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>v4.0 後端鑑權待完成上線切換（Cutover Step 1–5）</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            請於 Netlify 設定 <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code>，並依序在 Supabase SQL Editor 執行{' '}
            <code className="font-mono font-bold">migration_v4_01_security_core.sql</code> 與{' '}
            <code className="font-mono font-bold">migration_v4_02_rls_lockdown.sql</code> 後重新登入，即可啟用完整人員分權與稽核日誌。
          </p>
        </div>
      )}

      {issuedCred && (
        <div className="p-3.5 rounded-xs bg-ink text-white flex flex-wrap items-center justify-between gap-3 font-mono">
          <div>
            <div className="text-[11px] text-split font-sans font-bold">
              臨時初始密碼（僅顯示本次，請複製交付當事人）
            </div>
            <div className="mt-1 text-sm">
              帳號：<strong>{issuedCred.username}</strong> ｜ 臨時密碼：
              <strong className="text-split text-base tracking-wider ml-1">
                {issuedCred.initialPassword}
              </strong>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `明德田徑後台帳號：${issuedCred.username}\n臨時密碼：${issuedCred.initialPassword}（首次登入須改為 10 碼以上英數密碼）`
                );
                showToast?.('已複製帳號與臨時密碼');
              }}
              className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white font-sans font-bold"
            >
              <Copy className="w-3.5 h-3.5" />
              複製帳密
            </button>
            <button
              type="button"
              onClick={() => setIssuedCred(null)}
              className="px-2.5 h-8 rounded-xs bg-white/10 text-white/80 font-sans font-bold"
            >
              關閉
            </button>
          </div>
        </div>
      )}

      {!showAuditTab ? (
        <div className="space-y-4">
          {/* 新增分組教練／運動防護員 */}
          <div className="p-4 rounded-xs border border-line bg-paper space-y-3">
            <div className="font-bold text-ink flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-track" />
              <span>新增分組教練或運動防護員帳號</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="text-muted font-bold">登入帳號（英數）*</span>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="如 coach_jumps"
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="text-muted font-bold">顯示姓名／職稱 *</span>
                <input
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="如 李教練（跳部）"
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="text-muted font-bold">系統角色</span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
                >
                  <option value="coach">分組教練 (coach)</option>
                  <option value="physio">運動防護員 (physio 唯讀／紅旗)</option>
                </select>
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={loading || !newUsername.trim() || !newDisplayName.trim()}
                  onClick={handleCreateStaff}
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
                  checked={newScopeAll}
                  onChange={(e) => setNewScopeAll(e.target.checked)}
                  className="accent-track"
                />
                <span>全隊所有組別</span>
              </label>
              {!newScopeAll &&
                trainingGroups.map((g) => {
                  const checked = newGroupIds.includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs border cursor-pointer font-bold ${
                        checked
                          ? 'bg-ink text-white border-ink'
                          : 'bg-surface text-muted border-line'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setNewGroupIds((prev) =>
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

          {/* 帳號清單 */}
          <div className="space-y-2">
            {coaches.map((c) => {
              const isRoot = c.username === 'mdjh' || c.role === 'super_admin';
              const perms = c.permissions || {};
              return (
                <div
                  key={c.id}
                  className={`p-3.5 rounded-xs border ${
                    c.is_active ? 'border-line bg-surface' : 'border-track/40 bg-track-tint/30 opacity-80'
                  } space-y-2.5`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-ink">{c.display_name}</span>
                      <span className="font-mono px-2 py-0.5 rounded-xs bg-paper border border-line font-bold">
                        @{c.username}
                      </span>
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-xs font-extrabold uppercase ${
                          isRoot
                            ? 'bg-track text-white'
                            : c.role === 'physio'
                              ? 'bg-turf-tint text-turf border border-turf/40'
                              : 'bg-ink text-white'
                        }`}
                      >
                        {c.role}
                      </span>
                      <span className="font-mono text-[11px] text-muted">
                        範圍：
                        {!c.allowed_group_ids
                          ? '全隊'
                          : c.allowed_group_ids
                              .map((gid) => trainingGroups.find((g) => g.id === gid)?.short_name || gid)
                              .join('、')}
                      </span>
                      {!c.is_active && (
                        <span className="px-2 py-0.5 rounded-xs bg-track text-white font-bold text-[10px]">
                          已停權
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleUnlock(c)}
                        className="inline-flex items-center gap-1 px-2.5 h-7 rounded-xs border border-line bg-paper hover:bg-subtle text-ink font-bold"
                        title="解除錯誤鎖定"
                      >
                        <Unlock className="w-3 h-3" />
                        解鎖
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleResetPassword(c)}
                        className="inline-flex items-center gap-1 px-2.5 h-7 rounded-xs border border-line bg-paper hover:bg-subtle text-ink font-bold"
                      >
                        <KeyRound className="w-3 h-3 text-sand" />
                        重設密碼
                      </button>
                      {!isRoot && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            handleUpdateCoach(
                              c.id,
                              { is_active: !c.is_active },
                              c.is_active ? `已停用 ${c.username} 並踢出連線` : `已重新啟用 ${c.username}`
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-xs font-bold ${
                            c.is_active
                              ? 'bg-track-tint text-track border border-track/40 hover:bg-track hover:text-white'
                              : 'bg-turf text-white'
                          }`}
                        >
                          {c.is_active ? (
                            <>
                              <Ban className="w-3 h-3" />
                              停權
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              啟用
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {!isRoot && (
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
                              handleUpdateCoach(
                                c.id,
                                { permissions: { [p.key]: e.target.checked } },
                                `已更新 ${c.username} 權限設定`
                              )
                            }
                            className="accent-track"
                          />
                          <span className="font-semibold text-ink">{p.label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Append-Only 資安稽核日誌 */
        <div className="overflow-x-auto border border-line rounded-xs">
          <table className="w-full text-left border-collapse font-mono text-[11px]">
            <thead>
              <tr className="bg-ink text-white">
                <th className="py-2 px-2.5">UTC 時間</th>
                <th className="py-2 px-2.5">事件代碼</th>
                <th className="py-2 px-2.5">角色／帳號</th>
                <th className="py-2 px-2.5">來源 IP 雜湊</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-surface">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-muted font-sans">
                    尚無資安稽核紀錄
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="spec-table-row">
                    <td className="py-1.5 px-2.5 whitespace-nowrap">
                      {String(log.occurred_at || '').slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-1.5 px-2.5 font-bold text-ink">{log.event_type}</td>
                    <td className="py-1.5 px-2.5">
                      {log.actor_role} {log.actor_label ? `(${log.actor_label})` : ''}
                    </td>
                    <td className="py-1.5 px-2.5 text-muted">{log.source_ip_hash || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
