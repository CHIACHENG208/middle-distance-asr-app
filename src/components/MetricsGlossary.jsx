import React, { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import {
  DISCIPLINE_THEMES,
  METRICS_CATALOG,
} from '../data/metricsCatalog';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';
import SessionRulesStandard from '../features/session-plan/SessionRulesStandard';
import PeriodRulesStandard from '../features/periodization/PeriodRulesStandard';
import TrainingStandardsGuide from '../features/standards/TrainingStandardsGuide';
import TextTabs from './common/TextTabs';
import StatusScoreStandard from '../features/status-score/StatusScoreStandard';

const TONE = { green: 'text-turf', amber: 'text-sand', red: 'text-track', pending: 'text-muted' };

/** 沒有資料就寫「還沒有」，不要用 0 或 -- 讓人以為真的是 0 */
const tidy = (live) =>
  live.status === 'pending' || /^(0(\.0+)?(\s*(%|\/\s*10|[a-zA-Z/]+))?|[-–—]+|待.*)$/.test(String(live.value ?? '').trim())
    ? { value: '還沒有', sub: '', status: 'pending' }
    : live;

const DISCIPLINE_ORDER = ['distance', 'sprint', 'jumps', 'strength', 'common', 'safety'];

// showScoreStandard、showSessionRules 只給教練端；選手看不到分數，也不公開配分，避免為了分數改答案
export default function MetricsGlossary({ athlete, thresholds = {}, showScoreStandard = false, showSessionRules = false }) {
  const [discipline, setDiscipline] = useState('all');
  const [query, setQuery] = useState('');

  const analytics = useMemo(
    () => computeFullAthleteAnalytics(athlete, { thresholds }),
    [athlete, thresholds]
  );

  const disciplineCounts = useMemo(() => {
    const map = {};
    for (const m of METRICS_CATALOG) {
      map[m.discipline] = (map[m.discipline] || 0) + 1;
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return METRICS_CATALOG.filter((m) => {
      // 有打字就找全部，不會因為停在某個分頁而找不到
      if (!q) return discipline === 'all' || m.discipline === discipline;
      return (
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.definition.toLowerCase().includes(q) ||
        String(m.equipment || '').toLowerCase().includes(q) ||
        m.tip.toLowerCase().includes(q)
      );
    });
  }, [discipline, query]);

  const ownGroup = DISCIPLINE_THEMES[athlete?.groupId] ? athlete.groupId : null;
  const tabs = [
    { id: 'all', label: '全部' },
    ...[ownGroup, ...DISCIPLINE_ORDER.filter((id) => id !== ownGroup)]
      .filter((id) => id && disciplineCounts[id])
      .map((id) => ({ id, label: DISCIPLINE_THEMES[id].label })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-ink">名詞說明</h1>
          <p className="mt-0.5 text-sm text-muted">右邊是{athlete.name}現在的數字，點開看意思和用法。</p>
        </div>
        <label data-guide="find" className="relative block w-full sm:w-80">
          <span className="sr-only">找名詞</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="例：HRV、步頻、痠痛"
            className="h-11 w-full rounded-xs border border-line bg-surface pl-9 pr-3 text-sm text-ink"
          />
        </label>
      </div>

      <TextTabs label="項目" items={tabs} value={discipline} onChange={setDiscipline} />

      <div className="field-sheet divide-y divide-line">
        {filtered.map((metric) => {
          const live = tidy(metric.getLive(analytics));
          const zh = metric.name.replace(/\s*\([^)]*[A-Za-z][^)]*\)\s*$/, '');
          return (
            <details data-guide="item" key={metric.id} className="group">
              <summary className="flex min-h-[3.25rem] cursor-pointer list-none items-center gap-3 px-4 py-2 hover:bg-paper [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink">{zh}</span>
                  <span className="block truncate text-xs text-muted">{metric.code}</span>
                </span>
                <span className="max-w-[45%] text-right sm:max-w-none sm:shrink-0">
                  <span className={`block text-sm font-bold tabular-nums ${TONE[live.status] || 'text-ink'}`}>{live.value}</span>
                  {live.sub && <span className="block truncate text-xs sm:max-w-[11rem] text-muted">{live.sub}</span>}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180" />
              </summary>
              <div className="space-y-2 px-4 pb-4 text-sm leading-relaxed text-ink">
                <p>{metric.definition}</p>
                <p><strong>一般範圍：</strong>{metric.benchmark}</p>
                <p><strong>怎麼用：</strong>{metric.tip}</p>
                <p className="break-words text-xs text-muted">
                  單位 {metric.unit}{metric.equipment ? `；需要 ${metric.equipment}` : ''}；算法 {metric.formula}
                </p>
              </div>
            </details>
          );
        })}
        {!filtered.length && <p className="p-4 text-sm text-muted">找不到「{query}」，換個字試試。</p>}
      </div>

      {(showSessionRules || showScoreStandard) && (
        <section data-guide="rules" className="space-y-3 pt-2">
          <h2 className="text-base font-black text-ink">系統怎麼判斷</h2>
          {showScoreStandard && <StatusScoreStandard />}
          {showSessionRules && <SessionRulesStandard />}
          {showSessionRules && <PeriodRulesStandard />}
          {showSessionRules && <TrainingStandardsGuide />}
        </section>
      )}
    </div>
  );
}
