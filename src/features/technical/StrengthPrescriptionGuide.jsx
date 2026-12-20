import { useState } from 'react';
import { BookOpen, TrendingUp } from 'lucide-react';
import {
  CSCS_BOOK,
  CSCS_FREQUENCY,
  CSCS_GOALS,
  CSCS_RULES_VERSION,
  CSCS_VS_ACSM,
  CSCS_YOUTH,
  cscsLoadIncrease,
} from '../../engine/core/cscsRules';
import { RESISTANCE_SOURCES } from '../../engine/core/resistanceRules';
import { roundToPlate } from './rmTableModel';
import NscaYouthTable from '../standards/NscaYouthTable';

const Src = ({ children }) => <p className="text-[0.625rem] text-muted">出處：{children}</p>;
const pctText = ([a, b]) => (a ? `${a}–${b}%` : `≤${b}%`);
const restText = ([, b]) => (b <= 30 ? '≤30 秒' : b <= 90 ? '30–90 秒' : '2–5 分');

function kgRange(base, [a, b], step) {
  const rm = Number(base);
  if (!(rm > 0)) return '—';
  if (!a) return `${Math.floor((rm * b) / 100 / (Number(step) > 0 ? Number(step) : 2.5) + 1e-9) * (Number(step) > 0 ? Number(step) : 2.5)} kg 以下`;
  // 下限往上取、上限往下取，配重才會落在範圍內
  const s = Number(step) > 0 ? Number(step) : 2.5;
  const lo = Math.ceil((rm * Math.max(a, 50)) / 100 / s - 1e-9) * s;
  const hi = Math.floor((rm * Math.min(b, 100)) / 100 / s + 1e-9) * s;
  if (lo > hi) return `${roundToPlate((rm * (a + b)) / 200, s)} kg`;
  return lo === hi ? `${lo} kg` : `${lo}–${hi} kg`;
}

function LoadIncreaseCalc() {
  const [v, setV] = useState({ target: '5', s1: '', s2: '', kg: '', lower: true, advanced: false });
  const r = cscsLoadIncrease({ targetReps: v.target, lastSetReps: [v.s1, v.s2].filter((x) => x !== ''), loadKg: v.kg, lowerBody: v.lower, advanced: v.advanced });
  const num = (k, label, unit) => (
    <label className="flex items-center gap-1">{label}<input inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="h-9 w-14 rounded-xs border border-line bg-paper px-1 text-center font-mono" />{unit}</label>
  );
  return (
    <div className="space-y-2 rounded-xs border border-line bg-paper/60 p-3">
      <p className="flex items-center gap-1.5 font-bold text-ink"><TrendingUp className="h-4 w-4 text-track" />要不要加重（2-for-2）</p>
      <div className="flex flex-wrap gap-2">
        {num('target', '目標', '下')}
        {num('s1', '上上次最後一組', '下')}
        {num('s2', '上次最後一組', '下')}
        {num('kg', '目前重量', 'kg')}
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="inline-flex items-center gap-1"><input type="radio" checked={v.lower} onChange={() => setV({ ...v, lower: true })} />下肢</label>
        <label className="inline-flex items-center gap-1"><input type="radio" checked={!v.lower} onChange={() => setV({ ...v, lower: false })} />上肢</label>
        <label className="inline-flex items-center gap-1"><input type="checkbox" checked={v.advanced} onChange={(e) => setV({ ...v, advanced: e.target.checked })} />進階選手</label>
      </div>
      <p className="font-bold">
        {r.increase
          ? <>可以加重 {r.pctRange[0]}–{r.pctRange[1]}%{r.kgRange && <>，下次用 <span className="font-mono text-track">{r.kgRange[0]}–{r.kgRange[1]} kg</span></>}。</>
          : r.reason === 'not_yet' ? '還不用加重：要連續兩次最後一組都比目標多 2 下以上。' : <span className="font-normal text-muted">填入目標次數和最近兩次課最後一組做到的次數。</span>}
      </p>
      <p className="text-[0.625rem] text-muted">動作要標準才算。上肢加 2.5–5%；下肢或進階選手加 5–10%。</p>
    </div>
  );
}

/** 技術分析 → 重訓處方：CSCS 目標表、加重、排序、青少年、估算原則與出處 */
export default function StrengthPrescriptionGuide({ base1Rm, plateStep = 2.5 }) {
  return (
    <section className="field-sheet space-y-4 p-4" id="strength-prescription">
      <div className="flex items-center gap-1.5 border-b border-line pb-2.5 font-bold text-ink">
        <BookOpen className="h-4 w-4 text-track" />
        <span>重訓處方規範</span>
        <span className="ml-auto text-[0.625rem] font-normal text-muted">規範版本 {CSCS_RULES_VERSION}</span>
      </div>

      <div className="space-y-2">
        <p className="font-bold text-ink">1. 訓練目標表（重量以上方基準 1RM {Number(base1Rm) > 0 ? `${base1Rm} kg` : '未填'} 換算）</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface text-[0.625rem] text-muted">
                <th className="px-3 py-2">訓練目標</th><th className="px-3 py-2">%1RM</th><th className="px-3 py-2">配重</th><th className="px-3 py-2">每組</th><th className="px-3 py-2">組數</th><th className="px-3 py-2">組間休息</th><th className="px-3 py-2">重點</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {Object.entries(CSCS_GOALS).map(([id, g]) => (
                <tr key={id}>
                  <th className="whitespace-nowrap px-3 py-2 text-ink">{g.label}</th>
                  <td className="px-3 py-2 font-mono">{pctText(g.pct)}</td>
                  <td className="px-3 py-2 font-mono font-bold text-track">{kgRange(base1Rm, g.pct, plateStep)}</td>
                  <td className="px-3 py-2 font-mono">{id === 'endurance' ? '≥12 下' : `${g.reps[0]}–${g.reps[1]} 下`}</td>
                  <td className="px-3 py-2 font-mono">{g.sets[0]}–{g.sets[1]}</td>
                  <td className="px-3 py-2 font-mono">{restText(g.restSec)}</td>
                  <td className="px-3 py-2 text-muted">{g.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted">爆發力的百分比是指上搏、抓舉、借力推這類舉重動作自己的 1RM。這張表給一般運動員，國中生的重量由教練斟酌。課表編輯的重訓段落可以選目標，一鍵帶入組數、次數、休息和 %1RM，不在範圍內會提醒。</p>
        <Src>教練規範（CSCS 第四版第 17 章）</Src>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="font-bold text-ink">2. 加重規則</p>
          <LoadIncreaseCalc />
          <Src>教練規範（CSCS 第四版第 17 章）</Src>
        </div>

        <div className="space-y-2">
          <p className="font-bold text-ink">3. 一堂課的順序</p>
          <p>爆發力動作（上搏、抓舉）→ 多關節動作（深蹲、硬舉、臥推）→ 單關節輔助動作（彎舉、三頭肌下壓）。排錯時課表編輯會提醒。上下肢交替、推拉交替、超級組、複合組可以不照這個順序。</p>
          <p className="font-bold text-ink">4. 每週幾次</p>
          <ul className="space-y-0.5">{CSCS_FREQUENCY.map((r) => <li key={r.who}><span className="font-bold">{r.who}</span>：{r.perWeek}，{r.goal}</li>)}</ul>
          <Src>教練規範（CSCS 第四版第 17 章）</Src>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="font-bold text-ink">5. 國中選手</p>
          <p>每個動作 {CSCS_YOUTH.sets[0]}–{CSCS_YOUTH.sets[1]} 組、每組 {CSCS_YOUTH.reps[0]}–{CSCS_YOUTH.reps[1]} 下，每週 {CSCS_YOUTH.perWeek}。</p>
          <ul className="list-disc space-y-0.5 pl-5">{CSCS_YOUTH.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <Src>教練規範（CSCS 第四版第 7 章）</Src>
          <NscaYouthTable />
        </div>

        <div className="space-y-2">
          <p className="font-bold text-ink">6. 動作安全</p>
          <ul className="list-disc space-y-0.5 pl-5">
            <li>臥推、槓鈴背蹲、過頭三頭肌伸展要有護槓員，開始前說好口令。</li>
            <li>上搏、抓舉、挺舉不安排護槓員；四周淨空，先教會怎麼安全把槓放掉。</li>
            <li>蹲、硬舉、舉重動作：背打直，下背保持自然弧度。臥推不要過度拱腰，槓放到乳頭連線附近。</li>
            <li>BOSU、抗力球適合傷後重建或熱身，不用在最大肌力、速度、爆發力的主課。</li>
          </ul>
          <p className="text-muted">課表編輯裡每個動作會顯示「要護槓」「不要護槓」「姿勢」標籤。</p>
          <Src>教練規範（CSCS 第四版第 15、16 章）</Src>
        </div>
      </div>

      <div className="space-y-2">
        <p className="font-bold text-ink">7. 上方 1RM 估算怎麼算</p>
        <ul className="list-disc space-y-0.5 pl-5">
          <li>用實際舉起的重量和次數，以 Wathen 公式推估 1RM；次數加上「還能再做幾下」超過 10 下就不估，因為誤差太大。</li>
          <li>上搏、抓舉這類舉重動作不用公式估，直接記錄動作標準的 1–3 下重量。</li>
          <li>上方「%1RM 大約能做幾下」是 NSCA 教材常見的對照表，還沒有和課本逐列核對，請以課本為準；個人差異大，只當起點。</li>
          <li>國中生可以用 5RM、10RM 推估，不一定要測 1RM；要測就要先熟悉動作，每次都有合格教練在旁邊。</li>
        </ul>
        <Src>Wathen（NSCA 1RM 推估公式）；教練規範（CSCS 第四版第 7、17 章）；NSCA 2009 青少年立場聲明</Src>
      </div>

      <details className="rounded-xs border border-line p-3">
        <summary className="cursor-pointer font-bold text-ink">出處與和研究不同的地方</summary>
        <div className="mt-2 space-y-2">
          <p>主要依據：{CSCS_BOOK}，教練閱讀後整理；這裡的文字是改寫，沒有引用課本原文或圖片。規範和研究不同時，系統照 CSCS。</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">項目</th><th className="pr-3">CSCS（系統預設）</th><th>研究的說法</th></tr></thead>
              <tbody>{CSCS_VS_ACSM.map((r) => <tr key={r.topic} className="border-b border-line/60 align-top"><th className="py-1.5 pr-3">{r.topic}</th><td className="py-1.5 pr-3">{r.cscs}</td><td className="py-1.5">{r.acsm}</td></tr>)}</tbody>
            </table>
          </div>
          <ul className="space-y-0.5">
            {RESISTANCE_SOURCES.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{s.label}</a></li>)}
            <li><a href="https://doi.org/10.1519/JSC.0b013e31819df407" target="_blank" rel="noreferrer" className="underline underline-offset-2">NSCA 2009（Faigenbaum 等）：青少年阻力訓練立場聲明</a></li>
          </ul>
          <p className="text-muted">ACSM 2026 只研究 18 歲以上成人。本頁僅供訓練教學參考，不是醫療診斷或處方。完整的體能規範（測驗、有氧、增強式、疲勞、補水）在「名詞說明 → 重訓與體能規範」。</p>
        </div>
      </details>
    </section>
  );
}
