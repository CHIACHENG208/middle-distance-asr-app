import React, { useMemo, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { NO_MEDICAL_RECORD_PLACEHOLDER, NON_MEDICAL_NOTICE } from '../../constants/legalTexts';
import { useAthleteGear } from '../../features/gear/useAthleteGear';
import { SHOE_KINDS, usageByShoeName, usagePct } from '../../features/gear/gearModel';
import { deleteAthleteGear, toggleAthleteGearRetired } from '../../services/athleteSelfService';
import AthletePainHistoryCard from './AthletePainHistoryCard';
import RtpStageSelector from './RtpStageSelector';

const KIND_LABEL = Object.fromEntries(SHOE_KINDS.map((k) => [k.id, k.label]));

export default function GearInjuryPanel({ analytics, onUpdateField }) {
  const { subjective } = analytics;
  const [newShoeName, setNewShoeName] = useState('');
  const [newShoeType, setNewShoeType] = useState('trainer');
  const [newShoeMaxKm, setNewShoeMaxKm] = useState(700);
  const [newPartName, setNewPartName] = useState('');
  const [gearBusyId, setGearBusyId] = useState('');

  const athleteGearApi = useAthleteGear(analytics.athlete.id);
  const shoeUsageMap = useMemo(
    () => usageByShoeName(analytics.athlete.trainingLog || []),
    [analytics.athlete.trainingLog]
  );

  const handleToggleAthleteShoeRetired = async (shoe) => {
    setGearBusyId(shoe.id);
    try {
      await toggleAthleteGearRetired(shoe.id, !shoe.retired);
      await athleteGearApi.reload();
    } finally {
      setGearBusyId('');
    }
  };

  const handleDeleteAthleteShoe = async (shoe) => {
    setGearBusyId(shoe.id);
    try {
      await deleteAthleteGear(shoe.id);
      await athleteGearApi.reload();
    } finally {
      setGearBusyId('');
    }
  };

  const handleAddShoe = (e) => {
    e.preventDefault();
    if (!newShoeName.trim()) return;
    onUpdateField({
      gear: [
        ...(analytics.athlete.gear || []),
        {
          id: `shoe-${Date.now()}`,
          name: newShoeName.trim(),
          type: newShoeType,
          distanceKm: 0,
          maxKm: Number(newShoeMaxKm) || 600,
          status: 'active',
        },
      ],
    });
    setNewShoeName('');
  };

  const handleAddInjuryPart = (e) => {
    e.preventDefault();
    if (!newPartName.trim()) return;
    onUpdateField({
      injuryStatus: [
        ...(analytics.athlete.injuryStatus || []),
        { part: newPartName.trim(), level: 'normal', note: '' },
      ],
    });
    setNewPartName('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 主觀負荷與下肢訓練不適部位監控 */}
      <section className="field-sheet p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="font-editorial-title text-base font-bold text-ink">
            訓練不適與負荷調整紀錄
          </h3>
          <p className="text-[0.6875rem] text-muted mt-0.5">{NO_MEDICAL_RECORD_PLACEHOLDER}</p>
        </div>
        <RtpStageSelector athlete={analytics.athlete} onUpdateField={onUpdateField} />

        <div className="grid grid-cols-2 gap-3 text-xs p-3.5 rounded-xs bg-paper border border-line">
          <div>
            <label className="flex justify-between font-semibold text-muted mb-1">
              <span>Borg 6–20</span>
              <strong className="font-mono text-ink">{subjective.borg ?? '—'}</strong>
            </label>
            <input
              type="range"
              min="6"
              max="20"
              value={subjective.borg ?? 6}
              onChange={(e) =>
                onUpdateField({
                  subjective: { ...analytics.athlete.subjective, borg: Number(e.target.value) },
                })
              }
              className="w-full accent-track"
            />
          </div>
          <div>
            <label className="flex justify-between font-semibold text-muted mb-1">
              <span>CR-10 強度</span>
              <strong className="font-mono text-ink">{subjective.cr10 ?? '—'} / 10</strong>
            </label>
            <input
              type="range"
              min="0"
              max="10"
              value={subjective.cr10 ?? 0}
              onChange={(e) =>
                onUpdateField({
                  subjective: { ...analytics.athlete.subjective, cr10: Number(e.target.value) },
                })
              }
              className="w-full accent-track"
            />
          </div>
          <div className="col-span-2">
            <label className="flex justify-between font-semibold text-muted mb-1">
              <span>DOMS 延遲性肌肉痠痛 (1–5)</span>
              <span className="font-bold text-ink">{subjective.domsLabel}</span>
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    onUpdateField({ subjective: { ...analytics.athlete.subjective, doms: d } })
                  }
                  className={`h-9 rounded-xs font-mono font-extrabold border transition ${
                    subjective.doms === d
                      ? d >= 4
                        ? 'bg-track text-white border-track'
                        : d === 3
                          ? 'bg-sand text-white border-sand'
                          : 'bg-turf text-white border-turf'
                      : 'bg-surface text-ink border-line hover:bg-subtle'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <AthletePainHistoryCard athleteId={analytics.athlete.id} />

        <div className="space-y-2">
          <div className="text-xs font-bold text-ink">
            部位狀態監控（標記「疼痛限制」將連動排課警示）
          </div>
          {(analytics.athlete.injuryStatus || []).map((item, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xs border border-line bg-surface flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs"
            >
              <span className="font-bold text-ink w-32 shrink-0">{item.part}</span>
              <select
                value={item.level}
                onChange={(e) =>
                  onUpdateField({
                    injuryStatus: analytics.athlete.injuryStatus.map((it, i) =>
                      i === idx ? { ...it, level: e.target.value } : it
                    ),
                  })
                }
                className={`h-8 px-2 rounded-xs border font-bold outline-none ${
                  item.level === 'pain'
                    ? 'bg-track-tint border-track/40 text-track'
                    : item.level === 'tight'
                      ? 'bg-sand-tint border-sand/40 text-sand'
                      : 'bg-turf-tint border-turf/35 text-turf'
                }`}
              >
                <option value="normal">正常</option>
                <option value="tight">緊繃注意</option>
                <option value="pain">疼痛限制</option>
              </select>
              <input
                type="text"
                value={item.note || ''}
                onChange={(e) =>
                  onUpdateField({
                    injuryStatus: analytics.athlete.injuryStatus.map((it, i) =>
                      i === idx ? { ...it, note: e.target.value } : it
                    ),
                  })
                }
                placeholder={NO_MEDICAL_RECORD_PLACEHOLDER}
                className="flex-1 min-w-[120px] h-8 px-2.5 rounded-xs border border-line bg-paper text-ink outline-none focus:border-track"
              />
            </div>
          ))}

          <div className="p-2.5 rounded-xs bg-paper border border-line text-[0.6875rem] text-muted leading-relaxed">
            {NON_MEDICAL_NOTICE}
          </div>

          <form onSubmit={handleAddInjuryPart} className="flex gap-2 pt-1">
            <input
              type="text"
              value={newPartName}
              onChange={(e) => setNewPartName(e.target.value)}
              placeholder="新增監控部位（如 髂脛束、股四頭肌）"
              className="flex-1 h-9 px-3 rounded-xs border border-line bg-surface text-ink text-xs outline-none focus:border-track"
            />
            <button type="submit" className="px-3 h-9 rounded-xs bg-ink hover:bg-track text-white text-xs font-bold transition-colors">
              新增部位
            </button>
          </form>
        </div>
      </section>

      {/* 跑鞋與釘鞋里程管理庫 */}
      <section className="field-sheet p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="font-editorial-title text-base font-bold text-ink">跑鞋與田徑釘鞋里程管理庫</h3>
          <p className="text-xs text-muted">
            追蹤中底緩衝衰減與釘鞋使用壽命，於登錄訓練活動時自動累加里程
          </p>
        </div>

        <div className="space-y-2.5 tabular-nums">
          {(analytics.athlete.gear || []).map((shoe, idx) => {
            const pct = Math.min(100, Math.round((shoe.distanceKm / shoe.maxKm) * 100));
            const warn = pct >= 85;
            return (
              <div key={shoe.id} className="p-3 rounded-xs border border-line bg-paper space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs sm:text-sm font-extrabold text-ink">{shoe.name}</span>
                    <span className="ml-2 font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-surface border border-line text-muted">
                      {shoe.type === 'spike' ? '田徑釘鞋' : shoe.type === 'tempo' ? '間歇／節奏鞋' : '日常慢跑鞋'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateField({ gear: analytics.athlete.gear.filter((_, i) => i !== idx) })}
                    className="p-1 text-muted hover:text-track"
                    title="移除鞋款"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs font-mono">
                  <span className={warn ? 'text-track font-bold' : 'text-muted'}>
                    累積 {shoe.distanceKm} / {shoe.maxKm} km（{pct}%）
                    {pct >= 100 ? ' — 建議更換' : warn ? ' — 接近壽命上限' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField({
                        gear: analytics.athlete.gear.map((g, i) =>
                          i === idx ? { ...g, distanceKm: Number((g.distanceKm + 5).toFixed(1)) } : g
                        ),
                      })
                    }
                    className="px-2 py-0.5 rounded-xs bg-surface border border-line text-[0.6875rem] font-bold text-ink hover:bg-subtle"
                  >
                    +5km
                  </button>
                </div>

                <div className="h-2 w-full rounded-xs bg-subtle overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full ${pct >= 90 ? 'bg-track' : pct >= 75 ? 'bg-sand' : 'bg-ink'}`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* 選手自建鞋款（athlete_gear 表，里程由訓練紀錄加總） */}
        {!athleteGearApi.missing && athleteGearApi.rows.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-line tabular-nums">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-ink">選手自建鞋款（訓練紀錄自動加總）</span>
              <span className="font-mono text-[0.6875rem] text-muted">
                共 {athleteGearApi.rows.length} 雙
              </span>
            </div>
            {athleteGearApi.rows.map((shoe) => {
              const distKm = shoeUsageMap.get(String(shoe.name || '').trim().toLowerCase()) || 0;
              const pct = usagePct(distKm, shoe.maxKm);
              const warn = pct >= 85;
              const busy = gearBusyId === shoe.id;
              return (
                <div
                  key={shoe.id}
                  className={`p-3 rounded-xs border border-line bg-paper space-y-2 ${
                    shoe.retired ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-extrabold text-ink">{shoe.name}</span>
                      <span className="font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-surface border border-line text-muted">
                        {KIND_LABEL[shoe.kind] || '其他'}
                      </span>
                      <span className="font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-turf-tint border border-turf/35 text-turf">
                        選手自建
                      </span>
                      {shoe.retired && (
                        <span className="font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-subtle border border-line text-muted">
                          已退役
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleAthleteShoeRetired(shoe)}
                        className="px-2 py-0.5 rounded-xs bg-surface border border-line text-[0.6875rem] font-bold text-ink hover:bg-subtle disabled:opacity-50 inline-flex items-center gap-1"
                        title={shoe.retired ? '恢復使用' : '標記退役'}
                      >
                        <RotateCcw className="w-3 h-3" />
                        {shoe.retired ? '復用' : '退役'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteAthleteShoe(shoe)}
                        className="p-1 text-muted hover:text-track disabled:opacity-50"
                        title="刪除選手自建鞋款"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs font-mono">
                    <span className={warn ? 'text-track font-bold' : 'text-muted'}>
                      累積 {distKm} / {shoe.maxKm} km（{pct}%）
                      {pct >= 100 ? ' — 建議更換' : warn ? ' — 接近壽命上限' : ''}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-xs bg-subtle overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full ${pct >= 90 ? 'bg-track' : pct >= 75 ? 'bg-sand' : 'bg-ink'}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAddShoe} className="p-3 rounded-xs bg-paper border border-line space-y-2 text-xs">
          <div className="font-bold text-ink">新增鞋款</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newShoeName}
              onChange={(e) => setNewShoeName(e.target.value)}
              placeholder="鞋款名稱"
              className="h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-semibold outline-none focus:border-track"
            />
            <select
              value={newShoeType}
              onChange={(e) => {
                const t = e.target.value;
                setNewShoeType(t);
                setNewShoeMaxKm(t === 'spike' ? 160 : t === 'tempo' ? 450 : 700);
              }}
              className="h-9 px-2 rounded-xs border border-line bg-surface text-ink font-semibold"
            >
              <option value="trainer">日常慢跑鞋 (700km)</option>
              <option value="tempo">間歇／節奏鞋 (450km)</option>
              <option value="spike">田徑釘鞋 (160km)</option>
            </select>
            <button type="submit" className="h-9 rounded-xs bg-track text-white font-bold hover:bg-track-dark">
              加入裝備庫
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
