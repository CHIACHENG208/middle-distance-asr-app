import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  KeyRound,
  PenLine,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { LEGAL_POLICY_VERSION, resolveConsentTemplate } from '../constants/legalTexts';
import { useOptionalConfig } from '../contexts/ConfigContext';
import ModalPortal from './common/ModalPortal';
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

  const cfg = useOptionalConfig();
  const [editTemplateOpen, setEditTemplateOpen] = useState(false);
  const [tplTitle, setTplTitle] = useState('');
  const [tplVersion, setTplVersion] = useState('');
  const [tplNonMedical, setTplNonMedical] = useState('');
  const [tplItemsText, setTplItemsText] = useState('');
  const [tplFooter, setTplFooter] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  useEffect(() => {
    if (!open) return;
    const resolved = resolveConsentTemplate(cfg?.appConfig);
    setTplTitle(resolved.title);
    setTplVersion(resolved.version);
    setTplNonMedical(resolved.nonMedicalNotice);
    setTplItemsText(resolved.items.join('\n'));
    setTplFooter(resolved.footerNote);
  }, [open, cfg?.appConfig]);

  const handleCopySignLink = async () => {
    const url = `${window.location.origin}/legal?athleteId=${encodeURIComponent(athlete.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast?.(`已複製給${athlete.name}家長簽的連結，貼到 LINE 就好`);
    } catch {
      showToast?.(url, 'info');
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!cfg?.updateAppConfig) return;
    const items = tplItemsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) {
      showToast?.('至少要有一條條款', 'error');
      return;
    }
    setSavingTpl(true);
    try {
      await cfg.updateAppConfig({
        consent_template: {
          title: tplTitle.trim() || '未成年選手法定代理人同意書',
          version: tplVersion.trim() || LEGAL_POLICY_VERSION,
          nonMedicalNotice: tplNonMedical.trim(),
          items,
          footerNote: tplFooter.trim(),
        },
      });
      setEditTemplateOpen(false);
      showToast?.('同意書存好了，家長打開的就是新版');
    } catch {
      showToast?.('沒有存到，等一下再試', 'error');
    } finally {
      setSavingTpl(false);
    }
  };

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
      showToast?.('請填家長姓名', 'error');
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
      showToast?.(`${athlete.name}的紙本同意書登記好了`);
    } catch (err) {
      showToast?.(err?.message || '沒有登記成功，等一下再試', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (consentId) => {
    if (!window.confirm(`撤回「${athlete.name}」的家長同意？撤回後他不能填回報，也不能同步手錶。`)) {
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
      showToast?.(`${athlete.name}的同意撤回了`);
    } catch (err) {
      showToast?.(err?.message || '沒有撤回成功，再試一次', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPin = async () => {
    if (!window.confirm(`清掉「${athlete.name}」的 PIN，並登出他所有的手機？`)) return;
    setLoading(true);
    try {
      const res = await callProtectedApi('/api/athlete-lifecycle', {
        action: 'reset_pin',
        athleteId: athlete.id,
      });
      if (!res.ok) throw new Error(res.data?.error || '重設 PIN 失敗');
      onAthleteLifecycleChanged?.({ type: 'pin_reset', athleteId: athlete.id });
      showToast?.(`${athlete.name}的 PIN 清掉了，下次登入自己設一組新的`);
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
      showToast?.(`${athlete.name}的資料下載好了，這次下載有留紀錄`);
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
      if (!res.ok) throw new Error(res.data?.error || '沒有完成');
      onAthleteLifecycleChanged?.({
        type: confirmLifecycleMode,
        athleteId: athlete.id,
      });
      showToast?.(
        confirmLifecycleMode === 'anonymize'
          ? `${athlete.name}的姓名和帳號已經清除，只留沒有名字的統計`
          : `${athlete.name}的資料全部刪除了`
      );
      onClose?.();
    } catch (err) {
      showToast?.(err?.message || '沒有完成，再試一次', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalPortal>
      <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
        <div className="w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] bg-surface border border-line rounded-xs flex flex-col overflow-hidden">
        <div className="track-lane-bar shrink-0" />
        <div className="px-5 safe-top sm:pt-4 pb-3.5 bg-ink text-white flex items-center justify-between gap-2 shrink-0 border-b-2 border-track">
          <div>
            <div className="text-[0.6875rem] font-bold text-split">
              同意書和個資（{LEGAL_POLICY_VERSION} 版）
            </div>
            <h2 className="font-editorial-title text-base sm:text-lg font-bold mt-0.5">
              {athlete.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] p-1.5 rounded-xs text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center"
            aria-label="關閉"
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
                <span>家長同意書</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopySignLink}
                  className="inline-flex h-7 items-center gap-1 rounded-xs border border-track/50 bg-track-tint px-2 text-[0.6875rem] font-bold text-track hover:bg-track hover:text-white"
                >
                  <Copy className="h-3 w-3" />
                  複製連結給家長簽
                </button>
                {canManageConsent && (
                  <button
                    type="button"
                    onClick={() => setEditTemplateOpen((v) => !v)}
                    className="inline-flex h-7 items-center gap-1 rounded-xs border border-line bg-surface px-2 text-[0.6875rem] font-bold text-ink hover:bg-subtle"
                  >
                    <PenLine className="h-3 w-3" />
                    {editTemplateOpen ? '收起來' : '改同意書內容'}
                  </button>
                )}
              </div>
            </div>

            {editTemplateOpen && canManageConsent && (
              <form onSubmit={handleSaveTemplate} className="space-y-2.5 rounded-xs border border-ink/30 bg-surface p-3">
                <div className="font-bold text-ink">全隊用同一份，存了家長那邊就會更新</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="sm:col-span-2 block space-y-1 font-bold text-muted">
                    <span>同意書標題</span>
                    <input
                      type="text"
                      value={tplTitle}
                      onChange={(e) => setTplTitle(e.target.value)}
                      className="h-8 w-full rounded-xs border border-line bg-paper px-2 text-xs font-bold text-ink"
                    />
                  </label>
                  <label className="block space-y-1 font-bold text-muted">
                    <span>版本</span>
                    <input
                      type="text"
                      value={tplVersion}
                      onChange={(e) => setTplVersion(e.target.value)}
                      className="h-8 w-full rounded-xs border border-line bg-paper px-2 font-mono text-xs font-bold text-ink"
                    />
                  </label>
                </div>
                <label className="block space-y-1 font-bold text-muted">
                  <span>非醫療聲明文字</span>
                  <textarea
                    rows={2}
                    value={tplNonMedical}
                    onChange={(e) => setTplNonMedical(e.target.value)}
                    className="w-full rounded-xs border border-line bg-paper p-2 text-xs text-ink"
                  />
                </label>
                <label className="block space-y-1 font-bold text-muted">
                  <span>條款，一行一條</span>
                  <textarea
                    rows={5}
                    value={tplItemsText}
                    onChange={(e) => setTplItemsText(e.target.value)}
                    className="w-full rounded-xs border border-line bg-paper p-2 text-xs leading-relaxed text-ink"
                  />
                </label>
                <label className="block space-y-1 font-bold text-muted">
                  <span>最下面的附註</span>
                  <input
                    type="text"
                    value={tplFooter}
                    onChange={(e) => setTplFooter(e.target.value)}
                    className="h-8 w-full rounded-xs border border-line bg-paper px-2 text-xs text-ink"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditTemplateOpen(false)}
                    className="h-8 rounded-xs border border-line bg-paper px-3 font-bold text-muted"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={savingTpl}
                    className="inline-flex h-8 items-center gap-1 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingTpl ? '儲存中…' : '儲存'}
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {activeConsent ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-turf-tint text-turf border border-turf/35 font-mono font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  家長已經同意（{activeConsent.policy_version} 版）
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/40 font-mono font-extrabold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  還沒有同意書，這位選手現在不能填回報
                </span>
              )}
            </div>

            {activeConsent && (
              <div className="p-3 rounded-xs bg-surface border border-line flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 font-mono text-[0.6875rem] text-ink">
                  <div>
                    法定代理人：<strong>{activeConsent.guardian_name}</strong>（{activeConsent.guardian_relation}）
                    {activeConsent.paper_ref_no ? `，紙本編號 ${activeConsent.paper_ref_no}` : ''}
                  </div>
                  <div className="text-muted">
                    手錶同步：{activeConsent.allow_wearable_sync ? '可以' : '不可以'}；畢業後資料：
                    {activeConsent.post_graduation_action === 'hard_delete' ? '全部刪除' : '清掉姓名，只留統計'}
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
              <div className="font-bold text-ink">登記收回來的紙本</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-muted font-semibold">家長（法定代理人）姓名</span>
                  <input
                    type="text"
                    required
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="例：王大明"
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
                  <span className="text-muted font-semibold">紙本編號，可以不填</span>
                  <input
                    type="text"
                    value={paperRefNo}
                    onChange={(e) => setPaperRefNo(e.target.value)}
                    placeholder="例：MD-115-012"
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
                    家長有勾選同意手錶同步
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 p-2 rounded-xs bg-paper border border-line">
                  <span className="font-semibold text-muted shrink-0">畢業後資料</span>
                  <select
                    value={postGradAction}
                    onChange={(e) => setPostGradAction(e.target.value)}
                    className="h-7 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
                  >
                    <option value="anonymize">清掉姓名，只留統計</option>
                    <option value="hard_delete">全部刪除</option>
                  </select>
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 h-9 rounded-xs bg-turf hover:opacity-90 text-white font-bold disabled:opacity-50"
                >
                  登記
                </button>
              </div>
            </form>
          )}

          {/* 3. 選手 PIN 安全重設 */}
          <section className="p-4 rounded-xs border border-line bg-paper space-y-3">
            <div className="font-bold text-ink flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-track" />
              <span>忘記 PIN</span>
            </div>
            <p className="text-[0.6875rem] text-muted">
              忘記或手機掉了，清掉後他登入時重新設一組。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleResetPin}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-ink font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5 text-sand" />
                清掉 PIN，登出所有手機
              </button>
            </div>
          </section>

          {/* 4. 個資匯出、清掉姓名，只留統計與硬刪除 */}
          <section className="p-4 rounded-xs border border-track/35 bg-track-tint/40 space-y-3">
            <div className="font-bold text-ink flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-track" />
              <span>個人資料：下載、畢業或退隊後刪除（個資法第 3、11 條）</span>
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
                  下載他的資料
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
                    清掉姓名，只留統計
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
                    全部刪除
                  </button>
                </>
              )}
            </div>

            {confirmLifecycleMode && (
              <div className="p-3.5 rounded-xs bg-surface border-2 border-track space-y-2.5">
                <div className="font-bold text-track">
                  {confirmLifecycleMode === 'anonymize'
                    ? '姓名、座號、備註、手錶金鑰和帳號都會永久清除，只留下沒有名字的訓練統計。'
                    : '基本資料、訓練紀錄、測驗、同意書和帳號全部刪除，沒辦法救回來。'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={`打「${athlete.name}」確認`}
                    className="flex-1 min-w-[200px] h-9 px-3 rounded-xs border border-line bg-paper font-bold text-ink"
                  />
                  <button
                    type="button"
                    disabled={loading || confirmText.trim() !== athlete.name}
                    onClick={handleExecuteLifecycle}
                    className="px-4 h-9 rounded-xs bg-track text-white font-bold disabled:opacity-40"
                  >
                    確定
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
    </ModalPortal>
  );
}
