import { LIMITS, PERIOD_RULES_VERSION, PERIOD_SOURCES, PHASES, PROFILE_IDS, PROFILE_LABELS, QUALITIES } from '../../engine/core/periodization/periodRules';
import { RACE_DOSE, RACE_HOURS } from '../../engine/core/periodization/raceDose';
import { defaultWeights } from '../../engine/core/periodization/periodSettings';


const pct = (n) => `${Math.round(n * 100)}%`;
const { taper, raceClear, wave } = LIMITS;

/** 名詞說明：週期化排課怎麼算、哪些有依據、哪些是設計值 */
export default function PeriodRulesStandard() {
  return (
    <details id="period-rules" className="field-sheet overflow-hidden text-xs text-ink">
      <summary className="cursor-pointer bg-paper px-4 py-3 text-sm font-bold">週期化排課：規則與依據</summary>
      <div className="space-y-4 p-4 leading-relaxed">
        <p>系統先算出本週每種能力要練幾份，再把所有時段一起排，挑出整週分數最高的組合。你改任何一堂，其他建議會跟著重算。1 份約等於一堂標準量的課，輕鬆跑則是 30 分鐘。</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li><strong>本週目標</strong>：項目的參考週總量 × 你設定的比重 × 當週的量。上週沒排到的會帶到這週，每項最多 {LIMITS.carryMax} 份。</li>
          <li><strong>當週的量</strong>：四週一循環，{wave.map(pct).join('、')}。連續有紀錄時，一週最多比平均多 {pct(LIMITS.weeklyRise - 1)}。上週平均完成不到 80%，或比預期吃力 1.5 分以上（至少 3 筆回報），這週不加量。段考週降到 {pct(LIMITS.exam)}。</li>
          <li><strong>階段</strong>：距離比賽 9 週以上是一般準備期，4–8 週是專項準備期，3 週內是比賽期。</li>
          <li><strong>減量</strong>：短跑與跳部在比賽前一週 {pct(taper.sprint[1])}、比賽週 {pct(taper.sprint[0])}；中長跑 {pct(taper.distance[1])}、{pct(taper.distance[0])}。強度不降，比賽週不排肌力與跳躍。比賽前 {raceClear.speed} 小時不排速度課，{raceClear.other} 小時不排其他高強度課。</li>
          <li><strong>比賽</strong>：B 級賽會抵掉這週的課，勾選的人有一半以上要比才算；A 級賽那週已經減量，不再扣。比完 {RACE_HOURS} 小時內不排高強度課。比一輪抵幾份：{RACE_DOSE.map((r) => `${r.label}（${Object.entries(r.dose).map(([q, v]) => `${QUALITIES[q].label} ${v}`).join('、')}）`).join('、')}。這些是起始值，沒有找到直接給換算的研究，可以在「週期」裡改。</li>
          <li><strong>間隔</strong>：用實際開始時間計算，也會算上週最後一堂。高強度課之間照「課表判讀」的恢復時間；肌力、跳躍後 48 小時內不排速度課；跳遠、跳高的起跳技術課隔 48 小時。</li>
          <li><strong>高強度課</strong>：超過 {LIMITS.keySoft} 堂會提醒，超過你設定的上限（預設 {LIMITS.keyCapDefault} 堂）不會自動排入。</li>
          <li><strong>單次量</strong>：從文獻範圍的下限開始，逐週增加，最多到中間值。文獻多為成人，速度耐力等三類再打 6–8 折。</li>
          <li><strong>建議</strong>：換課、補課、修正都用同一套評分。只列出不會讓間隔變差、也不超過高強度上限的做法；課表庫裡適合這個項目和階段的課會一起比。解決間隔問題時，先換時間，再換內容，最後才建議拿掉。</li>
          <li><strong>重訓程度</strong>：國一、國二占一半以上時用初學動作，自重、啞鈴、壺鈴為主，從 2 組、每組 8 下以上開始，不排上搏、硬舉和 %1RM。可以在「週期」裡改。</li>
        </ol>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3">預設比重</th>{PHASES.map((p) => <th key={p.id} className="py-1.5 pr-3">{p.label}</th>)}</tr></thead>
            <tbody>
              {PROFILE_IDS.map((id) => (
                <tr key={id} className="border-b border-line/60 align-top">
                  <th className="whitespace-nowrap py-1.5 pr-3">{PROFILE_LABELS[id]}</th>
                  {PHASES.map((p) => <td key={p.id} className="py-1.5 pr-3">{Object.entries(defaultWeights(id, p.id)).map(([q, v]) => `${QUALITIES[q].label} ${v}`).join('、')}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h4 className="font-bold">哪些有依據</h4>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>有文獻</strong>：每類跑步課的距離、強度、間隔與總量；短跑與中長跑的週課安排；2–3 週加量後 1 週減量；賽前減量、維持強度；青少年重訓從少組數、每組 8–15 下、先學會動作開始。</li>
            <li><strong>設計值</strong>：「份」的換算、100m／800m／1500m 以外的比重、四週各週的百分比、給國中生的折扣、評分的加減分。這些是起點，請依選手反應調整。用年級判斷重訓程度也是設計值，實際以會不會做動作為準。</li>
            <li><strong>限制</strong>：文獻中的週課多來自成人菁英。固定週期模式優於其他安排的證據有限，所以系統只給建議，不鎖住你的決定。</li>
          </ul>
        </div>
        <p>重訓的重量、次數、組數、動作順序，寫在下面的「重訓與體能規範」。</p>
        <ul className="space-y-0.5">{PERIOD_SOURCES.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{s.label}</a></li>)}</ul>
        <p className="text-muted">本系統依運動科學文獻整理，僅供訓練教學參考，不是醫療診斷或處方。</p>
        <p className="text-muted">規則版本 {PERIOD_RULES_VERSION}</p>
      </div>
    </details>
  );
}
