import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Cloud,
  Gauge,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { GROUP_BADGE_LIGHT } from '../data/defaultGroups';
import { useApp } from '../contexts/AppContext';

export default function LoginPage() {
  const {
    siteTitle,
    trainingGroups,
    athletes,
    cloudStatus,
    cloudSyncing,
    refreshFromCloud,
    claimAthleteIdentity,
    registerNewAthlete,
    loginAsCoach,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('athlete'); // 'athlete' | 'coach'
  const [isRegistering, setIsRegistering] = useState(false);
  const [claimGroupFilter, setClaimGroupFilter] = useState('all');

  // 教練登入表單
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // 新選手註冊表單（含所屬組別連動主項）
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

  const visibleAthletes = useMemo(() => {
    if (claimGroupFilter === 'all') return athletes;
    return athletes.filter((a) => (a.groupId || 'distance') === claimGroupFilter);
  }, [athletes, claimGroupFilter]);

  const registerGroupEvents = useMemo(() => {
    const grp = groupMap.get(newAth.groupId) || trainingGroups[0];
    return Array.isArray(grp?.default_events) && grp.default_events.length > 0
      ? grp.default_events
      : ['800m', '1500m', '3000m'];
  }, [groupMap, newAth.groupId, trainingGroups]);

  const handleSelectAthlete = (athlete) => {
    claimAthleteIdentity(athlete);
    navigate('/athlete/today');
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
      const res = await loginAsCoach(username, password);
      if (!res.ok) {
        setErrorMsg(res.error || '帳號或密碼錯誤');
        return;
      }
      navigate('/coach/workouts');
    } catch (err) {
      setErrorMsg(`登入驗證異常：${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-800/40">
        {/* 系統標題區 */}
        <div className="bg-slate-800 text-white p-6 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 mx-auto flex items-center justify-center shadow-md">
            <Gauge className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-lg font-extrabold tracking-tight">{siteTitle}</h1>
          <div className="flex items-center justify-center gap-2 text-[11px]">
            {cloudStatus === 'connected' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold">
                <Cloud className="w-3 h-3" />
                Supabase 雲端即時同步中
              </span>
            ) : cloudStatus === 'schema_missing' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 font-bold">
                <AlertCircle className="w-3 h-3" />
                待執行 Supabase 建表腳本
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-700 text-slate-300 font-semibold">
                {cloudStatus === 'loading' ? '連線雲端資料庫中...' : '離線快取模式'}
              </span>
            )}
          </div>
        </div>

        {/* 雙端點身分分頁 */}
        <div className="grid grid-cols-2 border-b border-slate-200 text-sm font-extrabold">
          <button
            type="button"
            onClick={() => {
              setTab('athlete');
              setErrorMsg('');
            }}
            className={`py-3.5 transition flex items-center justify-center gap-1.5 ${
              tab === 'athlete'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/40'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            我是選手（免密碼）
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('coach');
              setErrorMsg('');
            }}
            className={`py-3.5 transition flex items-center justify-center gap-1.5 ${
              tab === 'coach'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/40'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Lock className="w-4 h-4" />
            教練後台登入
          </button>
        </div>

        <div className="p-6">
          {errorMsg && (
            <div className="mb-4 p-3 text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700 rounded-xl">
              {errorMsg}
            </div>
          )}

          {tab === 'athlete' ? (
            !isRegistering ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">
                    先選擇你的組別，點選姓名直接進入個人介面：
                  </p>
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => refreshFromCloud({ silent: false })}
                    className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100"
                    title="重新整理雲端名單"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* 免密碼入口分組快篩膠囊 */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setClaimGroupFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      claimGroupFilter === 'all'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    全部 ({athletes.length})
                  </button>
                  {trainingGroups.map((g) => {
                    const count = athletes.filter(
                      (a) => (a.groupId || 'distance') === g.id
                    ).length;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setClaimGroupFilter(g.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          claimGroupFilter === g.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {g.short_name} ({count})
                      </button>
                    );
                  })}
                </div>

                {visibleAthletes.length === 0 ? (
                  <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                    此組別尚無已登錄選手，請點擊下方按鈕註冊新檔案
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-0.5">
                    {visibleAthletes.map((a) => {
                      const grp = groupMap.get(a.groupId || 'distance');
                      const badgeCls =
                        GROUP_BADGE_LIGHT[grp?.color] || GROUP_BADGE_LIGHT.blue;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => handleSelectAthlete(a)}
                          className="p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/70 text-left transition group space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-extrabold text-sm text-slate-900 group-hover:text-blue-700 truncate">
                              {a.name}
                            </span>
                            {grp && (
                              <span className={`text-[10px] px-1.5 py-0 rounded border font-bold shrink-0 ${badgeCls}`}>
                                {grp.short_name}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {a.grade || '國二'} · {a.sex === 'female' ? '女' : '男'} · {a.mainEvent}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsRegistering(true);
                    setErrorMsg('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-extrabold hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  我是新隊員，填寫資料註冊
                </button>
              </div>
            ) : (
              <form onSubmit={handleRegisterAthlete} className="space-y-3 text-sm">
                <div className="text-xs font-bold text-slate-600">
                  建立新選手個人檔案（將同步寫入球隊雲端名單）
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="姓名（例如：王小明）"
                    value={newAth.name}
                    onChange={(e) => setNewAth({ ...newAth, name: e.target.value })}
                    className="h-10 px-3 border border-slate-300 rounded-xl outline-none focus:border-blue-500"
                  />
                  <select
                    value={newAth.groupId}
                    onChange={(e) => handleRegisterGroupChange(e.target.value)}
                    className="h-10 px-2.5 border border-slate-300 rounded-xl bg-white font-bold text-slate-800"
                  >
                    {trainingGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newAth.grade}
                    onChange={(e) => {
                      const g = e.target.value;
                      setNewAth({
                        ...newAth,
                        grade: g,
                        age: g === '國一' ? 13 : g === '國三' ? 15 : 14,
                      });
                    }}
                    className="h-10 px-2 border border-slate-300 rounded-xl bg-white font-semibold"
                  >
                    <option value="國一">國一</option>
                    <option value="國二">國二</option>
                    <option value="國三">國三</option>
                  </select>
                  <select
                    value={newAth.sex}
                    onChange={(e) => setNewAth({ ...newAth, sex: e.target.value })}
                    className="h-10 px-2 border border-slate-300 rounded-xl bg-white font-semibold"
                  >
                    <option value="male">男</option>
                    <option value="female">女</option>
                  </select>
                  <select
                    value={newAth.mainEvent}
                    onChange={(e) => setNewAth({ ...newAth, mainEvent: e.target.value })}
                    className="h-10 px-2 border border-slate-300 rounded-xl bg-white font-semibold"
                  >
                    {registerGroupEvents.map((ev) => (
                      <option key={ev} value={ev}>
                        {ev}
                      </option>
                    ))}
                  </select>
                </div>

                {newAth.groupId === 'distance' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="1500m 最佳 (如 5:10)"
                      value={newAth.pb1500m}
                      onChange={(e) => setNewAth({ ...newAth, pb1500m: e.target.value })}
                      className="h-10 px-3 border border-slate-300 rounded-xl outline-none focus:border-blue-500"
                    />
                    <input
                      placeholder="3000m 最佳 (如 11:30)"
                      value={newAth.pb3000m}
                      onChange={(e) => setNewAth({ ...newAth, pb3000m: e.target.value })}
                      className="h-10 px-3 border border-slate-300 rounded-xl outline-none focus:border-blue-500"
                    />
                  </div>
                ) : (
                  <input
                    placeholder={
                      newAth.groupId === 'jumps'
                        ? `${newAth.mainEvent} 個人最佳（例如 6.10m / 1.75m）`
                        : `${newAth.mainEvent} 個人最佳（例如 11.80 / 24.20）`
                    }
                    value={newAth.specialtyMark}
                    onChange={(e) => setNewAth({ ...newAth, specialtyMark: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-300 rounded-xl outline-none focus:border-blue-500"
                  />
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRegistering(false)}
                    className="w-1/3 h-10 border border-slate-300 rounded-xl font-bold text-slate-600 hover:bg-slate-50"
                  >
                    返回
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-2/3 h-10 bg-blue-600 text-white rounded-xl font-extrabold hover:bg-blue-700 disabled:opacity-50"
                  >
                    {submitting ? '建立中...' : '建立資料並開始'}
                  </button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={handleCoachLogin} className="space-y-3.5 text-sm">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span>透過 Supabase 伺服器端 RPC 驗證教練身分，管理全隊分組課表與系統設定</span>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">教練帳號</label>
                <input
                  required
                  autoComplete="username"
                  placeholder="輸入教練帳號"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full h-11 px-3 border border-slate-300 rounded-xl outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">教練密碼</label>
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  placeholder="輸入教練密碼"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-11 px-3 border border-slate-300 rounded-xl outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 bg-blue-600 text-white rounded-xl font-extrabold hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? '驗證中...' : '登入教練後台'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
