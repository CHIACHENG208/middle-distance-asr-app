import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Save } from 'lucide-react';
import NumberInput from '../common/NumberInput';
import HighJumpApproachDiagram from './HighJumpApproachDiagram';
import { APPROACH_STAGES } from '../../data/highJumpApproachPlan';
import {
  APPROACH_SOURCE_URL, TRIAL_RULES, angleFromOffsets, approachSensitivity, averageStep, checkRadiusBySpeed, computeApproach, judgeTrials,
} from '../../engine/highJumpApproach';
import { formatTechnicalMarkForLine } from '../../engine/technicalEngine';
import { copyTextToClipboard } from '../../utils/clipboardFormatter';
import { todayTaipei } from '../../utils/taipeiDate';

const BLANK_TRIALS = Array.from({ length: TRIAL_RULES.runs }, () => ({ curveCm: '', takeoffCm: '', timeSec: '' }));
const BLANK = {
  takeoffFoot: 'left', curveSteps: 5, curveStepsCm: ['', '', '', '', ''], angleMode: 'tape', parallelCm: '', towardCm: '', angleDeg: '',
  alongCm: '', awayCm: '', straightSteps: 4, straightStepCm: '', speed: '',
};
const EXAMPLE = {
  ...BLANK, curveStepsCm: [150, 152, 150, 154, 144], parallelCm: 130, towardCm: 61, alongCm: 70, awayCm: 75, straightStepCm: 150,
};
const meters = (v) => `${v.toFixed(2)} m`;

function Field({ label, hint, unit = 'cm', ...input }) {
  return (
    <label className="block">
      <span className="block font-bold text-ink">{label}</span>
      {hint && <span className="block text-xs text-muted leading-relaxed">{hint}</span>}
      <span className="mt-1 flex items-center gap-1.5">
        <NumberInput min="0" {...input} className="w-full h-11 px-3 rounded-xs border border-ink/70 bg-surface text-base font-bold text-ink num-precision" />
        <span className="text-xs text-muted shrink-0">{unit}</span>
      </span>
    </label>
  );
}

function Choice({ label, value, options, onChange }) {
  return (
    <div>
      <div className="font-bold text-ink mb-1">{label}</div>
      <div className="flex gap-1.5">
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`flex-1 min-w-0 h-11 px-1 rounded-xs border text-sm font-bold ${value === id ? 'bg-ink text-white border-ink' : 'bg-paper text-ink border-line hover:bg-subtle'}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const Step = ({ n, title, children }) => (
  <fieldset className="field-sheet p-4 space-y-3 text-sm">
    <legend className="sr-only">{title}</legend>
    <h3 className="font-bold text-base text-ink">{n}. {title}</h3>
    {children}
  </fieldset>
);

/** 由選手自己的腳印算入彎點和起跑點；缺資料就說缺什麼，不代填 */
export default function HighJumpFootprintCalculator({ athlete, onSaveTechMark, showToast }) {
  const saved = athlete?.specialtyMetrics?.techMarks?.highJump;
  const [form, setForm] = useState(() => ({ ...BLANK, ...(saved?.measure?.form || {}) }));
  const [trials, setTrials] = useState(() => saved?.measure?.trials || BLANK_TRIALS);
  const [before, setBefore] = useState(null); // 看範例前的數字；離開範例時放回來
  const isExample = before !== null;
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const bind = (key) => ({ value: form[key], onChange: (e) => set({ [key]: e.target.value }) });
  const setCurveSteps = (n) => set({ curveSteps: n, curveStepsCm: Array.from({ length: n }, (_, i) => form.curveStepsCm[i] ?? '') });

  const stepCm = averageStep(form.curveStepsCm);
  const angleDeg = form.angleMode === 'tape' ? angleFromOffsets(form.parallelCm, form.towardCm) : form.angleDeg;
  const input = { curveSteps: form.curveSteps, stepCm, angleDeg, alongCm: form.alongCm, awayCm: form.awayCm, straightSteps: form.straightSteps, straightStepCm: form.straightStepCm };
  const key = JSON.stringify(input);
  const result = useMemo(() => computeApproach(input), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const error = useMemo(() => approachSensitivity(input), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = result.status === 'ok';
  const sex = athlete?.sex === 'female' ? 'female' : athlete?.sex === 'male' ? 'male' : null;
  const speedCheck = ok ? checkRadiusBySpeed(result.radius, form.speed, sex) : null;
  const verdict = judgeTrials(trials);
  const needStraight = Number(form.straightSteps) > 0 && !form.straightStepCm;

  const handleCopy = async () => {
    await copyTextToClipboard(formatTechnicalMarkForLine({
      title: '跳高助跑丈量',
      athleteName: athlete?.name,
      lines: [
        `${form.takeoffFoot === 'left' ? '左' : '右'}腳起跳，共 ${result.totalSteps} 步（直線 ${result.straightSteps}＋弧線 ${result.curveSteps}）`,
        '都從近端立柱量：先沿橫桿延長線往外，再轉直角往後',
        `入彎點：往外 ${meters(result.curveX)}、往後 ${meters(result.curveY)}`,
        result.straightSteps > 0 && `起跑點：往外 ${meters(result.startX)}、往後 ${meters(result.startY)}`,
        `方向標記：往外 ${meters(result.guide.x)}、往後 ${meters(result.guide.y)}`,
        '這是試跑的起點，跑順了再微調',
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
        method: 'footprint',
        steps: result.totalSteps, curveSteps: result.curveSteps, straightSteps: result.straightSteps, takeoffFoot: form.takeoffFoot,
        radius: r2(result.radius), out: r2(result.curveX), curveBack: r2(result.curveY), back: r2(result.startY),
        errorTags: saved?.errorTags || [],
        measure: { form, trials, savedAt: todayTaipei() },
        ...(saved?.preset ? { preset: saved.preset } : {}),
        updatedAt: todayTaipei(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <div className="space-y-4">
        <section className="field-sheet p-4 space-y-2 text-sm leading-relaxed">
          <p className="text-ink">先讓選手用習慣的速度助跑起跳 3 次以上，用手機錄影，或請人在地上標出腳印，再填下面的數字。</p>
          <p className="text-xs text-muted">每個腳印都量鞋子中間；步長量兩個腳印的直線距離，不要沿弧線拉皮尺。</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {isExample ? (
              <button type="button" onClick={() => { setForm(before.form); setTrials(before.trials); setBefore(null); }} className="h-10 px-3 rounded-xs border border-ink bg-ink text-white text-xs font-bold">離開範例，填選手的數字</button>
            ) : (
              <>
                <button type="button" onClick={() => { setBefore({ form, trials }); setForm(EXAMPLE); setTrials(BLANK_TRIALS); }} className="h-10 px-3 rounded-xs border border-line bg-paper text-xs font-bold text-ink">看範例</button>
                <button type="button" onClick={() => { setForm(BLANK); setTrials(BLANK_TRIALS); }} className="h-10 px-3 rounded-xs border border-line bg-paper text-xs font-bold text-ink">清空</button>
              </>
            )}
          </div>
        </section>

        <Step n={1} title="弧線">
          <Choice label="起跳腳" value={form.takeoffFoot} options={[['left', '左腳'], ['right', '右腳']]} onChange={(v) => set({ takeoffFoot: v })} />
          <Choice label="弧線跑幾步（踩到起跳點算最後一步）" value={Number(form.curveSteps)} options={[3, 4, 5, 6, 7].map((n) => [n, `${n}`])} onChange={setCurveSteps} />
          <div>
            <div className="font-bold text-ink">弧線每一步的長度</div>
            <div className="text-xs text-muted mb-1">從入彎點開始量。填幾格就平均幾格。</div>
            <div className="grid grid-cols-4 gap-1.5">
              {form.curveStepsCm.map((v, i) => (
                <NumberInput key={i} min="0" aria-label={`弧線第 ${i + 1} 步，公分`} placeholder={`第 ${i + 1} 步`} value={v} onChange={(e) => set({ curveStepsCm: form.curveStepsCm.map((x, j) => (j === i ? e.target.value : x)) })} className="w-full h-11 px-2 rounded-xs border border-ink/70 bg-surface text-base font-bold text-ink num-precision placeholder:text-xs placeholder:font-normal" />
              ))}
            </div>
            <div className="mt-1 text-xs text-muted">平均 {stepCm ? `${stepCm.toFixed(0)} cm` : '—'}</div>
          </div>
        </Step>

        <Step n={2} title="最後一步">
          <Choice label="角度怎麼量" value={form.angleMode} options={[['tape', '用皮尺'], ['degree', '已經知道角度']]} onChange={(v) => set({ angleMode: v })} />
          {form.angleMode === 'tape' ? (
            <>
              <p className="text-xs text-muted leading-relaxed">只看最後兩個腳印，不看腳尖朝哪裡。</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="沿橫桿方向" hint="兩個腳印差多少" {...bind('parallelCm')} />
                <Field label="往橫桿靠近" hint="兩個腳印差多少" {...bind('towardCm')} />
              </div>
              <div className="text-xs text-muted">和橫桿的夾角 {angleDeg ? `${angleDeg.toFixed(0)} 度` : '—'}</div>
            </>
          ) : (
            <Field label="最後兩個腳印連線和橫桿的夾角" unit="度" {...bind('angleDeg')} />
          )}
        </Step>

        <Step n={3} title="起跳點">
          <p className="text-xs text-muted leading-relaxed">從近端立柱旁、橫桿端點正下方的地面開始量。</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="沿橫桿往內" hint="往另一根立柱的方向" {...bind('alongCm')} />
            <Field label="離橫桿" hint="垂直橫桿往外" {...bind('awayCm')} />
          </div>
        </Step>

        <Step n={4} title="直線">
          <Choice label="直線跑幾步" value={Number(form.straightSteps)} options={[0, 2, 3, 4, 5, 6].map((n) => [n, `${n}`])} onChange={(v) => set({ straightSteps: v })} />
          {Number(form.straightSteps) > 0 && <Field label="直線平均步長" hint="沒填就只算入彎點" {...bind('straightStepCm')} />}
        </Step>
      </div>

      <div className="space-y-4">
        <section aria-live="polite" className="bg-ink text-white rounded-xs overflow-hidden">
          <div className="track-lane-bar" />
          <div className="p-4 space-y-3">
            {isExample && <p className="text-xs font-bold text-split">範例數字，不是選手的資料，不能儲存。</p>}
            {ok ? (
              <>
                <div className="grid grid-cols-2 gap-4 num-precision">
                  {[['入彎點', result.curveX, result.curveY], ...(result.straightSteps > 0 ? [['起跑點', result.startX, result.startY]] : [])].map(([name, x, y]) => (
                    <div key={name}>
                      <div className="text-sm font-bold text-split">{name}</div>
                      <div className="text-2xl font-extrabold">外 {meters(x)}</div>
                      <div className="text-2xl font-extrabold">後 {meters(y)}</div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-white/80 leading-relaxed">
                  從近端立柱，沿橫桿延長線往外量，再轉直角往後量。方向標記放在外 {meters(result.guide.x)}、後 {meters(result.guide.y)}。共 {result.totalSteps} 步，弧線半徑約 {result.radius.toFixed(1)} m。
                </p>
                {needStraight && <p className="text-xs text-split">填直線平均步長，就能算起跑點。</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1.5 px-3 h-11 rounded-xs bg-white/10 hover:bg-white/20 text-sm font-bold">
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}複製到 LINE
                  </button>
                  {athlete && onSaveTechMark && (
                    <button type="button" disabled={isExample || saving} onClick={handleSave} className="inline-flex items-center gap-1.5 px-3 h-11 rounded-xs bg-track hover:bg-track-dark text-sm font-bold disabled:opacity-50">
                      <Save className="w-4 h-4" />{saving ? '儲存中…' : `存給 ${athlete.name}`}
                    </button>
                  )}
                </div>
              </>
            ) : result.status === 'missing' ? (
              <p className="text-sm leading-relaxed">還缺：{result.missing.join('、')}</p>
            ) : (
              <p className="text-sm leading-relaxed flex gap-2"><AlertTriangle className="w-4 h-4 mt-1 shrink-0 text-split" />{result.message}</p>
            )}
          </div>
        </section>

        {ok && (
          <section className="field-sheet p-4">
            <HighJumpApproachDiagram geometry={result} takeoffFoot={form.takeoffFoot} outLabel={`外 ${meters(result.startX)}`} backLabel={`後 ${meters(result.startY)}`} curveLabel={result.straightSteps > 0 ? '入彎點' : ''} />
          </section>
        )}

        {ok && error && (
          <section className="field-sheet p-4 space-y-2 text-sm">
            <h3 className="font-bold text-base text-ink">量錯會差多少</h3>
            <ul className="space-y-1 text-ink num-precision">
              {[['步長差 5cm', error.step], ['角度差 3 度', error.angle], ['步數算錯 1 步', error.count]].map(([name, e]) => (
                <li key={name} className="flex justify-between gap-3 border-b border-line pb-1"><span>{name}</span><span>入彎點外 ±{e.x.toFixed(2)}、後 ±{e.y.toFixed(2)} m</span></li>
              ))}
            </ul>
            <p className="text-xs text-muted">步數影響最大，請用影片數清楚。</p>
            <Field label="用速度再核對一次（可不填）" hint="起跳前最後幾步的速度" unit="m/s" step="0.1" {...bind('speed')} />
            {Number(form.speed) > 0 && !speedCheck && <p className="text-xs text-muted">{sex ? '速度請填 3–9 m/s。' : '要先設定選手性別才能核對。'}</p>}
            {speedCheck && (
              <p className={`text-xs leading-relaxed ${speedCheck.recheck ? 'text-track font-bold' : 'text-muted'}`}>
                依速度估計半徑約 {speedCheck.expected.toFixed(1)} m，腳印算出來{speedCheck.diffPct >= 0 ? '大' : '小'} {Math.abs(speedCheck.diffPct).toFixed(0)}%。{speedCheck.recheck ? '差距較大，建議重量一次。' : ''}這個估計來自成人菁英，國中生只當參考。
              </p>
            )}
          </section>
        )}

        <section className="field-sheet p-4 space-y-3 text-sm">
          <h3 className="font-bold text-base text-ink">試跑 {TRIAL_RULES.runs} 趟，看標記準不準</h3>
          <p className="text-xs text-muted leading-relaxed">填腳落在標記前後幾公分，踩準填 0。結果會和標記一起儲存。</p>
          <div className="grid grid-cols-[2.5rem_1fr_1fr_1fr] gap-1.5 items-center text-center">
            {['趟', '入彎點差 cm', '起跳點差 cm', '全程秒數'].map((h) => <span key={h} className="text-xs font-bold text-muted">{h}</span>)}
            {trials.map((row, i) => (
              <React.Fragment key={i}>
                <span className="font-bold">{i + 1}</span>
                {[['curveCm', '入彎點差幾公分'], ['takeoffCm', '起跳點差幾公分'], ['timeSec', '全程秒數']].map(([k, name]) => (
                  <NumberInput key={k} aria-label={`第 ${i + 1} 趟${name}`} step={k === 'timeSec' ? '0.01' : '1'} value={row[k]} onChange={(e) => setTrials(trials.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} className="w-full h-10 px-1 text-center rounded-xs border border-ink/70 bg-surface font-bold text-ink num-precision" />
                ))}
              </React.Fragment>
            ))}
          </div>
          <ul className="space-y-1">
            {APPROACH_STAGES.filter((s) => s.check).map((s) => {
              const marks = s.check.map((c) => verdict[c]);
              const tooShort = s.id >= 3 && !(ok && result.totalSteps >= 7);
              const state = tooShort ? ['要先量好 7 步以上', 'text-muted'] : marks.includes(false) ? ['還沒過', 'text-track'] : marks.includes(null) ? ['5 趟還沒填完', 'text-muted'] : ['過關', 'text-turf'];
              return (
                <li key={s.id} className="flex justify-between gap-3 border-b border-line pb-1">
                  <span className="text-ink">第 {s.id} 階段・{s.name}</span><span className={`font-bold shrink-0 ${state[1]}`}>{state[0]}</span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted">差距在 {TRIAL_RULES.marginCm}cm 內要有 {TRIAL_RULES.need} 趟；第 4 階段另看 5 趟時間相差 {TRIAL_RULES.timeSpreadSec} 秒以內。節奏和姿勢仍由教練看。</p>
        </section>

        <p className="text-xs text-muted leading-relaxed">
          算法參考<a href={APPROACH_SOURCE_URL} target="_blank" rel="noreferrer" className="font-bold text-track underline underline-offset-2">澳洲田協的助跑計算機</a>，假設弧線半徑固定、每步等長。這是試跑的起點，沒有經過研究驗證；選手原本跑得順，不要為了配合數字硬改。
        </p>
      </div>
    </div>
  );
}
