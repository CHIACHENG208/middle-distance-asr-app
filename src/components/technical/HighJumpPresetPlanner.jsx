import React, { useMemo, useState } from 'react';
import { Check, Copy, Minus, Plus, Save } from 'lucide-react';
import NumberInput from '../common/NumberInput';
import HighJumpApproachDiagram from './HighJumpApproachDiagram';
import HighJumpRhythmPlayer from './HighJumpRhythmPlayer';
import { POST_GAP, STEP_OPTIONS, markPolar, presetApproach, presetFormOf } from '../../engine/highJumpPreset';
import { formatTechnicalMarkForLine } from '../../engine/technicalEngine';
import { copyTextToClipboard } from '../../utils/clipboardFormatter';
import { todayTaipei } from '../../utils/taipeiDate';

const NO_FIX = { curveCm: 0, awayCm: 0, alongCm: 0 };
const meters = (v) => `${v.toFixed(1)} m`;
const degrees = (v) => `${Math.round(v)}°`;

/** 同一個標記的三種量法，選場上方便的一種 */
const METHODS = [['polar', '距離＋角度'], ['tapes', '兩條皮尺'], ['square', '直角']];

function Choice({ label, value, options, onChange }) {
  return (
    <div>
      <div className="font-bold text-ink mb-1">{label}</div>
      <div className="flex gap-1.5">
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`flex-1 h-11 rounded-xs border text-sm font-bold ${value === id ? 'bg-ink text-white border-ink' : 'bg-paper text-ink border-line hover:bg-subtle'}`}>{text}</button>
        ))}
      </div>
    </div>
  );
}

/** 落點偏差：一按 10 公分，不用量得很細 */
function Adjust({ label, plus, minus, value, onChange }) {
  const btn = 'h-11 w-11 shrink-0 rounded-xs border border-line bg-paper text-ink inline-flex items-center justify-center hover:bg-subtle disabled:opacity-40';
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line pb-2.5">
      <div>
        <div className="font-bold text-ink">{label}</div>
        <div className={`text-xs ${value ? 'text-track font-bold' : 'text-muted'}`}>{value === 0 ? '剛好' : `${value > 0 ? plus : minus} ${Math.abs(value)} cm`}</div>
      </div>
      <div className="flex gap-1.5">
        <button type="button" aria-label={`${label}，${minus}多 10 公分`} disabled={value <= -100} onClick={() => onChange(value - 10)} className={btn}><Minus className="w-4 h-4" /></button>
        <button type="button" aria-label={`${label}，${plus}多 10 公分`} disabled={value >= 100} onClick={() => onChange(value + 10)} className={btn}><Plus className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

/** 9／11 步助跑：身高帶出標記，照落點微調，附節奏 */
export default function HighJumpPresetPlanner({ athlete, onSaveTechMark, showToast }) {
  const saved = athlete?.specialtyMetrics?.techMarks?.highJump;
  const [{ form: initial, heightChanged }] = useState(() => presetFormOf(athlete));
  const [form, setForm] = useState(initial);
  const [method, setMethod] = useState('polar');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setFix = (patch) => set({ fix: { ...form.fix, ...patch } });

  const result = useMemo(() => presetApproach(form), [form]);
  const ok = result.status === 'ok';
  const curveAt = form.steps - 5;
  const start = ok && markPolar(result.startX, result.startY);
  const curve = ok && markPolar(result.curveX, result.curveY);
  const changed = Object.values(form.fix).some(Boolean);

  const handleCopy = async () => {
    await copyTextToClipboard(formatTechnicalMarkForLine({
      title: `跳高 ${form.steps} 步助跑`,
      athleteName: athlete?.name,
      lines: [
        `${form.takeoffFoot === 'left' ? '左' : '右'}腳起跳，第一步踩${form.takeoffFoot === 'left' ? '左' : '右'}腳`,
        `起跑點：離近端立柱 ${meters(start.distance)}，和橫桿延長線夾 ${degrees(start.angleDeg)}`,
        `入彎點：離近端立柱 ${meters(curve.distance)}，夾 ${degrees(curve.angleDeg)}（第 ${curveAt} 步）`,
        `不用量角器：起跑點離近端立柱 ${meters(start.distance)}、離遠端立柱 ${meters(start.farDistance)}；入彎點 ${meters(curve.distance)}、${meters(curve.farDistance)}`,
        `節奏：直線 ${Array.from({ length: curveAt }, (_, i) => i + 1).join('、')}｜弧線 1、2、3—4、5，越來越快`,
      ],
    }));
    setCopied(true);
    showToast?.('已複製，可貼到 LINE');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async () => {
    setSaving(true);
    const r2 = (v) => Number(v.toFixed(2));
    try {
      await onSaveTechMark('highJump', {
        method: 'preset', preset: form,
        steps: result.totalSteps, curveSteps: result.curveSteps, straightSteps: result.straightSteps, takeoffFoot: form.takeoffFoot,
        radius: r2(result.radius), out: r2(result.startX), curveBack: r2(result.curveY), back: r2(result.startY),
        errorTags: saved?.errorTags || [],
        ...(saved?.measure ? { measure: saved.measure } : {}),
        updatedAt: todayTaipei(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <div className="space-y-4">
        <section data-guide="hj-data" className="field-sheet p-4 space-y-3 text-sm">
          <h3 className="font-bold text-base text-ink">1. 確認資料</h3>
          {heightChanged && (
            <p className="p-2.5 border-l-4 border-track bg-track-tint text-xs font-bold text-track">身高從 {heightChanged} 變成 {form.heightCm} cm，標記已經重算。請再跑 3 趟確認，然後存檔。</p>
          )}
          <Choice label="全程幾步" value={Number(form.steps)} options={STEP_OPTIONS.map((n) => [n, `${n} 步`])} onChange={(steps) => set({ steps, runM: '', fix: NO_FIX })} />
          <p className="text-xs text-muted leading-relaxed">9 步是直線 4、弧線 5；11 步是直線 6、弧線 5。最後幾步會變慢，或起跳點常跑掉，先用 9 步。</p>
          <Choice label="起跳腳" value={form.takeoffFoot} options={[['left', '左腳'], ['right', '右腳']]} onChange={(takeoffFoot) => set({ takeoffFoot })} />
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block font-bold text-ink mb-1">身高 cm</span>
              <NumberInput min="130" max="200" value={form.heightCm} onChange={(e) => set({ heightCm: e.target.value })} className="w-full h-11 px-3 rounded-xs border border-ink/70 bg-surface text-base font-bold text-ink num-precision" />
            </label>
            <Choice label="性別" value={form.sex} options={[['male', '男'], ['female', '女']]} onChange={(sex) => set({ sex })} />
          </div>
          <label className="block">
            <span className="block font-bold text-ink mb-1">直線跑 {form.steps} 步的總長 m（可不填）</span>
            <NumberInput step="0.1" min="5" max="25" value={form.runM} onChange={(e) => set({ runM: e.target.value })} className="w-full h-11 px-3 rounded-xs border border-ink/70 bg-surface text-base font-bold text-ink num-precision" />
            <span className="block mt-1 text-xs text-muted leading-relaxed">填了會更準：用助跑的節奏直直跑 {form.steps} 步，量起跑線到最後一步腳尖，只量這一次。沒填就用身高估計。</span>
          </label>
        </section>

        <section data-guide="hj-result" className="bg-ink text-white rounded-xs overflow-hidden" aria-live="polite">
          <div className="track-lane-bar" />
          <div className="p-4 space-y-3">
            {ok ? (
              <>
                <div className="text-sm font-bold text-split">2. 助跑距離和角度{changed && '（已微調）'}</div>
                <dl className="grid grid-cols-2 gap-x-4 num-precision">
                  <div><dt className="text-xs text-white/75">起跑點離近端立柱</dt><dd className="text-3xl font-extrabold">{meters(start.distance)}</dd></div>
                  <div><dt className="text-xs text-white/75">和橫桿延長線的夾角</dt><dd className="text-3xl font-extrabold">{degrees(start.angleDeg)}</dd></div>
                </dl>
                <div className="flex gap-1.5" role="group" aria-label="量法">
                  {METHODS.map(([key, text]) => (
                    <button key={key} type="button" aria-pressed={method === key} onClick={() => setMethod(key)} className={`flex-1 h-10 rounded-xs text-xs font-bold ${method === key ? 'bg-white text-ink' : 'bg-white/10 hover:bg-white/20'}`}>{text}</button>
                  ))}
                </div>
                <table className="w-full text-sm num-precision">
                  <thead className="text-xs text-white/75">
                    <tr>
                      <th className="py-1 text-left font-medium">標記</th>
                      {{ polar: ['離近端立柱', '角度'], tapes: ['離近端立柱', '離遠端立柱'], square: ['往外', '再往後'] }[method].map((h) => <th key={h} className="py-1 text-right font-medium">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {[['起跑點', start, result.startX, result.startY], [`入彎點（第 ${curveAt} 步）`, curve, result.curveX, result.curveY]].map(([name, p, x, y]) => (
                      <tr key={name} className="border-t border-white/20 font-bold">
                        <td className="py-1.5 text-left">{name}</td>
                        <td className="py-1.5 text-right">{meters(method === 'square' ? x : p.distance)}</td>
                        <td className="py-1.5 text-right">{method === 'polar' ? degrees(p.angleDeg) : meters(method === 'tapes' ? p.farDistance : y)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-white/80 leading-relaxed">
                  {{
                    polar: '從近端立柱（助跑那一側）拉皮尺。角度從橫桿往外的延長線起算，90° 就是垂直橫桿。角度差 1 度，起跑點大約差 20cm。',
                    tapes: `不用量角器：兩支立柱各拉一條皮尺，兩個長度交會的地方就是標記。立柱之間以 ${POST_GAP} m 計算。`,
                    square: '從近端立柱沿橫桿的延長線往外量，再轉直角往後量。',
                  }[method]}
                  第 {form.steps} 步起跳，最後一步和橫桿夾角約 {result.finalStepDeg}°。{result.measured ? '步長用他自己跑的總長。' : '步長用身高估計。'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1.5 px-3 h-11 rounded-xs bg-white/10 hover:bg-white/20 text-sm font-bold">{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}複製到 LINE</button>
                  {athlete && onSaveTechMark && (
                    <button type="button" disabled={saving} onClick={handleSave} className="inline-flex items-center gap-1.5 px-3 h-11 rounded-xs bg-track hover:bg-track-dark text-sm font-bold disabled:opacity-50"><Save className="w-4 h-4" />{saving ? '儲存中…' : `存給 ${athlete.name}`}</button>
                  )}
                </div>
              </>
            ) : <p className="text-sm">{result.message || '填身高、選性別，就會算出標記。'}</p>}
          </div>
        </section>

        {ok && (
          <section data-guide="hj-tune" className="field-sheet p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base text-ink">3. 跑 3 趟，照落點微調</h3>
              {changed && <button type="button" onClick={() => set({ fix: NO_FIX })} className="h-9 px-3 rounded-xs border border-line bg-paper text-xs font-bold text-ink">回到建議值</button>}
            </div>
            <p className="text-xs text-muted leading-relaxed">看多數落在哪裡，不用每趟改。先調入彎點、重跑，再調起跳點；上面的標記會跟著變。</p>
            <Adjust label={`第 ${curveAt} 步和入彎點`} plus="超過" minus="還差" value={form.fix.curveCm} onChange={(curveCm) => setFix({ curveCm })} />
            <Adjust label="起跳點離桿" plus="太近" minus="太遠" value={form.fix.awayCm} onChange={(awayCm) => setFix({ awayCm })} />
            <Adjust label="起跳點左右" plus="太靠墊子中間" minus="太靠立柱" value={form.fix.alongCm} onChange={(alongCm) => setFix({ alongCm })} />
            <p className="text-xs text-muted leading-relaxed">合適的起跳點大約在立柱內側 {form.sex === 'male' ? 70 : 60}cm、離桿 {form.sex === 'male' ? 75 : 65}cm；跑得越快、桿子越高，會再遠一點。</p>
          </section>
        )}
      </div>

      <div className="space-y-4">
        <section data-guide="hj-rhythm" className="field-sheet p-4 space-y-3 text-sm">
          <h3 className="font-bold text-base text-ink">{form.steps} 步節奏</h3>
          <HighJumpRhythmPlayer steps={Number(form.steps)} initialSpeed={form.speed} onSpeedChange={(speed) => set({ speed })} />
          <ul className="list-disc pl-5 space-y-1 text-xs text-ink leading-relaxed">
            <li>直線：放鬆開始，一步比一步大、比一步快。</li>
            <li>弧線：步子不再刻意加大，靠腳步變快；全身往圓心傾。</li>
            <li>最後兩步：快快踩下去，不要找點、不要刻意下蹲。</li>
          </ul>
          <p className="text-xs text-muted leading-relaxed">先聽 3 次、跟著拍手，再用走的，最後才跑。聲音是練節奏用的，不用每一步都踩得完全一樣。</p>
        </section>
        {ok && (
          <section className="field-sheet p-4">
            <HighJumpApproachDiagram geometry={result} polar={method === 'square' ? null : start} takeoffFoot={form.takeoffFoot} outLabel={`外 ${meters(result.startX)}`} backLabel={`後 ${meters(result.startY)}`} curveLabel="入彎點" />
          </section>
        )}
        <p className="text-xs text-muted leading-relaxed">標記用身高（或直線跑的總長）估計步長，再套澳洲田協的弧線公式；節奏的最後三步參考世界決賽選手，其餘是起始值。都還沒有在國中生身上驗證，以實際落點為準。</p>
      </div>
    </div>
  );
}
