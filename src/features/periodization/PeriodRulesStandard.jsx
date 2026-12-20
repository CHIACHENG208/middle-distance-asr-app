import { LIMITS, PERIOD_RULES_VERSION, PERIOD_SOURCES, PHASES, PROFILE_IDS, PROFILE_LABELS, QUALITIES } from '../../engine/core/periodization/periodRules';
import { defaultWeights } from '../../engine/core/periodization/periodSettings';
import { RESISTANCE_GOALS, RESISTANCE_RULES_VERSION, RESISTANCE_SOURCES, YOUTH_PCT_ALERT } from '../../engine/core/resistanceRules';

const { strength, hypertrophy, power } = RESISTANCE_GOALS;

const pct = (n) => `${Math.round(n * 100)}%`;
const { taper, raceClear, wave } = LIMITS;

/** 名詞說明：週期化排課怎麼算、哪些有依據、哪些是設計值 */
export default function PeriodRulesStandard() {
  return (
    <details id="period-rules" className="field-sheet overflow-hidden text-xs text-ink">
      <summary className="cursor-pointer bg-paper px-4 py-3 text-sm font-bold">週期化排課與重訓：規則與依據</summary>
      <div className="space-y-4 p-4 leading-relaxed">
        <p>系統先算出本週每種能力要練幾份，再把所有時段一起排，挑出整週分數最高的組合。你改任何一堂，其他建議會跟著重算。1 份約等於一堂標準量的課，輕鬆跑則是 30 分鐘。</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li><strong>本週目標</strong>：項目的參考週總量 × 你設定的比重 × 當週的量。上週沒排到的會帶到這週，每項最多 {LIMITS.carryMax} 份。</li>
          <li><strong>當週的量</strong>：四週一循環，{wave.map(pct).join('、')}。連續有紀錄時，一週最多比平均多 {pct(LIMITS.weeklyRise - 1)}。上週平均完成不到 80%，或比預期吃力 1.5 分以上（至少 3 筆回報），這週不加量。段考週降到 {pct(LIMITS.exam)}。</li>
          <li><strong>階段</strong>：距離比賽 9 週以上是一般準備期，4–8 週是專項準備期，3 週內是比賽期。</li>
          <li><strong>減量</strong>：短跑與跳部在比賽前一週 {pct(taper.sprint[1])}、比賽週 {pct(taper.sprint[0])}；中長跑 {pct(taper.distance[1])}、{pct(taper.distance[0])}。強度不降，比賽週不排肌力與跳躍。比賽前 {raceClear.speed} 小時不排速度課，{raceClear.other} 小時不排其他高強度課。</li>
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
        <div>
          <h4 className="font-bold">重訓怎麼排</h4>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>{strength.label}</strong>：{strength.pctMin}% 1RM 以上、每個動作 {strength.setsMin}–{strength.setsMax} 組、排在課的前段、每週至少 {strength.perWeekMin} 次。</li>
            <li><strong>{hypertrophy.label}</strong>：每個肌群每週 {hypertrophy.weeklySetsMin} 組以上，放慢下放（離心）有幫助。</li>
            <li><strong>{power.label}</strong>：{power.pctMin}–{power.pctMax}% 1RM、每個動作總次數 {power.repsTotalMax} 下以內（例如 4×6、6×4）、往上盡量快；上搏、高拉這類舉重動作也有效。</li>
            <li><strong>不是必要的</strong>：每組做到力竭、自由重量或機器、組間休息長短、遞減組、放慢節奏、加壓帶，在研究裡都沒有一致的差別。真正有用的是規律練、逐步加重。</li>
            <li><strong>加重</strong>：連續兩次課都比目標多做 1–2 下，下次加重；大肌群動作加 5–10%，小肌群加 2–5%。</li>
            <li><strong>國中生</strong>：上面的數字來自 18 歲以上成人。國中生先學會動作再加重，要有教練在旁邊看。超過 {YOUTH_PCT_ALERT}% 1RM 時課表編輯會提醒（設計值）。</li>
          </ul>
          <p className="mt-1 text-muted">編輯重訓課時，爆發力動作超過 {power.repsTotalMax} 下、排在後面，或重量偏重，會在下方提醒，不會改你的課表。規則版本 {RESISTANCE_RULES_VERSION}。</p>
        </div>
        <ul className="space-y-0.5">{[...PERIOD_SOURCES, ...RESISTANCE_SOURCES].map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{s.label}</a></li>)}</ul>
        <p className="text-muted">本系統依運動科學文獻整理，僅供訓練教學參考，不是醫療診斷或處方。</p>
        <p className="text-muted">規則版本 {PERIOD_RULES_VERSION}</p>
      </div>
    </details>
  );
}
