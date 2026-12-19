import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  FileText,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GROUP_BADGE_LIGHT } from '../data/defaultGroups';
import { NON_MEDICAL_NOTICE } from '../constants/legalTexts';
import { useApp } from '../contexts/AppContext';
import AthleteRegisterForm from '../components/auth/AthleteRegisterForm';
import {
  AthleteBibBadge,
  TrackOvalCadMark,
} from '../components/ui/TrackPrimitives';

export default function LoginPage() {
  const {
    session,
    siteTitle,
    trainingGroups,
    loginRoster,
    appConfig,
    cloudStatus,
    cloudSyncing,
    refreshFromCloud,
    claimAthleteIdentity,
    registerNewAthlete,
    loginAsCoach,
    loginAsAthlete,
    rememberDevice,
    setRememberDevice,
  } = useApp();
  const navigate = useNavigate();

  // 一旦 session 建立完成即自動導向對應首頁，避免顯示登入成功卻停留在 /login
  useEffect(() => {
    if (!session?.role) return;
    navigate(session.role === 'coach' ? '/coach/overview' : '/athlete/today', { replace: true });
  }, [session?.role, navigate]);

  const [tab, setTab] = useState('athlete');
  const [isRegistering, setIsRegistering] = useState(false);
  const [claimGroupFilter, setClaimGroupFilter] = useState('all');
  const [claimSearch, setClaimSearch] = useState('');
  const [activeAthleteAuth, setActiveAthleteAuth] = useState(null); // { athlete, mode: 'login' | 'claim' }
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [modalError, setModalError] = useState('');

  const allowSelfRegister = Boolean(appConfig?.athlete_ui?.allow_self_register);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [newAth, setNewAth] = useState({
    name: '',
    groupId: 'distance',
    grade: '國二',
    sex: 'male',
    age: 14,
    mainEvent: '1500m',
    pb1500m: '',
    pb3000m: '',
    specialtyMark: '',
  });

  const groupMap = useMemo(
    () => new Map(trainingGroups.map((g) => [g.id, g])),
    [trainingGroups]
  );

  const rosterList = Array.isArray(loginRoster) ? loginRoster : [];

  const visibleAthletes = useMemo(() => {
    const q = claimSearch.trim().toLowerCase();
    return rosterList.filter((a) => {
      if (claimGroupFilter !== 'all' && (a.groupId || 'distance') !== claimGroupFilter) return false;
      if (!q) return true;
      return String(a.maskedName || a.name || '').toLowerCase().includes(q);
    });
  }, [rosterList, claimGroupFilter, claimSearch]);

  const registerGroupEvents = useMemo(() => {
    const grp = groupMap.get(newAth.groupId) || trainingGroups[0];
    return Array.isArray(grp?.default_events) && grp.default_events.length > 0
      ? grp.default_events
      : ['800m', '1500m', '3000m'];
  }, [groupMap, newAth.groupId, trainingGroups]);

  const handleSelectAthlete = (athlete) => {
    setModalError('');
    setPinInput('');
    setConfirmPinInput('');
    setActiveAthleteAuth({
      athlete,
      mode: athlete.hasPin ? 'login' : 'claim',
    });
  };

  const handleAthleteAuthSubmit = async (e) => {
    e.preventDefault();
    if (!activeAthleteAuth?.athlete) return;
    setModalError('');

    const target = activeAthleteAuth.athlete;
    if (!/^\d{4,6}$/.test(pinInput.trim())) {
      setModalError('PIN 碼須為 4 至 6 位數字');
      return;
    }

    if (activeAthleteAuth.mode === 'claim') {
      if (pinInput.trim() !== confirmPinInput.trim()) {
        setModalError('兩次輸入的新 PIN 碼不一致');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res =
        activeAthleteAuth.mode === 'claim'
          ? await loginAsAthlete({
              action: 'claim_and_set_pin',
              athleteId: target.id,
              newPin: pinInput.trim(),
              remember: rememberDevice,
            })
          : await loginAsAthlete({
              action: 'login',
              athleteId: target.id,
              pin: pinInput.trim(),
              remember: rememberDevice,
            });

      if (!res.ok) {
        // Cutover 前尚未設定開通碼與 v4 SQL 時，若未設 PIN 允許預切換過渡進入
        if (res.code === 'V4_CUTOVER_PENDING' && !target.hasPin) {
          setActiveAthleteAuth(null);
          claimAthleteIdentity(target);
          navigate('/athlete/today');
          return;
        }
        setModalError(res.error || '驗證未通過，請重試');
        return;
      }

      setActiveAthleteAuth(null);
      navigate('/athlete/today', { replace: true });
    } catch (err) {
      setModalError(err?.message || '驗證連線失敗');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterGroupChange = (nextGroupId) => {
    const grp = groupMap.get(nextGroupId);
    const nextEvents = grp?.default_events || ['1500m'];
    setNewAth((prev) => ({
      ...prev,
      groupId: nextGroupId,
      mainEvent: nextEvents[0] || prev.mainEvent,
    }));
  };

  const handleRegisterAthlete = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newAth.name.trim()) {
      setErrorMsg('請輸入選手姓名');
      return;
    }
    setSubmitting(true);
    try {
      await registerNewAthlete(newAth);
      navigate('/athlete/today');
    } catch (err) {
      setErrorMsg(`註冊失敗：${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCoachLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await loginAsCoach(username, password, { remember: rememberDevice });
      if (!res.ok) {
        setErrorMsg(res.error || '帳號或密碼錯誤');
        return;
      }
      navigate('/coach/overview', { replace: true });
    } catch (err) {
      setErrorMsg(`登入驗證異常：${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-paper track-guide-bg flex flex-col items-center justify-center px-4 safe-top safe-main-pb">
      <div className="w-full max-w-md field-sheet overflow-hidden">
        <div className="track-lane-bar" />
        <div className="bg-ink text-white px-6 py-5 text-center space-y-2">
          <div className="flex justify-center">
            <TrackOvalCadMark className="w-16 h-8 text-track" />
          </div>
          <div className="text-[0.6875rem] tracking-wider text-white/65">
            明德田徑隊訓練系統
          </div>
          <h1 className="font-editorial-title text-xl font-bold tracking-tight">{siteTitle}</h1>
          <div className="flex items-center justify-center gap-2 font-mono text-[0.6875rem]">
            {cloudStatus === 'connected' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-turf/35 text-[#B6F0D1] border border-[#9FE3BE]/40 font-bold">
                <Cloud className="w-3 h-3" />
                雲端資料庫已連線
              </span>
            ) : cloudStatus === 'schema_missing' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-split/20 text-split border border-split/30 font-bold">
                <AlertCircle className="w-3 h-3" />
                待執行 SQL 遷移
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-white/10 text-white/75 font-semibold">
                {cloudStatus === 'loading' ? '連線雲端資料庫中...' : '離線快取模式'}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 border-b border-line text-sm font-bold bg-surface">
          <button
            type="button"
            onClick={() => {
              setTab('athlete');
              setErrorMsg('');
            }}
            className={`py-3.5 transition flex items-center justify-center gap-1.5 ${
              tab === 'athlete'
                ? 'text-track border-b-2 border-track bg-track-tint/60'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Users className="w-4 h-4" />
            我是選手入口
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('coach');
              setErrorMsg('');
            }}
            className={`py-3.5 transition flex items-center justify-center gap-1.5 ${
              tab === 'coach'
                ? 'text-track border-b-2 border-track bg-track-tint/60'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Lock className="w-4 h-4" />
            教練／防護員登入
          </button>
        </div>

        <div className="p-6 bg-surface">
          {errorMsg && (
            <div className="mb-4 p-3 text-xs font-bold bg-track-tint border-l-4 border-l-track border border-track/35 text-track rounded-xs">
              {errorMsg}
            </div>
          )}

          {tab === 'athlete' ? (
            !isRegistering ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted">
                    點選名字即可登入（首次直接自訂 4～6 碼個人 PIN 碼）：
                  </p>
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => refreshFromCloud({ silent: false })}
                    className="shrink-0 p-1.5 rounded-xs text-muted hover:text-track hover:bg-subtle"
                    title="重新整理脫敏名單"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={claimSearch}
                    onChange={(e) => setClaimSearch(e.target.value)}
                    placeholder="搜尋姓氏或末字（例如：王、明）"
                    className="w-full h-9 pl-9 pr-3 rounded-xs border border-line bg-paper text-xs sm:text-sm text-ink outline-none focus:border-track focus:bg-surface"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setClaimGroupFilter('all')}
                    className={`px-2.5 py-1 rounded-xs text-xs font-bold border transition ${
                      claimGroupFilter === 'all'
                        ? 'bg-ink text-white border-ink'
                        : 'bg-paper text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    全部 ({rosterList.length})
                  </button>
                  {trainingGroups.map((g) => {
                    const count = rosterList.filter((a) => (a.groupId || 'distance') === g.id).length;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setClaimGroupFilter(g.id)}
                        className={`px-2.5 py-1 rounded-xs text-xs font-bold border transition ${
                          claimGroupFilter === g.id
                            ? 'bg-track text-white border-track'
                            : 'bg-surface text-ink border-line hover:bg-subtle'
                        }`}
                      >
                        {g.short_name} ({count})
                      </button>
                    );
                  })}
                </div>

                {visibleAthletes.length === 0 ? (
                  <div className="p-5 rounded-xs bg-paper border border-dashed border-line text-center text-xs text-muted">
                    找不到符合篩選條件的選手，請清除搜尋字或切換組別
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-0.5">
                    {visibleAthletes.map((a, idx) => {
                      const grp = groupMap.get(a.groupId || 'distance');
                      const badgeCls = GROUP_BADGE_LIGHT[grp?.color] || GROUP_BADGE_LIGHT.blue;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => handleSelectAthlete(a)}
                          className="p-2.5 rounded-xs border border-line bg-paper hover:border-track hover:bg-track-tint text-left transition group space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <AthleteBibBadge
                              code="L"
                              number={String(idx + 1).padStart(2, '0')}
                            />
                            {grp && (
                              <span
                                className={`text-[0.625rem] px-1.5 py-0.5 rounded-xs border font-bold shrink-0 ${badgeCls}`}
                              >
                                {grp.short_name}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-sm text-ink group-hover:text-track truncate">
                              {a.maskedName || a.name}
                            </span>
                            {a.hasPin ? (
                              <Lock className="w-3.5 h-3.5 text-ink shrink-0" title="已設定 PIN" />
                            ) : (
                              <KeyRound className="w-3.5 h-3.5 text-sand shrink-0" title="首次登入設定 PIN" />
                            )}
                          </div>
                          <div className="flex items-center justify-between font-mono text-[0.625rem] text-muted">
                            <span>{a.hasPin ? 'PIN 保護中' : '首次設定 PIN'}</span>
                            {a.hasConsent && (
                              <span className="inline-flex items-center gap-0.5 text-turf font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                已同意
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {allowSelfRegister ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(true);
                      setErrorMsg('');
                    }}
                    className="w-full py-2.5 rounded-xs bg-ink text-white text-xs sm:text-sm font-bold hover:bg-ink/90 inline-flex items-center justify-center gap-1.5"
                  >
                    <UserPlus className="w-4 h-4" />
                    我是新隊員，填寫資料註冊
                  </button>
                ) : (
                  <div className="p-2.5 rounded-xs bg-paper border border-line text-center text-[0.6875rem] text-muted">
                    全隊名單已由教練建檔；首次點選名字直接設定個人 PIN 碼即可使用，若忘記 PIN 請通知教練重設。
                  </div>
                )}
              </div>
            ) : (
              <AthleteRegisterForm
                newAth={newAth}
                setNewAth={setNewAth}
                trainingGroups={trainingGroups}
                registerGroupEvents={registerGroupEvents}
                onGroupChange={handleRegisterGroupChange}
                submitting={submitting}
                onCancel={() => setIsRegistering(false)}
                onSubmit={handleRegisterAthlete}
              />
            )
          ) : (
            <form onSubmit={handleCoachLogin} className="space-y-3.5 text-sm">
              <div className="flex items-center gap-2 text-xs text-muted">
                <ShieldCheck className="w-4 h-4 text-track shrink-0" />
                <span>總管、教練、防護員各用自己的帳號登入</span>
              </div>
              <div>
                <label className="block text-xs font-bold text-ink mb-1">帳號</label>
                <input
                  required
                  autoComplete="username"
                  placeholder="輸入教練或防護員帳號"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full h-11 px-3 border border-line bg-paper rounded-xs text-ink outline-none focus:border-track focus:bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink mb-1">密碼</label>
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  placeholder="輸入登入密碼"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-11 px-3 border border-line bg-paper rounded-xs text-ink outline-none focus:border-track focus:bg-surface"
                />
              </div>
              <label className="flex items-center gap-2 rounded-xs border border-line bg-paper px-3 py-2 text-xs text-ink cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(rememberDevice)}
                  onChange={(e) => setRememberDevice?.(e.target.checked)}
                  className="h-4 w-4 accent-track"
                />
                <span>在此裝置保持登入 14 天（公用電腦請取消勾選）</span>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 bg-track text-white rounded-xs font-bold hover:bg-track-dark disabled:opacity-50"
              >
                {submitting ? '簽發安全憑證中...' : '登入教練後台'}
              </button>
            </form>
          )}
        </div>

        {/* 頁尾法規與非醫療聲明入口 */}
        <div className="px-5 py-3 bg-paper border-t border-line space-y-1.5 text-[0.6875rem] text-muted">
          <p className="leading-relaxed">{NON_MEDICAL_NOTICE}</p>
          <div className="flex items-center justify-between pt-0.5">
            <Link
              to="/legal"
              className="inline-flex items-center gap-1 font-bold text-ink hover:text-track underline"
            >
              <FileText className="w-3.5 h-3.5 text-track" />
              個人資料告知事項與家長同意書範本
            </Link>
            <span className="font-mono text-[0.625rem]">PDPA 2026.12-v1</span>
          </div>
        </div>
      </div>

      {/* 選手 PIN 登入 ／ 首次 6 碼開通碼啟用彈窗 */}
      {activeAthleteAuth && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/65 p-4">
          <div className="w-full max-w-sm bg-surface border border-line rounded-xs overflow-hidden">
            <div className="track-lane-bar" />
            <div className="px-4 py-3 bg-ink text-white flex items-center justify-between">
              <div>
                <div className="text-[0.6875rem] text-split font-bold">
                  {activeAthleteAuth.mode === 'claim' ? '首次登入設定個人 PIN' : '選手 PIN 驗證'}
                </div>
                <h2 className="font-editorial-title text-base font-bold">
                  {activeAthleteAuth.athlete.maskedName || activeAthleteAuth.athlete.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveAthleteAuth(null)}
                className="p-1.5 rounded-xs text-white/75 hover:text-white hover:bg-white/10"
                aria-label="關閉"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAthleteAuthSubmit} className="p-5 space-y-3.5 text-xs">
              {modalError && (
                <div className="p-2.5 rounded-xs bg-track-tint border-l-4 border-track text-track font-bold">
                  {modalError}
                </div>
              )}

              {activeAthleteAuth.mode === 'claim' ? (
                <>
                  <p className="text-muted leading-relaxed">
                    歡迎首次使用！請直接設定一組您自己的 <strong>4～6 位數字 PIN 碼</strong>，之後登入只要輸入這組數字即可：
                  </p>
                  <label className="block space-y-1">
                    <span className="font-bold text-ink">設定個人數字 PIN（4～6 碼）*</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoFocus
                      required
                      maxLength={6}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="輸入 4 至 6 位數字"
                      className="w-full h-11 px-3 rounded-xs border-2 border-ink bg-paper font-mono text-base font-bold tracking-widest text-ink"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-bold text-ink">再次確認新 PIN *</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      required
                      maxLength={6}
                      value={confirmPinInput}
                      onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="再次輸入相同數字"
                      className="w-full h-11 px-3 rounded-xs border border-line bg-paper font-mono text-base font-bold tracking-widest text-ink"
                    />
                  </label>
                </>
              ) : (
                <>
                  <p className="text-muted">
                    請輸入個人 4～6 位數字 PIN 登入（連續錯誤 5 次將自動保護鎖定 15 分鐘）：
                  </p>
                  <label className="block space-y-1">
                    <span className="font-bold text-ink">個人數字 PIN</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoFocus
                      required
                      maxLength={6}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full h-12 px-3 rounded-xs border-2 border-ink bg-paper font-mono text-xl font-extrabold text-center tracking-[0.35em] text-ink"
                    />
                  </label>
                </>
              )}

              <label className="flex items-center gap-2 rounded-xs border border-line bg-paper px-2.5 py-2 text-xs text-ink cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(rememberDevice)}
                  onChange={(e) => setRememberDevice?.(e.target.checked)}
                  className="h-4 w-4 accent-track"
                />
                <span>在此裝置保持登入 14 天（除非手動登出）</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveAthleteAuth(null)}
                  className="px-3.5 h-10 rounded-xs border border-line bg-surface font-bold text-muted"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 h-10 rounded-xs bg-track hover:bg-track-dark text-white font-bold disabled:opacity-50"
                >
                  {submitting
                    ? '驗證中...'
                    : activeAthleteAuth.mode === 'claim'
                      ? '完成開通並登入'
                      : '驗證登入'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
