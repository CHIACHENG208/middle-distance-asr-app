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
} from 'lucide-react';
import { callProtectedApi } from '../../services/supabaseClient';
import AuditLogTable from './staff/AuditLogTable';
import CreateStaffForm from './staff/CreateStaffForm';
import RoleTemplatesPanel from './staff/RoleTemplatesPanel';
import { PERM_LABELS, parseRoleChoice, roleChoiceOf, roleNameOf, roleOptions } from './staff/roleModel';


/**
 * mdjh 總管專屬：教練／防護員分權帳號管理與 Append-Only 資安稽核日誌檢視面板 (v4.0)
 */
export default function StaffManagementPanel({ trainingGroups = [], athletes = [], showToast }) {
  const [loading, setLoading] = useState(false);
  const [cutoverPending, setCutoverPending] = useState(false);
  const [coaches, setCoaches] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [roleTemplates, setRoleTemplates] = useState([]);
  const [tab, setTab] = useState('staff'); // 'staff' | 'roles' | 'audit'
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
      setRoleTemplates(Array.isArray(res.data?.roleTemplates) ? res.data.roleTemplates : []);
    } catch {
      setCutoverPending(true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchStaffList();
  }, [fetchStaffList]);

  const handleCreateStaff = async (payload) => {
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/manage-coaches', { action: 'create', ...payload });
      if (!res.ok) {
        showToast?.(res.data?.error || '新增帳號失敗', 'error');
        return false;
      }
      setIssuedCred({
        username: res.data.coach.username,
        initialPassword: res.data.initialPassword,
      });
      await fetchStaffList();
      showToast?.(`已建立帳號 ${res.data.coach.username}（首次登入強制改密碼）`);
      return true;
    } finally {
      setLoading(false);
    }
  };

  // 角色設定：新增、修改、刪除自訂角色
  const callRoleApi = async (body, successMsg) => {
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/manage-coaches', body);
      if (!res.ok) {
        showToast?.(res.data?.error || '角色設定失敗', 'error');
        return false;
      }
      await fetchStaffList();
      if (successMsg) showToast?.(successMsg);
      return true;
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
              依組別、角色與 5 項功能權限控管人員存取範圍，並留存不可修改的稽核紀錄
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {[
            { id: 'staff', label: `人員與權限 (${coaches.length})` },
            { id: 'roles', label: `角色設定 (${roleTemplates.length})` },
            { id: 'audit', label: `資安稽核日誌 (${auditLogs.length})` },
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`px-2.5 h-8 rounded-xs font-bold border ${
                tab === tb.id ? 'bg-ink text-white border-ink' : 'bg-paper text-ink border-line'
              }`}
            >
              {tb.label}
            </button>
          ))}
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
          <p className="text-[0.6875rem] leading-relaxed">
            請於 Netlify 設定 <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code>，並依序在 Supabase SQL Editor 執行{' '}
            <code className="font-mono font-bold">migration_v4_01_security_core.sql</code> 與{' '}
            <code className="font-mono font-bold">migration_v4_02_rls_lockdown.sql</code> 後重新登入，即可啟用完整人員分權與稽核日誌。
          </p>
        </div>
      )}

      {issuedCred && (
        <div className="p-3.5 rounded-xs bg-ink text-white flex flex-wrap items-center justify-between gap-3 font-mono">
          <div>
            <div className="text-[0.6875rem] text-split font-sans font-bold">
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

      {tab === 'staff' && (
        <div className="space-y-4">
          <CreateStaffForm
            trainingGroups={trainingGroups}
            roleTemplates={roleTemplates}
            loading={loading}
            onCreate={handleCreateStaff}
          />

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
                        className={`font-mono text-[0.625rem] px-2 py-0.5 rounded-xs font-extrabold uppercase ${
                          isRoot
                            ? 'bg-track text-white'
                            : c.role === 'physio'
                              ? 'bg-turf-tint text-turf border border-turf/40'
                              : 'bg-ink text-white'
                        }`}
                      >
                        {roleNameOf(c, roleTemplates)}
                      </span>
                      <span className="font-mono text-[0.6875rem] text-muted">
                        範圍：
                        {!c.allowed_group_ids
                          ? '全隊'
                          : c.allowed_group_ids
                              .map((gid) => trainingGroups.find((g) => g.id === gid)?.short_name || gid)
                              .join('、')}
                      </span>
                      {!c.is_active && (
                        <span className="px-2 py-0.5 rounded-xs bg-track text-white font-bold text-[0.625rem]">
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
                        <select
                          value={roleChoiceOf(c, roleTemplates)}
                          disabled={loading}
                          onChange={(e) =>
                            handleUpdateCoach(
                              c.id,
                              parseRoleChoice(e.target.value),
                              `已變更 ${c.username} 的角色`
                            )
                          }
                          className="h-7 px-2 rounded-xs border border-line bg-paper font-bold text-ink"
                          aria-label={`${c.username} 的角色`}
                        >
                          {roleOptions(roleTemplates).map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      )}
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
      )}

      {tab === 'roles' && (
        <RoleTemplatesPanel
          templates={roleTemplates}
          coaches={coaches}
          loading={loading}
          callRoleApi={callRoleApi}
        />
      )}

      {tab === 'audit' && (
        /* Append-Only 資安稽核日誌（台北時間、選手顯示姓名） */
        <AuditLogTable
          auditLogs={auditLogs}
          athletes={athletes}
          trainingGroups={trainingGroups}
          staff={coaches}
        />
      )}
    </section>
  );
}
