import { useRef, useState } from 'react';
import { useApp } from '../../../contexts/AppContext';
import SchemaHealthPanel from '../../../components/settings/SchemaHealthPanel';
import { confirmAction } from '../../../components/common/ConfirmDialog';
import StaffManagementPanel from '../StaffManagementPanel';

const INPUT = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink';
const BTN = 'inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink disabled:opacity-50';

export default function SystemMaintenanceTab() {
  const {
    coachProfile,
    trainingGroups,
    athletes,
    cloudStatus,
    cloudSyncing,
    refreshFromCloud,
    handleUpdateCoachPassword,
    handleExportBackup,
    handleImportBackupText,
    handleResetDefaults,
    handleSyncJumpWorkouts,
    showToast,
  } = useApp();

  const fileInputRef = useRef(null);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [jumpSyncing, setJumpSyncing] = useState(false);

  const handleChangePassword = async () => {
    if (!oldPass || !newPass) return showToast('請填寫原密碼與新密碼', 'error');
    if (newPass.length < 10 || !/[a-zA-Z]/.test(newPass) || !/\d/.test(newPass)) {
      return showToast('新密碼須至少 10 碼且包含英文與數字', 'error');
    }
    if (newPass !== confirmPass) return showToast('兩次輸入的新密碼不一致', 'error');
    setPwSaving(true);
    try {
      const ok = await handleUpdateCoachPassword(oldPass, newPass);
      if (ok) {
        setOldPass('');
        setNewPass('');
        setConfirmPass('');
      }
    } catch (err) {
      showToast(err.message || '修改密碼失敗', 'error');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {coachProfile?.role === 'super_admin' && (
        <StaffManagementPanel trainingGroups={trainingGroups} athletes={athletes} showToast={showToast} />
      )}

      <form data-guide="password" onSubmit={(e) => { e.preventDefault(); handleChangePassword(); }} className="field-sheet space-y-3 p-5">
        <h2 className="text-sm font-bold text-ink">改我的登入密碼</h2>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input type="password" autoComplete="current-password" aria-label="目前的密碼" value={oldPass} onChange={(e) => setOldPass(e.target.value)} placeholder="目前的密碼" className={INPUT} />
          <input type="password" autoComplete="new-password" aria-label="新密碼" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="新密碼，10 碼以上" className={INPUT} />
          <input type="password" autoComplete="new-password" aria-label="再打一次新密碼" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="再打一次新密碼" className={INPUT} />
          <button type="submit" disabled={pwSaving || !oldPass || !newPass} className="h-11 rounded-xs bg-ink px-5 text-sm font-bold text-white disabled:opacity-40">{pwSaving ? '更新中…' : '更新'}</button>
        </div>
        <p className="text-xs text-muted">要有英文和數字。</p>
      </form>

      <section data-guide="backup" className="field-sheet space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-ink">備份</h2>
            <p className="mt-0.5 text-sm text-muted">{cloudStatus === 'connected' ? '資料存在雲端。學期末下載一份留底就好。' : '現在沒有連上雲端，資料只在這台裝置。'}</p>
          </div>
          <button type="button" disabled={cloudSyncing} onClick={() => refreshFromCloud({ silent: false })} className={BTN}>{cloudSyncing ? '讀取中…' : '重新讀取雲端'}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleExportBackup} className={BTN}>下載備份</button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className={BTN}>用備份檔還原</button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const ok = await confirmAction({
                title: `要用「${file.name}」蓋掉現在的資料嗎？`,
                detail: '匯入後會覆蓋目前的名單、課表和系統設定。',
                confirmLabel: '確定覆蓋匯入',
              });
              if (!ok) return;
              handleImportBackupText(await file.text());
            }}
          />
          <button
            type="button"
            disabled={jumpSyncing}
            onClick={async () => {
              setJumpSyncing(true);
              await handleSyncJumpWorkouts();
              setJumpSyncing(false);
            }}
            className={BTN}
          >
            更新跳部和重訓課表（J01–J16）
          </button>
        </div>
        <button type="button" onClick={handleResetDefaults} className="btn-risk min-h-11 text-sm font-bold text-track underline underline-offset-4">清掉全部，回到剛安裝的樣子</button>
      </section>

      <SchemaHealthPanel />
    </div>
  );
}
