import { FATIGUE_KINDS, HEAVY_LEVEL, LEVEL_TEXT, levelsOfType } from '../../engine/core/fatigueModel';
import { EVENT_PROFILES, INDICATORS } from '../../engine/core/eventIndicators';
import { formatRest } from '../../engine/core/sessionInsight';
import { CONTRAST_REST_MIN, PACE_LIMITS, REST_LIMITS, SECONDARY_SHARE, SESSION_RULES_VERSION, SESSION_TYPES, SOURCES, SUPPORT_RULES } from '../../engine/core/sessionRules';

const CONDITIONS = {
  acceleration: '60m 以內，該距離最佳的 95% 以上',
  max_velocity: '60m 以內，MSS 的 95% 以上（Flying Run）',
  sprint_endurance: '60–150m，最佳的 95% 以上',
  speed_endurance: '50–150m，最佳的 88–95%',
  lactate_production: `150m 以上，比 ${PACE_LIMITS.production}m 比賽配速快；短跑組 88% 以上也算`,
  lactate_tolerance: `介於 ${PACE_LIMITS.production}m 與 ${PACE_LIMITS.tolerance}m 比賽配速`,
  vo2max: `介於 ${PACE_LIMITS.tolerance}m 與 ${PACE_LIMITS.vo2max}m 比賽配速`,
  threshold: '約 MAS 的 78–88%',
  intensive_tempo: '短跑組，最佳的 75–88%',
  tempo: '短跑組，最佳的 60–75%',
  strides: '教練標記為漸速跑的段落',
  easy: '比上面都慢',
};
const typeNames = (ids) => ids.map((id) => SESSION_TYPES[id]?.label || SUPPORT_RULES[id]?.shortLabel).filter(Boolean).join('、');
const range = ([a, b], fmt = (x) => x) => (a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`);

/** 名詞說明：課表怎麼判讀、休息怎麼算、哪些有依據 */
export default function SessionRulesStandard() {
  return (
    <details id="session-rules" className="field-sheet overflow-hidden text-xs text-ink">
      <summary className="cursor-pointer bg-paper px-4 py-3 text-sm font-bold">課表判讀與恢復建議：規則與依據</summary>
      <div className="space-y-4 p-4 leading-relaxed">
        <p>
          系統先算出單趟速度，再看兩件事：是該距離最佳的幾 %，以及相當於幾公尺的比賽配速。接著判斷在練什麼，帶入休息時間。
          教練改過的欄位一律以教練為準。
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-line text-muted">
                {['類型', '判斷條件', '趟休', '趟休怎麼取值', '單次總量', '下次高強度', '預期強度'].map((h) => (
                  <th key={h} className="py-1.5 pr-3 font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(SESSION_TYPES).map(([id, t]) => (
                <tr key={id} className="border-b border-line align-top">
                  <td className="py-1.5 pr-3 font-bold">{t.label}</td>
                  <td className="py-1.5 pr-3">{CONDITIONS[id]}</td>
                  <td className="whitespace-nowrap py-1.5 pr-3">{range(t.rest, formatRest)}</td>
                  <td className="py-1.5 pr-3">{t.restRule}</td>
                  <td className="whitespace-nowrap py-1.5 pr-3">
                    {t.volume ? `${range(t.volume.range)} ${t.volume.unit === 'min' ? '分鐘' : 'm'}` : '—'}
                  </td>
                  <td className="whitespace-nowrap py-1.5 pr-3">{range(t.hours)} 小時</td>
                  <td className="py-1.5 pr-3">{t.rpe}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="list-disc space-y-1 pl-5">
          <li>總量超過範圍中段時，下次高強度課取較長的時數，預期強度加 1；低於範圍時減 1。</li>
          <li>
            同一堂有重訓或跳躍時，取需要較久的：
            {Object.values(SUPPORT_RULES).map((r) => `${r.label} ${r.hours} 小時`).join('、')}。
          </li>
          <li>高強度內容不到建議量下限的一半、又沒接近全力時，視為少量，24 小時後可再排。</li>
          <li>80m 以內用 100m 或 200m PB 設定時，起跑加速佔比大，不換算秒數，改看「比當天最快慢 3% 就停」。</li>
          <li>15 歲左右男生的趟間恢復和成人相近，所以不因年紀小縮短休息。</li>
        </ul>
        <div>
          <h4 className="font-bold">複合、變速、金字塔怎麼判讀</h4>
          <ul className="list-disc space-y-1 pl-5">
            <li>每一段各自判讀，再算各類的總量。總量相對於建議量最高的是主要內容，達到下限 {SECONDARY_SHARE * 100}% 的列為次要。</li>
            <li>段間休息 {REST_LIMITS.linkedSec} 秒以內或只是慢跑，視為連續一趟，另外看連起來是全力的幾 %。30 秒衝刺後，肌肉的快速能量約 1 分鐘才恢復一半。</li>
            <li>平均每趟 {REST_LIMITS.shortWorkSec} 秒以內、休息和運動時間相近、{REST_LIMITS.shortMinReps} 趟以上，且比有氧速度快，歸為最大攝氧量的短間歇。</li>
            <li>教練自己設定休息時，也看實際休息：600m 以內、1000m 以內比賽配速，休息達 {REST_LIMITS.longRestRatio} 倍以上偏乳酸生成；不到 {REST_LIMITS.productionMinRatio} 倍偏乳酸耐受。</li>
            <li>同一堂有多個區塊時，列出全部內容，恢復時間取最長。大重量肌力或跳躍後接衝刺，建議隔 {CONTRAST_REST_MIN.join('–')} 分鐘；同堂練肌力與耐力，肌力先做對力量較有利。</li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold">每圈秒數和休息時間</h4>
          <ul className="list-disc space-y-1 pl-5">
            <li>每圈秒數＝操場長度除以目標速度。終點固定，所以 200m 操場跑 300m，第一次過終點線是 100m。操場長度在設定裡改。</li>
            <li>休息依配速平順變化，差 1% 配速不會突然多休一倍。400m、600m 配速的倍數是起始值，其他取自下面的文獻。</li>
            <li>有成績的選手會各自算一次，畫面顯示中間值；快慢差 30 秒以上，會提示可以分兩組出發。</li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold">四種疲勞</h4>
          <p>一堂課累在哪裡，分成四種各 0–4 級。前三種有一種到「{LEVEL_TEXT[HEAVY_LEVEL]}」就算重的課；跑量看整週累積，不單獨讓一堂課變重。</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left">
              <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3 font-bold">類型</th>{FATIGUE_KINDS.map((k) => <th key={k.id} className="py-1.5 pr-3 font-bold">{k.label}</th>)}</tr></thead>
              <tbody>{[...Object.entries(SESSION_TYPES), ...Object.entries(SUPPORT_RULES)].map(([id, t]) => <tr key={id} className="border-b border-line"><td className="py-1.5 pr-3 font-bold">{t.shortLabel || t.label}</td>{levelsOfType(id).map((n, i) => <td key={FATIGUE_KINDS[i].id} className={`py-1.5 pr-3 ${n >= HEAVY_LEVEL ? 'font-bold' : ''}`}>{LEVEL_TEXT[n]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="text-muted">等級是依文獻方向排的起始值，不是量出來的。Thomas 等 2018 的結果是，重訓、跳躍和衝刺後的疲勞主要在肌肉本身，所以不寫成「神經疲勞」。</p>
        </div>
        <div>
          <h4 className="font-bold">各項目的參考指標</h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-line text-muted">
                  {['項目', '有氧供能', '重點課', '輔助課', '看哪些數據'].map((h) => <th key={h} className="py-1.5 pr-3 font-bold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {EVENT_PROFILES.map((p) => (
                  <tr key={p.id} className="border-b border-line align-top">
                    <td className="py-1.5 pr-3 font-bold">{p.label}</td>
                    <td className="whitespace-nowrap py-1.5 pr-3">{p.aerobic || '—'}</td>
                    <td className="py-1.5 pr-3">{typeNames(p.core)}</td>
                    <td className="py-1.5 pr-3">{typeNames(p.support)}</td>
                    <td className="py-1.5 pr-3">{p.indicators.map((id) => INDICATORS[id].label).join('、')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-muted">有氧供能與速度儲備比的分界來自成人研究。重點課與輔助課的分法是依訓練回顧整理的設計值，跨欄與跳高沒有直接對應的文獻。</p>
        </div>
        <div>
          <h4 className="font-bold">哪些有依據，哪些是設計值</h4>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              取自文獻：多數趟休、單次總量與時數的範圍。對象多為成人菁英，國中生請從範圍前半開始。
            </li>
            <li>
              設計值：在範圍內取哪個值、類型的分界、複合課的合併與主次門檻、少量的 24 小時、上坡速度、強節奏跑與輕鬆跑的範圍、無氧與最大攝氧量課的 48 小時、預期強度，以及 1500m 以上的速度衰退。
            </li>
            <li>選手沒有兩項以上 PB 時，「是最佳的幾 %」只是估計。</li>
          </ul>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {Object.values(SOURCES).map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{s.label}</a>
          ))}
        </div>
        <p className="text-muted">版本 {SESSION_RULES_VERSION}。這是排課參考，不是醫療判斷。</p>
      </div>
    </details>
  );
}
