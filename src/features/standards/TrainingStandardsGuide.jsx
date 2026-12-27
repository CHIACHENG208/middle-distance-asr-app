import { useState } from 'react';
import {
  CSCS_AEROBIC_TYPES,
  CSCS_BOOK,
  CSCS_DETRAINING,
  CSCS_FREQUENCY,
  CSCS_GOALS,
  CSCS_PLYO,
  CSCS_RULES_VERSION,
  CSCS_SPRINT_REST_MIN,
  CSCS_VS_ACSM,
  CSCS_YOUTH,
  TEST_TIERS,
  karvonenTarget,
  rehydrationLiters,
} from '../../engine/core/cscsRules';
import { RESISTANCE_SOURCES } from '../../engine/core/resistanceRules';
import NscaYouthTable from './NscaYouthTable';

const TABS = [
  { id: 'strength', label: '重訓' },
  { id: 'order', label: '排序與時期' },
  { id: 'tests', label: '測驗' },
  { id: 'conditioning', label: '有氧、增強式、速度' },
  { id: 'youth', label: '青少年與女生' },
  { id: 'fatigue', label: '疲勞與補水' },
  { id: 'sources', label: '出處' },
];

const Src = ({ children }) => <p className="text-[0.625rem] text-muted">出處：{children}</p>;
const range = ([a, b], unit = '') => (a ? `${a}–${b}${unit}` : `≤${b}${unit}`);

function HrCalc() {
  const [v, setV] = useState({ hrMax: '', age: '14', rhr: '60', pct: '70' });
  const r = karvonenTarget({ hrMax: v.hrMax, age: v.age, rhr: v.rhr, intensityPct: v.pct });
  const f = (k, label, w = 'w-16') => (
    <label className="flex items-center gap-1">{label}<input inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={`h-9 ${w} rounded-xs border border-line bg-surface px-1 text-center font-mono`} /></label>
  );
  return (
    <div className="space-y-1.5 rounded-xs border border-line bg-paper p-3">
      <p className="font-bold">目標心率（Karvonen）</p>
      <div className="flex flex-wrap gap-2">{f('hrMax', '實測最大心率')}{f('age', '年齡', 'w-12')}{f('rhr', '安靜心率', 'w-14')}{f('pct', '強度 %', 'w-12')}</div>
      <p>{r ? <><strong className="font-mono text-track">{r.bpm}</strong> 下／分{r.estimated && <span className="text-muted">（沒有實測最大心率，用 220 − 年齡 = {r.hrMax} 估計，誤差可能很大）</span>}</> : <span className="text-muted">填入安靜心率，以及實測最大心率或年齡。</span>}</p>
      <p className="text-[0.625rem] text-muted">目標心率 =（最大心率 − 安靜心率）× 強度 + 安靜心率。有實測最大心率時優先用實測。</p>
    </div>
  );
}

function WaterCalc() {
  const [pre, setPre] = useState('');
  const [post, setPost] = useState('');
  const r = rehydrationLiters(pre, post);
  return (
    <div className="space-y-1.5 rounded-xs border border-line bg-paper p-3">
      <p className="font-bold">練後補水</p>
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-1">練前體重<input inputMode="decimal" value={pre} onChange={(e) => setPre(e.target.value)} className="h-9 w-16 rounded-xs border border-line bg-surface px-1 text-center font-mono" />kg</label>
        <label className="flex items-center gap-1">練後體重<input inputMode="decimal" value={post} onChange={(e) => setPost(e.target.value)} className="h-9 w-16 rounded-xs border border-line bg-surface px-1 text-center font-mono" />kg</label>
      </div>
      <p>{r ? (r.lostKg > 0 ? <>少了 {r.lostKg} kg，分次補 <strong className="font-mono text-track">{r.liters[0]}–{r.liters[1]}</strong> 公升水和電解質。</> : '體重沒有減少。') : <span className="text-muted">填入練前、練後體重。</span>}</p>
      <p className="text-[0.625rem] text-muted">用練前練後體重差判斷，不要等口渴；每少 1 公斤補 1.25–1.5 公升。</p>
    </div>
  );
}

/** 名詞說明：重訓與體能規範（教練依 CSCS 第四版整理，標出每條出處） */
export default function TrainingStandardsGuide() {
  const [tab, setTab] = useState('strength');
  return (
    <details id="training-standards" className="field-sheet overflow-hidden text-xs text-ink">
      <summary className="cursor-pointer bg-paper px-4 py-3 text-sm font-bold">重訓與體能規範</summary>
      <div className="space-y-3 p-4 leading-relaxed">
        <p>這頁是教練依 {CSCS_BOOK} 整理的規範。課表編輯、排課提醒都照這裡；和其他研究不同時，以這份規範為準，研究的說法列在「出處」。</p>
        <div className="wk-seg flex flex-wrap rounded-lg p-1" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`h-9 rounded-full px-3 font-bold ${tab === t.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{t.label}</button>
          ))}
        </div>

        {tab === 'strength' && (
          <div className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">訓練目標</th><th className="pr-3">重量（%1RM）</th><th className="pr-3">每組次數</th><th className="pr-3">組數</th><th className="pr-3">組間休息</th><th>重點</th></tr></thead>
                <tbody>
                  {Object.entries(CSCS_GOALS).map(([id, g]) => (
                    <tr key={id} className="border-b border-line/60 align-top">
                      <th className="whitespace-nowrap py-1.5 pr-3">{g.label}</th>
                      <td className="py-1.5 pr-3 font-mono">{range(g.pct, '%')}</td>
                      <td className="py-1.5 pr-3 font-mono">{id === 'endurance' ? '≥12' : `${g.reps[0]}–${g.reps[1]}`}</td>
                      <td className="py-1.5 pr-3 font-mono">{g.sets[0]}–{g.sets[1]}</td>
                      <td className="py-1.5 pr-3 font-mono">{g.restSec[1] <= 30 ? '≤30 秒' : g.restSec[1] <= 90 ? '30–90 秒' : '2–5 分'}</td>
                      <td className="py-1.5">{g.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>在課表編輯的重訓段落選「訓練目標」，可以直接帶入組數、次數、休息和 %1RM；不在範圍內會提醒，不會擋存檔。帶入的預設值是表內的一個數字（設計值）。這張表是給一般運動員的，國中生由教練斟酌。</p>
            <p><strong>加重（2-for-2）</strong>：連續兩次課，最後一組都比目標多做 2 下以上，而且動作標準，下次加重。上肢加 2.5–5%，下肢或進階選手加 5–10%。</p>
            <p><strong>拮抗肌平衡</strong>：關節前後肌力差太多時（例如肘伸和肘屈相差到 4 倍），補練較弱的一側。</p>
            <Src>教練規範（CSCS 第四版第 17 章）</Src>
          </div>
        )}

        {tab === 'order' && (
          <div className="space-y-3">
            <p><strong>一堂課的順序</strong>：爆發力動作（上搏、抓舉）→ 多關節動作（深蹲、硬舉、臥推）→ 單關節輔助動作（彎舉、三頭肌下壓）。排錯時課表編輯會提醒。上下肢交替、推拉交替、拮抗肌超級組、同肌群複合組可以不照這個順序。</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left">
                <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">對象／時期</th><th className="pr-3">每週重訓</th><th>重點</th></tr></thead>
                <tbody>{CSCS_FREQUENCY.map((r) => <tr key={r.who} className="border-b border-line/60"><th className="py-1.5 pr-3">{r.who}</th><td className="py-1.5 pr-3">{r.perWeek}</td><td className="py-1.5">{r.goal}</td></tr>)}</tbody>
              </table>
            </div>
            <p><strong>高低交替</strong>：不要連續兩天都排高強度的無氧或最大攝氧量課。<strong>減量</strong>：強度維持，減少量（時間短一點或次數少一點）。段考週可以在行事曆標記，排課會降低量。</p>
            <Src>教練規範（CSCS 第四版第 17、21 章）</Src>
          </div>
        )}

        {tab === 'tests' && (
          <div className="space-y-3">
            <p>同一天測好幾項時，照下面的順序，先測不會累的，有氧一定放最後，避免前面的疲勞影響後面的結果。「測驗日」可以加入內建項目或自己新增項目，系統會自動排好順序。</p>
            <ol className="list-decimal space-y-1 pl-5">{TEST_TIERS.map((t) => <li key={t.tier}><strong>{t.label}</strong>：{t.examples}</li>)}</ol>
            <p><strong>RSI（反應力量指數）</strong>= 跳躍高度（公尺）÷ 觸地時間（秒）。</p>
            <p><strong>國中生</strong>不一定要測 1RM，可以用 5RM、10RM 推估，或用垂直跳、立定跳遠、握力追蹤。要測 1RM，先熟悉動作，每次都要有合格教練在旁邊（NSCA 2009）。</p>
            <Src>教練規範（CSCS 第四版第 7、12、13 章）</Src>
          </div>
        )}

        {tab === 'conditioning' && (
          <div className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">有氧課</th><th className="pr-3">強度</th><th className="pr-3">時間</th><th>目的</th></tr></thead>
                <tbody>{CSCS_AEROBIC_TYPES.map((r) => <tr key={r.label} className="border-b border-line/60 align-top"><th className="py-1.5 pr-3">{r.label}</th><td className="py-1.5 pr-3">{r.intensity}</td><td className="py-1.5 pr-3">{r.time}</td><td className="py-1.5">{r.purpose}</td></tr>)}</tbody>
              </table>
            </div>
            <HrCalc />
            <p><strong>有氧與爆發力</strong>：短跑、跳部選手有氧量太多，可能降低爆發力，要控制有氧的量。這點不適用中長跑選手。</p>
            <p><strong>增強式</strong>：{CSCS_PLYO.intensity}。每堂課觸地次數上限：{Object.entries(CSCS_PLYO.contactsPerSession).map(([k, v]) => `${CSCS_PLYO.levelLabels[k]} ${v[0]}–${v[1]} 次`).join('、')}。跳箱落地面至少 {CSCS_PLYO.boxLandingCm[0]} × {CSCS_PLYO.boxLandingCm[1]} 公分，表面要防滑。</p>
            <p><strong>速度</strong>：全速衝刺（30–100m）每趟之間完全恢復，約 {CSCS_SPRINT_REST_MIN[0]}–{CSCS_SPRINT_REST_MIN[1]} 分鐘；腿很酸、喘不過來時不練最高速度。敏捷訓練要加入看信號反應和減速煞車，不要只跑固定路線。</p>
            <Src>教練規範（CSCS 第四版第 5、18、19、20 章）</Src>
          </div>
        )}

        {tab === 'youth' && (
          <div className="space-y-3">
            <p><strong>國中（15 歲以下）</strong>：每個動作 {CSCS_YOUTH.sets[0]}–{CSCS_YOUTH.sets[1]} 組、每組 {CSCS_YOUTH.reps[0]}–{CSCS_YOUTH.reps[1]} 下，每週 {CSCS_YOUTH.perWeek}。</p>
            <ul className="list-disc space-y-1 pl-5">{CSCS_YOUTH.points.map((p) => <li key={p}>{p}</li>)}</ul>
            <NscaYouthTable />
            <p><strong>女生</strong>：重訓的原則和男生一樣，差別只在重量。重訓不會讓身材變粗壯，也不會變得不柔軟，還能增加骨密度。建議多安排 1–2 個上肢動作（或多 1–2 組）。跳部、跨欄的女生熱身加入落地緩衝、平衡和敏捷，落地時膝蓋不要往內夾，髖和膝蓋彎曲吸收衝擊。</p>
            <p><strong>營養</strong>：不要用極端節食減重；吃夠熱量，蛋白質、鐵和鈣要足夠，可以降低骨骼受傷和其他運動傷害的機會。</p>
            <Src>教練規範（CSCS 第四版第 7 章）</Src>
          </div>
        )}

        {tab === 'fatigue' && (
          <div className="space-y-3">
            <p>疲勞從輕到重：訓練量增加 → 短期疲勞 → 功能性過度負荷（休息幾天就恢復）→ 非功能性過度負荷（要休息幾週）→ 過度訓練症候群。</p>
            <p>單看一個數字不能判斷，要一起看：安靜心率、心率變異度、平常強度下的心率；測驗或配速無故變差；情緒、睡眠、主觀用力和痠痛持續偏高。段考、學業壓力也會累積，段考週要降低高強度課。</p>
            <p><strong>停練</strong>：{CSCS_DETRAINING}</p>
            <WaterCalc />
            <p><strong>補充</strong>：早上的長距離比賽，賽前 3–4 小時吃完正餐；訓練或比賽超過 60 分鐘，中途補充碳水化合物；練完吃碳水化合物加蛋白質。想減重時，適度減少每天的總熱量，不要完全不吃某一類營養。</p>
            <Src>教練規範（CSCS 第四版第 5、6、9、10、21 章）</Src>
          </div>
        )}

        {tab === 'sources' && (
          <div className="space-y-3">
            <p><strong>主要依據</strong>：{CSCS_BOOK}，教練閱讀後整理的規範；app 內文字是改寫，沒有引用課本原文或圖片。</p>
            <div className="overflow-x-auto">
              <p className="mb-1 font-bold">和 ACSM 2026 研究不同的地方（系統照 CSCS）</p>
              <table className="w-full min-w-[520px] text-left">
                <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">項目</th><th className="pr-3">CSCS（系統預設）</th><th>研究的說法</th></tr></thead>
                <tbody>{CSCS_VS_ACSM.map((r) => <tr key={r.topic} className="border-b border-line/60 align-top"><th className="py-1.5 pr-3">{r.topic}</th><td className="py-1.5 pr-3">{r.cscs}</td><td className="py-1.5">{r.acsm}</td></tr>)}</tbody>
              </table>
            </div>
            <ul className="space-y-0.5">{RESISTANCE_SOURCES.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{s.label}</a></li>)}
              <li><a href="https://doi.org/10.1519/JSC.0b013e31819df407" target="_blank" rel="noreferrer" className="underline underline-offset-2">NSCA 2009（Faigenbaum 等）：青少年阻力訓練立場聲明</a></li>
            </ul>
            <p><strong>成績的近期趨勢</strong>：同一個人每場本來就會上下，100–1500m 約 1.0%、3000–10000m 1.4%、跳高和三級跳 1.7%、跳遠和撐竿跳 2.4%、鉛球鐵餅標槍 2.8%，在這個範圍內寫「差不多」。這是成人菁英的數字，國高中生先照用，是起始值。<a href="https://sportsci.org/jour/05/wghtrack.htm" target="_blank" rel="noreferrer" className="underline underline-offset-2">Hopkins 2005</a></p>
            <p className="text-muted">ACSM 2026 只研究 18 歲以上成人。本頁依運動科學文獻與 CSCS 原則整理，僅供訓練教學參考，不是醫療診斷或處方。</p>
            <p className="text-muted">規範版本 {CSCS_RULES_VERSION}</p>
          </div>
        )}
      </div>
    </details>
  );
}
