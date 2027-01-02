import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RefreshCw, Search } from 'lucide-react';
import { NON_MEDICAL_NOTICE } from '../constants/legalTexts';
import { useApp } from '../contexts/AppContext';
import AthleteRegisterForm from '../components/auth/AthleteRegisterForm';
import { TrackOvalCadMark } from '../components/ui/TrackPrimitives';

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
  // 登入前讀不到教練自己加的組別，這些人先歸在「其他」，才篩得到
  const inOther = (a) => !groupMap.has(a.groupId || 'distance');
  const hasOther = rosterList.some(inOther);

  const visibleAthletes = useMemo(() => {
    const q = claimSearch.trim().toLowerCase();
    return rosterList.filter((a) => {
      if (claimGroupFilter === 'other') {
        if (groupMap.has(a.groupId || 'distance')) return false;
      } else if (claimGroupFilter !== 'all' && (a.groupId || 'distance') !== claimGroupFilter) return false;
      if (!q) return true;
      return String(a.maskedName || a.name || '').toLowerCase().includes(q);
    });
  }, [rosterList, groupMap, claimGroupFilter, claimSearch]);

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
      setModalError('PIN 要 4 到 6 位數字');
      return;
    }

    if (activeAthleteAuth.mode === 'claim') {
      if (pinInput.trim() !== confirmPinInput.trim()) {
        setModalError('兩次打的不一樣');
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
        setModalError(res.error || '不對，再試一次');
        return;
      }

      setActiveAthleteAuth(null);
      navigate('/athlete/today', { replace: true });
    } catch (err) {
      setModalError(err?.message || '現在連不上，等一下再試');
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
      setErrorMsg('請填姓名');
      return;
    }
    setSubmitting(true);
    try {
      await registerNewAthlete(newAth);
      navigate('/athlete/today');
    } catch (err) {
      setErrorMsg(`沒有註冊成功：${err.message}`);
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
        setErrorMsg(res.error || '帳號或密碼不對');
        return;
      }
      navigate('/coach/overview', { replace: true });
    } catch (err) {
      setErrorMsg('現在連不上，等一下再試');
    } finally {
      setSubmitting(false);
    }
  };

  const PIN_FIELD = 'mt-1 h-12 w-full rounded-xs border border-line bg-surface px-3 text-center text-xl font-extrabold tracking-[0.35em] text-ink placeholder:text-base placeholder:font-normal placeholder:tracking-normal';
  const claiming = activeAthleteAuth?.mode === 'claim';

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-paper px-4 safe-top safe-main-pb">
      <div className="w-full max-w-md space-y-4">
        <header className="text-center">
          <TrackOvalCadMark className="mx-auto h-8 w-16 text-track" />
          <h1 className="mt-2 text-xl font-black text-ink">{siteTitle}</h1>
          {cloudStatus === 'schema_missing' && <p className="mt-1 text-sm text-sand">資料庫還沒更新，請告訴總管。</p>}
          {!['connected', 'loading', 'schema_missing'].includes(cloudStatus) && <p className="mt-1 text-sm text-muted">現在連不上網路，看到的是上次的資料。</p>}
        </header>

        <div className="field-sheet overflow-hidden">
          <div role="tablist" aria-label="身分" className="tab-bar grid grid-cols-2 border-b border-line">
            {[['athlete', '選手'], ['coach', '教練、防護員']].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setErrorMsg(''); }} className={`h-12 border-b-2 text-base font-bold ${tab === id ? 'border-track text-ink' : 'border-transparent text-muted'}`}>{label}</button>
            ))}
          </div>

          <div className="space-y-4 p-4">
            {errorMsg && <p role="alert" className="rounded-xs bg-track-tint p-3 text-sm font-bold text-track">{errorMsg}</p>}

            {tab === 'athlete' && isRegistering && (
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
            )}

            {tab === 'athlete' && !isRegistering && (
              <>
                <div className="flex gap-2">
                  <label className="relative min-w-0 flex-1">
                    <span className="sr-only">找名字</span>
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input type="search" value={claimSearch} onChange={(e) => setClaimSearch(e.target.value)} placeholder="找名字" className="h-11 w-full rounded-xs border border-line bg-surface pl-9 pr-3 text-sm text-ink" />
                  </label>
                  <select aria-label="組別" value={claimGroupFilter} onChange={(e) => setClaimGroupFilter(e.target.value)} className="h-11 rounded-xs border border-line bg-surface px-2 text-sm font-bold text-ink">
                    <option value="all">全部組別</option>
                    {trainingGroups.map((g) => <option key={g.id} value={g.id}>{g.short_name}</option>)}
                    {hasOther && <option value="other">其他</option>}
                  </select>
                  <button type="button" aria-label="重新讀取名單" disabled={cloudSyncing} onClick={() => refreshFromCloud({ silent: false })} className="flex h-11 w-9 shrink-0 items-center justify-center text-muted"><RefreshCw className={`h-4 w-4 ${cloudSyncing ? 'animate-spin' : ''}`} /></button>
                </div>

                {visibleAthletes.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">{rosterList.length ? '找不到，換個字試試。' : ['loading', 'connected'].includes(cloudStatus) ? '讀取名單中…' : '讀不到名單，按右上角重新讀取。'}</p>
                ) : (
                  <ul className="grid max-h-[50dvh] grid-cols-2 gap-2 overflow-y-auto">
                    {visibleAthletes.map((a) => (
                      <li key={a.id}>
                        <button type="button" onClick={() => handleSelectAthlete(a)} className="flex min-h-14 w-full items-center justify-between gap-2 rounded-xs border border-line bg-surface px-3 text-left hover:border-ink">
                          <span className="truncate text-base font-bold text-ink">{a.maskedName || a.name}</span>
                          <span className="shrink-0 text-xs text-muted">{groupMap.get(a.groupId || 'distance')?.short_name || '其他'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {allowSelfRegister
                  ? <button type="button" onClick={() => { setIsRegistering(true); setErrorMsg(''); }} className="h-12 w-full rounded-xs border border-line bg-surface text-base font-bold text-ink hover:border-ink">沒有我的名字，我要註冊</button>
                  : <p className="text-sm text-muted">沒有你的名字，或忘記 PIN，跟教練說。</p>}
              </>
            )}

            {tab === 'coach' && (
              <form onSubmit={handleCoachLogin} className="space-y-4">
                <label className="block text-sm font-bold text-ink">帳號
                  <input required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="mt-1 h-12 w-full rounded-xs border border-line bg-surface px-3 text-base text-ink" />
                </label>
                <label className="block text-sm font-bold text-ink">密碼
                  <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 h-12 w-full rounded-xs border border-line bg-surface px-3 text-base text-ink" />
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink">
                  <input type="checkbox" checked={Boolean(rememberDevice)} onChange={(e) => setRememberDevice?.(e.target.checked)} className="h-5 w-5 accent-track" />14 天內不用再登入（公用電腦不要勾）
                </label>
                <button type="submit" disabled={submitting} className="h-12 w-full rounded-xs bg-track text-base font-bold text-white disabled:opacity-50">{submitting ? '登入中…' : '登入'}</button>
              </form>
            )}
          </div>
        </div>

        <footer className="space-y-1.5 text-xs leading-relaxed text-muted">
          <p>{NON_MEDICAL_NOTICE}</p>
          <Link to="/legal" className="inline-flex min-h-11 items-center font-bold text-ink underline underline-offset-4">個人資料告知事項和家長同意書</Link>
        </footer>
      </div>

      {activeAthleteAuth && (
        <div role="dialog" aria-modal="true" aria-label="輸入 PIN" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/65 p-4" onKeyDown={(e) => e.key === 'Escape' && setActiveAthleteAuth(null)}>
          <form onSubmit={handleAthleteAuthSubmit} className="w-full max-w-sm space-y-4 rounded-lg shadow-2xl bg-surface p-5 text-sm">
            <div>
              <h2 className="text-lg font-black text-ink">{activeAthleteAuth.athlete.maskedName || activeAthleteAuth.athlete.name}</h2>
              <p className="mt-0.5 text-muted">{claiming ? '第一次登入，設一組 4 到 6 位數字的 PIN。之後登入就打這組。' : '輸入你的 PIN。錯 5 次要等 15 分鐘。'}</p>
            </div>
            {modalError && <p role="alert" className="rounded-xs bg-track-tint p-3 font-bold text-track">{modalError}</p>}
            <label className="block font-bold text-ink">PIN
              <input type="password" inputMode="numeric" pattern="[0-9]*" autoFocus required maxLength={6} value={pinInput} onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))} className={PIN_FIELD} />
            </label>
            {claiming && (
              <label className="block font-bold text-ink">再打一次
                <input type="password" inputMode="numeric" pattern="[0-9]*" required maxLength={6} value={confirmPinInput} onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, ''))} className={PIN_FIELD} />
              </label>
            )}
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-ink">
              <input type="checkbox" checked={Boolean(rememberDevice)} onChange={(e) => setRememberDevice?.(e.target.checked)} className="h-5 w-5 accent-track" />這支手機 14 天內不用再登入
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={submitting} className="h-12 flex-1 rounded-xs bg-track text-base font-bold text-white disabled:opacity-50">{submitting ? '確認中…' : claiming ? '設定並登入' : '登入'}</button>
              <button type="button" onClick={() => setActiveAthleteAuth(null)} className="h-12 rounded-xs border border-line px-5 text-base font-bold text-ink">取消</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
