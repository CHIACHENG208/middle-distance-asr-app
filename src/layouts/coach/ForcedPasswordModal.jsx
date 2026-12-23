import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

// v4.0 強制變更密碼：首次登入或被總管重設後，須設定 >=10 碼英數強密碼才能進入後台
export default function ForcedPasswordModal() {
  const { coachProfile, handleUpdateCoachPassword, logout } = useApp();
  const navigate = useNavigate();
  const [curPwd, setCurPwd] = useState('');
  const [nextPwd, setNextPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdSubmitting, setPwdSubmitting] = useState(false);
  const [pwdErr, setPwdErr] = useState('');

  const handleForcedPasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdErr('');
    if (nextPwd.length < 10 || !/[a-zA-Z]/.test(nextPwd) || !/\d/.test(nextPwd)) {
      setPwdErr('新密碼須至少 10 碼，且同時包含英文字母與數字');
      return;
    }
    if (nextPwd.toLowerCase() === 'mdjh' || nextPwd.toLowerCase() === String(coachProfile?.username || '').toLowerCase()) {
      setPwdErr('新密碼不可與帳號代號或預設密碼 mdjh 相同');
      return;
    }
    if (nextPwd !== confirmPwd) {
      setPwdErr('兩次輸入的新密碼不一致');
      return;
    }
    setPwdSubmitting(true);
    try {
      const ok = await handleUpdateCoachPassword(curPwd, nextPwd);
      if (ok) {
        setCurPwd('');
        setNextPwd('');
        setConfirmPwd('');
      }
    } catch (err) {
      setPwdErr(err?.message || '變更密碼失敗');
    } finally {
      setPwdSubmitting(false);
    }
  };

  if (!coachProfile?.must_change_password) return null;
  return (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/80 p-4">
          <div className="w-full max-w-md bg-surface border-2 border-track rounded-xs overflow-hidden">
            <div className="track-lane-bar" />
            <div className="px-5 py-4 bg-ink text-white border-b-2 border-track">
              <div className="text-[0.6875rem] font-bold text-split">
                帳號安全設定
              </div>
              <h2 className="font-editorial-title text-lg font-bold mt-0.5 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-split shrink-0" />
                先換掉臨時密碼
              </h2>
            </div>
            <form onSubmit={handleForcedPasswordSubmit} className="p-5 space-y-3.5 text-xs">
              <p className="text-muted leading-relaxed">
                依資通安全防護基準，帳號 <strong>@{coachProfile.username}</strong> 首次啟用或經總管重設後，必須設定<strong>至少 10 碼且包含英文字母與數字</strong>的新密碼始可存取全隊個資。
              </p>
              {pwdErr && (
                <div className="p-2.5 rounded-xs bg-track-tint border-l-4 border-track text-track font-bold">
                  {pwdErr}
                </div>
              )}
              <label className="block space-y-1">
                <span className="font-bold text-ink">目前密碼（或臨時密碼）*</span>
                <input
                  type="password"
                  required
                  value={curPwd}
                  onChange={(e) => setCurPwd(e.target.value)}
                  className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-ink">新強密碼（至少 10 碼英數混合）*</span>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={nextPwd}
                  onChange={(e) => setNextPwd(e.target.value)}
                  placeholder="例如：MdTrack2026!"
                  className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-ink">確認新強密碼 *</span>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink"
                />
              </label>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  className="px-3 h-10 rounded-xs border border-line bg-surface font-bold text-muted"
                >
                  登出切換帳號
                </button>
                <button
                  type="submit"
                  disabled={pwdSubmitting}
                  className="px-5 h-10 rounded-xs bg-track hover:bg-track-dark text-white font-bold disabled:opacity-50"
                >
                  {pwdSubmitting ? '驗證更新中...' : '儲存強密碼並進入後台'}
                </button>
              </div>
            </form>
          </div>
        </div>
  );
}
