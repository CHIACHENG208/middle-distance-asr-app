import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ASK_FIRST_ACTION,
  BANDS,
  BONE_ACTION,
  BASELINE_STAGES,
  CAPS,
  CONFIDENCE_LEVELS,
  CURVES,
  DOMAIN_LABELS,
  ITEMS,
  PRE_KEYS,
  REQUIREMENTS as REQ,
  STATUS_SCORE_VERSION,
  scoreStatus,
} from '../../engine/core/statusScore';
import { WATCH_RULES as WATCH } from '../../engine/core/watchSignals';

export const STATUS_SCORE_HASH = '#status-score';

const pct = (ratio) => `${Math.round(ratio * 100)}%`;
const sessionRule = `${REQ.sessionMaxAgeDays} 天內的課`;

// 每個項目「量什麼」與「什麼時候才計分」；分數與換算點一律讀取計算引擎的設定
const ITEM_RULES = {
  fatigue: '練前問卷已答',
  soreness: '練前問卷已答',
  sleep: '練前問卷已答；有填時數時取較低者',
  stress: '練前問卷已答',
  completion: `${sessionRule}；因時間、教練調整或疼痛而減少的不計`,
  rpeGap: `${sessionRule}，且有預期強度`,
  fade: `${sessionRule}，同距離至少 ${REQ.fadeMinReps} 趟`,
};

const CURVE_ROWS = [
  { key: 'absolute', label: '練前四題：固定標準', unit: ' 分', note: '1 最好，5 最差' },
  { key: 'relative', label: '練前四題：比自己平常差', unit: ' 級', note: '平常＝近 28 天的中位數' },
  { key: 'sleepHours', label: '睡眠時數', unit: ' 小時' },
  { key: 'completion', label: '上一堂完成率', unit: '%' },
  { key: 'rpeGap', label: '實際強度比預期高', unit: ' 分' },
  { key: 'fade', label: '後段變慢', unit: '%', note: '最後兩趟和最前兩趟比' },
];

const EXAMPLE = {
  painAnswered: true,
  pre: { isToday: true, fatigue: 4, soreness: 4, sleep: 3, stress: 2 },
  baseline: { days: 30, fatigue: 2, soreness: 2, sleep: 2, stress: 2 },
  session: { ageDays: 1, completionPct: (4 / 6) * 100, rpe: 9, expectedRpe: 7 },
};

function Block({ title, children }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function Table({ head, rows }) {
  return (
    <table className="w-full border-collapse text-left text-xs leading-relaxed">
      <thead>
        <tr className="border-b border-line text-muted">
          {head.map((h) => (
            <th key={h} className="whitespace-nowrap py-1.5 pr-3 font-bold last:pr-0">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="text-ink">
        {rows.map((cells) => (
          <tr key={cells[0]} className="border-b border-line align-top last:border-0">
            {cells.map((cell, i) => (
              <td key={head[i]} className={`py-1.5 pr-3 last:pr-0 ${i === 0 ? 'font-bold' : ''}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function bandRange(index) {
  const top = index === 0 ? 100 : BANDS[index - 1].min - 1;
  return `${BANDS[index].min}–${top}`;
}

function daysRange(index) {
  const { minDays } = BASELINE_STAGES[index];
  return index === 0 ? `${minDays} 天以上` : `${minDays}–${BASELINE_STAGES[index - 1].minDays - 1} 天`;
}

function StandardBody() {
  const example = scoreStatus(EXAMPLE);
  const domainTotal = (d) =>
    Object.values(ITEMS).reduce((sum, item) => (item.domain === d ? sum + item.points : sum), 0);
  const basePoints = domainTotal('A') + domainTotal('B');

  return (
    <div className="space-y-6 border-t border-line p-4">
      <Block title="分數代表什麼">
        <p className="text-xs leading-relaxed text-ink">
          分數回答「今天適不適合照原課表練」。它不是體能、健康或受傷機率，也不用來排名。只有練前問卷能用來計分，練後才答的不算。有疼痛時一律改替代課表；傷後回歸中的選手依回歸階段練習。
        </p>
        <Table
          head={['分數', '等級', '建議']}
          rows={BANDS.map((b, i) => [bandRange(i), `${b.id} ${b.label}`, b.action])}
        />
      </Block>

      <Block title="什麼時候不給分">
        <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink">
          <li>今天的疲勞、痠痛、睡眠、壓力與疼痛題，有一題沒答。</li>
          <li>只有練後回報，沒有練前問卷。</li>
          <li>回報有不適，但痛點明細沒有送到。</li>
          <li>
            小腿前側、足踝、腳跟、前掌、髖、骨盆或下背疼痛：不論幾分，都顯示「{BONE_ACTION}」。
          </li>
          <li>勾選身體警訊：直接顯示「停止跑跳，轉介防護員」。</li>
        </ul>
      </Block>

      <Block title="計分公式">
        <div className="space-y-1 rounded-xs border border-line bg-paper p-3 text-xs font-bold leading-relaxed text-ink">
          <div>原始分數 = 已取得分數 ÷ 可得分數 × 100</div>
          <div>狀態分 = 原始分數與所有上限中的最低值，四捨五入</div>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          沒有資料的項目不列入可得分數，不補值也不扣分。
        </p>
      </Block>

      <Block title={`配分（共 ${basePoints} 分，以練前狀態為主）`}>
        {Object.entries(DOMAIN_LABELS).map(([domain, label]) => (
          <div key={domain} className="space-y-1">
            <div className="text-xs font-bold text-track">
              {label} {domainTotal(domain)} 分
            </div>
            <Table
              head={['項目', '配分', '何時計分']}
              rows={Object.entries(ITEMS)
                .filter(([, item]) => item.domain === domain)
                .map(([key, item]) => [item.label, item.points, ITEM_RULES[key]])}
            />
          </div>
        ))}
      </Block>

      <Block title="換算：每項拿到幾成配分">
        <p className="text-xs leading-relaxed text-muted">兩點之間按比例計算，超出範圍取最接近的一端。</p>
        <dl className="divide-y divide-line">
          {CURVE_ROWS.map((row) => (
            <div key={row.key} className="space-y-1.5 py-2.5 first:pt-0">
              <dt className="text-xs font-bold text-ink">
                {row.label}
                {row.note && <span className="font-normal text-muted">（{row.note}）</span>}
              </dt>
              <dd className="flex flex-wrap gap-1.5">
                {CURVES[row.key].map(([x, y]) => (
                  <span key={x} className="rounded-xs border border-line bg-paper px-2 py-1 text-xs text-ink">
                    {String(x).replace('-', '−')}
                    {row.unit} → <strong>{y}%</strong>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </Block>

      <Block title="練前四題：固定標準與個人標準怎麼混合">
        <Table
          head={['完整回報天數', '固定標準', '個人標準']}
          rows={BASELINE_STAGES.map((s, i) => [daysRange(i), pct(1 - s.personalShare), pct(s.personalShare)])}
        />
      </Block>

      <Block title="分數上限">
        <p className="text-xs leading-relaxed text-muted">
          同時符合多項時取最低的上限。
        </p>
        <Table head={['情況', '最高分']} rows={Object.values(CAPS).map((c) => [c.reason, c.limit])} />
        <p className="text-xs leading-relaxed text-muted">
          「明顯變差」是任一練前題目比平常差 2 級以上；回報未滿 14 天的選手，則是任一題 4 分以上。
        </p>
      </Block>

      <Block title="什麼時候要再確認">
        <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink">
          <li>臨界：任一題只要差 1 級，建議就會在「照課表」和「減量或恢復」之間改變。單日問卷本來就有誤差，請先問選手。</li>
          <li>{DOMAIN_LABELS.B}拿不到一半：只提醒教練看分項，不另外壓低分數。</li>
          <li>只有問卷、沒有上一堂資料：C、D 級改顯示「{ASK_FIRST_ACTION}」，不直接建議減量。</li>
        </ul>
      </Block>

      <Block title="手錶：另外看，不算在分數內">
        <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink">
          <li>
            HRV：近 7 天平均和自己 60 天平均比，差超過 {WATCH.hrvBandSd} 個標準差，顯示「低於平常」或「高於平常」。近 7 天至少{' '}
            {WATCH.hrvMinWeek} 筆，基線至少 {WATCH.hrvMinBaseline} 筆。
          </li>
          <li>
            安靜心率：今天比平常高 {WATCH.rhrHighBpm} 下以上就標示。基線至少 {WATCH.rhrMinBaseline} 筆。
          </li>
          <li>顯示在分數下方供參考，不影響分數、等級與建議。沒有手錶的選手不會出現這一欄。</li>
        </ul>
      </Block>

      <Block title="信心">
        <Table
          head={['信心', '回報天數', '可計分的配分']}
          rows={CONFIDENCE_LEVELS.map((c) =>
            c.minDays ? [c.label, `${c.minDays} 天以上`, `${c.minPoints} 分以上`] : [c.label, '其他情況', '其他情況']
          )}
        />
        <p className="text-xs leading-relaxed text-muted">
          信心只表示資料夠不夠，不是準確率。課表目前還沒有預定趟數與預期強度，「{DOMAIN_LABELS.B}」無法計分，所以現在最高只會到「中」。
        </p>
      </Block>

      <Block title="計算範例">
        <p className="text-xs leading-relaxed text-ink">
          選手平常四題都是 2，已回報 30 天。今天疲勞 4、痠痛 4、睡眠 3、壓力 2；上一堂 6 趟完成 4 趟，預期強度 7、實際 9。
        </p>
        <Table
          head={['項目', '得幾成', '得分']}
          rows={example.items.map((item) => [item.label, `${item.pct}%`, `${item.got} / ${item.max}`])}
        />
        <p className="text-xs font-bold leading-relaxed text-ink">
          原始 {example.raw} 分，上限 {Math.min(...example.caps.map((c) => c.limit))} 分，結果是 {example.score} 分：
          {example.action}。
        </p>
      </Block>

      <Block title="哪些有依據，哪些沒有">
        <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink">
          <li>有研究支持：用主觀問卷監測、青少年睡 8 小時以上、HRV 看 7 天平均並和自己比。</li>
          <li>沒有直接證據：每項配分、等級分界、上限，以及主課減量 20%。</li>
          <li>不列入計分：近 7 天負荷變化。它等同急慢性負荷比，目前沒有證據支持拿來量化調整訓練，只在名單顯示。</li>
        </ul>
      </Block>

      <Block title="使用限制">
        <p className="text-xs leading-relaxed text-ink">
          配分、換算點與上限都是設計的起始值，還沒有本隊資料證明它們準確。目前為試行，只供教練對照，不會自動改課表，也不顯示給選手。版本{' '}
          {STATUS_SCORE_VERSION}。
        </p>
      </Block>
    </div>
  );
}

// 今日狀態分的評分標準（教練端「名詞說明」頁）。由名單的「看完整評分標準」進來時自動展開
export default function StatusScoreStandard() {
  const { hash } = useLocation();
  const linked = hash === STATUS_SCORE_HASH;
  const [open, setOpen] = useState(linked);
  const ref = useRef(null);

  useEffect(() => {
    if (!linked) return;
    setOpen(true);
    ref.current?.scrollIntoView({ block: 'start' });
  }, [linked]);

  return (
    <details
      ref={ref}
      id={STATUS_SCORE_HASH.slice(1)}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="field-sheet scroll-mt-28 overflow-hidden"
    >
      <summary className="cursor-pointer p-4">
        <span className="text-base font-bold text-ink">今日狀態分：評分標準（試行）</span>
        <span className="mt-1 block text-xs text-muted">
          分數怎麼算、{PRE_KEYS.length} 題練前問卷怎麼換算、什麼情況會被限制最高分
        </span>
      </summary>
      {open && <StandardBody />}
    </details>
  );
}
