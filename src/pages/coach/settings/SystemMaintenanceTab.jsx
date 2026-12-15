import { useRef, useState } from 'react';
import {
  AlertCircle, Cloud, Download, HardDrive, KeyRound, RefreshCw, RotateCcw, Upload,
} from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import SchemaHealthPanel from '../../../components/settings/SchemaHealthPanel';
import StaffManagementPanel from '../StaffManagementPanel';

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
    <div className="space-y-5 text-xs">
      {coachProfile?.role === 'super_admin' && (
        <StaffManagementPanel trainingGroups={trainingGroups} athletes={athletes} showToast={showToast} />
      )}

      <section className="field-sheet space-y-3 p-5">
        <div className="flex items-center gap-2 border-b border-line pb-3">
          <KeyRound className="h-4 w-4 text-track" />
          <h2 className="text-sm font-bold text-ink">修改登入密碼</h2>
        </div>
        <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-4">
          <input type="password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} placeholder="目前密碼" className="h-10 rounded border border-line bg-paper px-3 text-ink" />
          <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="新密碼（至少 10 碼英數）" className="h-10 rounded border border-line bg-paper px-3 text-ink" />
          <input type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="確認新密碼" className="h-10 rounded border border-line bg-paper px-3 text-ink" />
          <button type="button" disabled={pwSaving} onClick={handleChangePassword} className="h-10 rounded bg-ink px-4 font-bold text-white hover:bg-ink/90 disabled:opacity-50">
            {pwSaving ? '更新中…' : '更新密碼'}
          </button>
        </div>
      </section>

      <SchemaHealthPanel />

      <section className="field-sheet space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            {cloudStatus === 'connected' ? (
              <Cloud className="h-4 w-4 text-turf" />
            ) : cloudStatus === 'schema_missing' ? (
              <AlertCircle className="h-4 w-4 text-sand" />
            ) : (
              <HardDrive className="h-4 w-4 text-muted" />
            )}
            <h2 className="text-sm font-bold text-ink">雲端狀態與資料備份</h2>
          </div>
          <button
            type="button"
            disabled={cloudSyncing}
            onClick={() => refreshFromCloud({ silent: false })}
            className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle"
          >
            <RefreshCw className={`h-3 w-3 ${cloudSyncing ? 'animate-spin' : ''}`} />
            重新檢測連線
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={jumpSyncing}
            onClick={async () => {
              setJumpSyncing(true);
              await handleSyncJumpWorkouts();
              setJumpSyncing(false);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${jumpSyncing ? 'animate-spin' : ''}`} />
            同步跳部／重訓課表 (J01–J16)
          </button>
          <button type="button" onClick={handleExportBackup} className="inline-flex h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle">
            <Download className="h-3.5 w-3.5" />
            匯出 JSON 備份
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle">
            <Upload className="h-3.5 w-3.5" />
            匯入備份檔
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              handleImportBackupText(await file.text());
              e.target.value = '';
            }}
          />
          <button type="button" onClick={handleResetDefaults} className="inline-flex h-9 items-center gap-1.5 rounded border border-track/40 bg-track-tint px-3 font-bold text-track hover:bg-track hover:text-white">
            <RotateCcw className="h-3.5 w-3.5" />
            還原預設資料
          </button>
        </div>
      </section>
    </div>
  );
}
