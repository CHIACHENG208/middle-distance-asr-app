import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { LEGAL_POLICY_VERSION } from '../constants/legalTexts';
import {
  callProtectedApi,
  fetchAthleteConsents,
  insertAthleteConsent,
  revokeAthleteConsent,
} from '../services/supabaseClient';
import { todayTaipei } from '../utils/taipeiDate';

/**
 * 法定代理人同意書登錄、6 碼開通碼配發與離隊個資處置彈窗 (v4.0)
 */
export default function ConsentStatusModal({
  open,
  athlete,
  coachProfile,
  onClose,
  onAthleteLifecycleChanged,
  showToast,
}) {
  const [loading, setLoading] = useState(false);
  const [consents, setConsents] = useState([]);
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('法定代理人（父母）');
  const [paperRefNo, setPaperRefNo] = useState('');
  const [allowWearableSync, setAllowWearableSync] = useState(false);
  const [postGradAction, setPostGradAction] = useState('anonymize');

  const [confirmLifecycleMode, setConfirmLifecycleMode] = useState(null); // 'anonymize' | 'hard_delete'
  const [confirmText, setConfirmText] = useState('');

  const isSuperAdmin = coachProfile?.role === 'super_admin';
  const canManageConsent =
    isSuperAdmin || Boolean(coachProfile?.permissions?.can_manage_consent);
  const canExportData =
    isSuperAdmin || Boolean(coachProfile?.permissions?.can_export_data);

  const loadConsents = async () => {
    if (!athlete?.id) return;
    setLoading(true);
    try {
      const list = await fetchAthleteConsents(athlete.id);
      setConsents(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && athlete?.id) {
      setConfirmLifecycleMode(null);
      setConfirmText('');
      loadConsents();
    }
  }, [open, athlete?.id]);

  if (!open || !athlete) return null;

  const activeConsent = consents.find((c) => !c.revoked_at) || null;

  const handleSaveConsent = async (e) => {
    e.preventDefault();
    if (!guardianName.trim()) {
      showToast?.('請填寫法定代理人姓名', 'error');
      return;
    }
    setLoading(true);
    try {
      await insertAthleteConsent({
        athlete_id: athlete.id,
        policy_version: LEGAL_POLICY_VERSION,
        consent_channel: 'paper_verified_by_coach',
        guardian_name: guardianName.trim(),
        guardian_relation: guardianRelation.trim() || '法定代理人',
        allow_wearable_sync: Boolean(allowWearableSync),
        post_graduation_action: postGradAction,
        paper_ref_no: paperRefNo.trim() || null,
        verified_by: coachProfile?.id || null,
      });
      setGuardianName('');
      setPaperRefNo('');
      await loadConsents();
      onAthleteLifecycleChanged?.({
        type: 'consent_updated',
        athleteId: athlete.id,
        hasConsent: true,
        allowWearableSync: Boolean(allowWearableSync),
      });
      showToast?.(`已登錄 ${athlete.name} 之紙本法定代理人同意書`);
    } catch (err) {
      showToast?.(err?.message || '登錄同意書失敗，請確認已執行 v4.0 SQL 腳本', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (consentId) => {
    if (!window.confirm(`確定要撤回「${athlete.name}」的家長同意狀態嗎？撤回後該生將鎖定生理回報與穿戴同步。`)) {
      return;
    }
    setLoading(true);
    try {
      await revokeAthleteConsent(consentId);
      await loadConsents();
      onAthleteLifecycleChanged?.({
        type: 'consent_updated',
        athleteId: athlete.id,
        hasConsent: false,
        allowWearableSync: false,
      });
      showToast?.(`已撤回 ${athlete.name} 之同意紀錄`);
    } catch (err) {
      showToast?.(err?.message || '撤回同意紀錄失敗', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPin = async () => {
    if (!window.confirm(`確定要重設「${athlete.name}」的登入 PIN 並強制登出所有裝置嗎？`)) return;
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/athlete-lifecycle', {
        action: 'reset_pin',
        athleteId: athlete.id,
      });
      if (!res.ok) throw new Error(res.data?.error || '重設 PIN 失敗');
      onAthleteLifecycleChanged?.({ type: 'pin_reset', athleteId: athlete.id });
      showToast?.(`已重設 ${athlete.name} 之 PIN 並撤銷舊連線`);
    } catch (err) {
      showToast?.(err?.message || '重設 PIN 失敗', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExportJson = async () => {
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/athlete-lifecycle', {
        action: 'export_data',
        athleteId: athlete.id,
      });
      if (!res.ok) throw new Error(res.data?.error || '匯出失敗');
      const blob = new Blob([JSON.stringify(res.data.bundle, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mdjh-athlete-export-${athlete.name}-${todayTaipei()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast?.(`已匯出 ${athlete.name} 完整個人資料 JSON 並寫入資安稽核日誌`);
    } catch (err) {
      showToast?.(err?.message || '匯出個人資料失敗', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteLifecycle = async () => {
    if (!confirmLifecycleMode || confirmText.trim() !== athlete.name) return;
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/athlete-lifecycle', {
        action: confirmLifecycleMode,
        athleteId: athlete.id,
      });
      if (!res.ok) throw new Error(res.data?.error || '處置失敗');
      onAthleteLifecycleChanged?.({
        type: confirmLifecycleMode,
        athleteId: athlete.id,
      });
      showToast?.(
        confirmLifecycleMode === 'anonymize'
          ? `已完成 ${athlete.name} 去識別化封存並撤銷登入身分`
          : `已完整硬刪除 ${athlete.name} 所有個人紀錄`
      );
      onClose?.();
    } catch (err) {
      showToast?.(err?.message || '離隊處置執行失敗', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
      <div className="w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] bg-surface border border-line rounded-xs flex flex-col overflow-hidden">
        <div className="track-lane-bar shrink-0" />
        <div className="px-5 safe-top sm:pt-4 pb-3.5 bg-ink text-white flex items-center justify-between gap-2 shrink-0 border-b-2 border-track">
          <div>
            <div className="text-[0.6875rem] font-bold text-split">
              家長同意書與個資管理（{LEGAL_POLICY_VERSION}）
            </div>
            <h2 className="font-editorial-title text-base sm:text-lg font-bold mt-0.5">
              家長同意書、PIN 重設與離隊個資管理：{athlete.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] p-1.5 rounded-xs text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center"
            aria-label="關閉視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* 1. 目前有效同意狀態 */}
          <section className="p-3.5 rounded-xs border border-line bg-paper space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm text-ink">
                <FileCheck2 className="w-4 h-4 text-track" />
                <span>法定代理人同意書狀態</span>
              </div>
              {activeConsent ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-turf-tint text-turf border border-turf/35 font-mono font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  已取得有效同意（{activeConsent.policy_version}）
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/40 font-mono font-extrabold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  尚未登錄同意書（已鎖定生理回報寫入）
                </span>
              )}
            </div>

            {activeConsent && (
              <div className="p-3 rounded-xs bg-surface border border-line flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 font-mono text-[0.6875rem] text-ink">
                  <div>
                    法定代理人：<strong>{activeConsent.guardian_name}</strong>（{activeConsent.guardian_relation}）
                    {activeConsent.paper_ref_no ? ` ｜ 紙本編號：${activeConsent.paper_ref_no}` : ''}
                  </div>
                  <div className="text-muted">
                    穿戴同步授權：{activeConsent.allow_wearable_sync ? '允許主動開啟' : '未授權同步'} ｜ 畢業處置：
                    {activeConsent.post_graduation_action === 'hard_delete' ? '完整刪除' : '去識別化封存'}
                  </div>
                </div>
                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleRevoke(activeConsent.id)}
                    className="px-2.5 h-8 rounded-xs border border-track/40 bg-track-tint text-track font-bold hover:bg-track hover:text-white transition-colors"
                  >
                    撤回同意
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 2. 登錄新紙本家長同意書 */}
          {canManageConsent && (
            <form onSubmit={handleSaveConsent} className="p-4 rounded-xs border border-line bg-surface space-y-3">
              <div className="font-bold text-ink">登錄已收回之紙本法定代理人同意書</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-muted font-semibold">法定代理人姓名 *</span>
                  <input
                    type="text"
                    required
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="例如：王大明"
                    className="w-full h-9 px-2.5 rounded-xs border border-line bg-paper text-ink font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-semibold">與選手關係</span>
                  <input
                    type="text"
                    value={guardianRelation}
                    onChange={(e) => setGuardianRelation(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xs border border-line bg-paper text-ink font-semibold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-semibold">紙本歸檔編號（選填）</span>
                  <input
                    type="text"
                    value={paperRefNo}
                    onChange={(e) => setPaperRefNo(e.target.value)}
                    placeholder="如 MD-115-012"
                    className="w-full h-9 px-2.5 rounded-xs border border-line bg-paper text-ink font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <label className="flex items-center gap-2 p-2.5 rounded-xs bg-paper border border-line cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowWearableSync}
                    onChange={(e) => setAllowWearableSync(e.target.checked)}
                    className="accent-track w-4 h-4"
                  />
                  <span className="font-semibold text-ink">
                    家長已勾選同意「穿戴裝置數據同步」（Opt-in）
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 p-2 rounded-xs bg-paper border border-line">
                  <span className="font-semibold text-muted shrink-0">畢業離隊處置：</span>
                  <select
                    value={postGradAction}
                    onChange={(e) => setPostGradAction(e.target.value)}
                    className="h-7 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
                  >
                    <option value="anonymize">去識別化統計封存</option>
                    <option value="hard_delete">完整硬刪除</option>
                  </select>
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 h-9 rounded-xs bg-turf hover:opacity-90 text-white font-bold disabled:opacity-50"
                >
                  登錄紙本同意紀錄
                </button>
              </div>
            </form>
          )}

          {/* 3. 選手 PIN 安全重設 */}
          <section className="p-4 rounded-xs border border-line bg-paper space-y-3">
            <div className="font-bold text-ink flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-track" />
              <span>選手 PIN 碼安全重設</span>
            </div>
            <p className="text-[0.6875rem] text-muted">
              若選手忘記個人 PIN 碼或遺失手機，可由此清除舊 PIN 並登出所有裝置，之後選手於登入頁點選自己名字即可重新自訂新 PIN 碼。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleResetPin}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-ink font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5 text-sand" />
                清除舊 PIN 並強制踢出所有連線
              </button>
            </div>
          </section>

          {/* 4. 個資匯出、畢業去識別化封存與硬刪除 */}
          <section className="p-4 rounded-xs border border-track/35 bg-track-tint/40 space-y-3">
            <div className="font-bold text-ink flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-track" />
              <span>當事人個資匯出與畢業／退隊處置（個資法第 3、11 條）</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canExportData && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-ink font-bold"
                >
                  <Download className="w-3.5 h-3.5 text-turf" />
                  匯出個人資料 JSON 副本
                </button>
              )}

              {isSuperAdmin && (
                <>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setConfirmLifecycleMode('anonymize');
                      setConfirmText('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-sand text-white font-bold hover:opacity-90"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    畢業去識別化封存
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setConfirmLifecycleMode('hard_delete');
                      setConfirmText('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-track text-white font-bold hover:bg-track-dark"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    完整硬刪除紀錄
                  </button>
                </>
              )}
            </div>

            {confirmLifecycleMode && (
              <div className="p-3.5 rounded-xs bg-surface border-2 border-track space-y-2.5">
                <div className="font-bold text-track">
                  {confirmLifecycleMode === 'anonymize'
                    ? '確認執行「去識別化統計封存」：將永久抹除選手真實姓名、座號、備註、金鑰與登入帳號（僅留匿名訓練統計）。'
                    : '確認執行「完整硬刪除」：將永久清除此選手之基本檔、全部訓練日誌、測驗、同意書與影子帳號，不可復原！'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={`請輸入選手姓名「${athlete.name}」確認`}
                    className="flex-1 min-w-[200px] h-9 px-3 rounded-xs border border-line bg-paper font-bold text-ink"
                  />
                  <button
                    type="button"
                    disabled={loading || confirmText.trim() !== athlete.name}
                    onClick={handleExecuteLifecycle}
                    className="px-4 h-9 rounded-xs bg-track text-white font-bold disabled:opacity-40"
                  >
                    確認執行
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLifecycleMode(null)}
                    className="px-3 h-9 rounded-xs border border-line bg-surface text-muted font-bold"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="px-5 pt-3 safe-bottom sm:pb-3 bg-paper border-t border-line flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 rounded-xs border border-line bg-surface font-bold text-xs text-ink hover:bg-subtle"
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
