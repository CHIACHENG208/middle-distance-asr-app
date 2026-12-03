import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ClipboardCheck, Upload } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

const DOMS_LEVELS = [
  { val: 1, label: '1 無痠痛' },
  { val: 2, label: '2 微痠' },
  { val: 3, label: '3 中度痠' },
  { val: 4, label: '4 明顯痠' },
  { val: 5, label: '5 劇痛限制' },
];

export default function AthleteQuickCheckinPage() {
  const { currentAthlete, appConfig, submitAthleteCheckin, importAthleteCsvLogs } = useApp();
  const navigate = useNavigate();
  const csvRef = useRef(null);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('專項主課表 / 有氧訓練');
  const [distanceKm, setDistanceKm] = useState('8.5');
  const [durationMin, setDurationMin] = useState('45');
  const [avgHr, setAvgHr] = useState('155');
  const [cr10, setCr10] = useState(5);
  const [doms, setDoms] = useState(currentAthlete?.subjective?.doms || 2);
  const [selectedShoe, setSelectedShoe] = useState(
    currentAthlete?.gear?.[0]?.name || appConfig.shoe_options[0] || ''
  );
  const [hrvMs, setHrvMs] = useState(String(currentAthlete?.hrv?.todayRmssd || ''));
  const [rhrBpm, setRhrBpm] = useState(String(currentAthlete?.hrv?.todayRhr || ''));
  const [sleepHours, setSleepHours] = useState(String(currentAthlete?.sleep?.hours || '7.5'));
  const [injuryStatus, setInjuryStatus] = useState(currentAthlete?.injuryStatus || []);

  // 合併個人裝備庫與教練設定之預設鞋款
  const shoeChoices = useMemo(() => {
    const personal = (currentAthlete?.gear || []).map((g) => ({
      id: g.id,
      name: g.name,
      sub: `${g.distanceKm}/${g.maxKm} km`,
    }));
    const existingNames = new Set(personal.map((p) => p.name));
    const extras = (appConfig.shoe_options || [])
      .filter((name) => !existingNames.has(name))
      .map((name) => ({ id: '', name, sub: '公用類別' }));
    return [...personal, ...extras];
  }, [currentAthlete, appConfig.shoe_options]);

  const handleInjuryLevel = (part, level) => {
    setInjuryStatus((prev) =>
      prev.map((item) => (item.part === part ? { ...item, level } : item))
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const matchedShoe = shoeChoices.find((s) => s.name === selectedShoe);
    submitAthleteCheckin(currentAthlete.id, {
      date,
      title,
      distanceKm: Number(distanceKm) || 0,
      durationMin: Number(durationMin) || 0,
      avgHr: Number(avgHr) || 148,
      cr10,
      doms,
      shoeId: matchedShoe?.id || undefined,
      shoeName: selectedShoe,
      hrvMs: Number(hrvMs) || undefined,
      rhrBpm: Number(rhrBpm) || undefined,
      sleepHours: Number(sleepHours) || undefined,
      injuryStatus,
    });
    navigate('/athlete/today');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-blue-600" />
            <div>
              <h1 className="text-base font-extrabold text-slate-900">練後快速回報</h1>
              <p className="text-[11px] text-slate-500">
                送出後即時更新個人負荷、鞋款里程與教練戰情總覽
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => csvRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 shrink-0"
            title="匯入 Garmin / Strava CSV 活動檔"
          >
            <Upload className="w-3.5 h-3.5" />
            匯入 CSV
          </button>
          <input
            ref={csvRef}
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const txt = await f.text();
              await importAthleteCsvLogs(currentAthlete.id, txt);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>

        {/* 基本訓練摘要 */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="block font-bold text-slate-600 mb-1">日期</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-semibold outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">課表內容</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-semibold outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs tabular-nums">
          <div>
            <label className="block font-bold text-slate-600 mb-1">總距離 (km)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold text-slate-900 outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">時間 (分鐘)</label>
            <input
              type="number"
              min="1"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold text-slate-900 outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">均心 (bpm)</label>
            <input
              type="number"
              min="60"
              max="220"
              value={avgHr}
              onChange={(e) => setAvgHr(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-extrabold text-slate-900 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* CR-10 觸控格選 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-slate-800">自覺強度 CR-10</span>
            <span className="font-extrabold text-blue-700 tabular-nums">
              {cr10} / 10（預估 sRPE {Math.round(cr10 * (Number(durationMin) || 0))} AU）
            </span>
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5 tabular-nums">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCr10(v)}
                className={`h-10 rounded-xl text-xs font-extrabold border transition ${
                  cr10 === v
                    ? v >= 8
                      ? 'bg-rose-600 text-white border-rose-600'
                      : v >= 5
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* DOMS 肌肉痠痛 */}
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold text-slate-800">肌肉延遲性痠痛 (DOMS)</div>
          <div className="grid grid-cols-5 gap-1.5">
            {DOMS_LEVELS.map((d) => (
              <button
                key={d.val}
                type="button"
                onClick={() => setDoms(d.val)}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold border text-center transition ${
                  doms === d.val
                    ? d.val >= 4
                      ? 'bg-rose-600 text-white border-rose-600'
                      : d.val === 3
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* 穿著鞋款選擇（支援教練動態鞋款清單 ＋ 自動累加個人鞋里程） */}
        <div className="space-y-1.5">
          <label className="block text-xs font-extrabold text-slate-800">本堂穿著鞋款</label>
          <select
            value={selectedShoe}
            onChange={(e) => setSelectedShoe(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 outline-none focus:border-blue-500"
          >
            {shoeChoices.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}（{s.sub}）
              </option>
            ))}
          </select>
        </div>

        {/* 晨間恢復回報 */}
        <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2.5 text-xs tabular-nums">
          <div>
            <label className="block font-bold text-slate-600 mb-1">晨間 HRV (ms)</label>
            <input
              type="number"
              min="15"
              max="200"
              value={hrvMs}
              onChange={(e) => setHrvMs(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-bold outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">靜息心率 (bpm)</label>
            <input
              type="number"
              min="30"
              max="110"
              value={rhrBpm}
              onChange={(e) => setRhrBpm(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-bold outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">睡眠 (小時)</label>
            <input
              type="number"
              step="0.5"
              min="2"
              max="14"
              value={sleepHours}
              onChange={(e) => setSleepHours(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-300 font-bold outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* 下肢重點部位回報 */}
        {injuryStatus.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="text-xs font-extrabold text-slate-800">部位不適快速回報</div>
            <div className="space-y-1.5">
              {injuryStatus.map((item) => (
                <div
                  key={item.part}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-bold text-slate-800">{item.part}</span>
                  <div className="inline-flex gap-1">
                    {[
                      { id: 'normal', label: '正常', cls: 'bg-emerald-600 text-white' },
                      { id: 'tight', label: '緊繃', cls: 'bg-amber-500 text-white' },
                      { id: 'pain', label: '疼痛', cls: 'bg-rose-600 text-white' },
                    ].map((lv) => (
                      <button
                        key={lv.id}
                        type="button"
                        onClick={() => handleInjuryLevel(item.part, lv.id)}
                        className={`px-2.5 h-7 rounded-lg text-[11px] font-bold border transition ${
                          item.level === lv.id
                            ? `${lv.cls} border-transparent`
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {lv.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
        >
          <Check className="w-4 h-4" />
          送出今日回報
        </button>
      </div>
    </form>
  );
}
