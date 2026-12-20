import React, { useMemo, useState } from 'react';
import { BookOpen, Search, Wrench } from 'lucide-react';
import {
  DISCIPLINE_THEMES,
  METRIC_CATEGORIES,
  METRICS_CATALOG,
} from '../data/metricsCatalog';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';
import SessionRulesStandard from '../features/session-plan/SessionRulesStandard';
import PeriodRulesStandard from '../features/periodization/PeriodRulesStandard';
import TrainingStandardsGuide from '../features/standards/TrainingStandardsGuide';
import { TrackMasthead } from './ui/TrackPrimitives';
import StatusScoreStandard from '../features/status-score/StatusScoreStandard';

const STATUS_BADGE = {
  green: 'bg-turf-tint text-turf border-turf/35',
  amber: 'bg-sand-tint text-sand border-sand/35',
  red: 'bg-track-tint text-track border-track/35',
  pending: 'bg-subtle text-muted border-line',
};

const DISCIPLINE_ORDER = ['distance', 'sprint', 'jumps', 'strength', 'common', 'safety'];

// showScoreStandard、showSessionRules 只給教練端；選手看不到分數，也不公開配分，避免為了分數改答案
export default function MetricsGlossary({ athlete, thresholds = {}, showScoreStandard = false, showSessionRules = false }) {
  const [selectedDiscipline, setSelectedDiscipline] = useState('all');
  const [selectedCat, setSelectedCat] = useState('all');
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
      if (selectedDiscipline !== 'all' && m.discipline !== selectedDiscipline) return false;
      if (selectedCat !== 'all' && m.category !== selectedCat) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.definition.toLowerCase().includes(q) ||
        String(m.equipment || '').toLowerCase().includes(q) ||
        m.tip.toLowerCase().includes(q)
      );
    });
  }, [selectedDiscipline, selectedCat, query]);

  const athleteGroupId = athlete?.groupId || 'distance';

  return (
    <div className="space-y-4">
      <TrackMasthead
        kicker={`運動科學指標說明（共 ${METRICS_CATALOG.length} 項）`}
        title="田徑運動科學指標手冊"
        subtitle={`目前顯示 ${athlete.name} 的數字 · 可搜尋名稱、代碼或器材`}
        mark={athleteGroupId === 'jumps' ? 'jump' : 'track'}
        rightSlot={
          <div className="flex items-center gap-2">
            {DISCIPLINE_THEMES[athleteGroupId] && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDiscipline(
                    selectedDiscipline === athleteGroupId ? 'all' : athleteGroupId
                  );
                  setSelectedCat('all');
                }}
                className="px-3 h-8 rounded-xs text-xs font-bold border border-line bg-surface hover:bg-subtle text-ink transition"
              >
                {selectedDiscipline === athleteGroupId
                  ? '顯示全項目'
                  : `只看選手組別（${DISCIPLINE_THEMES[athleteGroupId].short}）`}
              </button>
            )}
            <span className="text-xs font-mono text-muted">
              {filtered.length}/{METRICS_CATALOG.length}
            </span>
          </div>
        }
      />
      {showSessionRules && <SessionRulesStandard />}
      {showSessionRules && <PeriodRulesStandard />}
      {showSessionRules && <TrainingStandardsGuide />}

      {showScoreStandard && <StatusScoreStandard />}

      <div className="field-sheet p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋指標代碼、器材或關鍵字（如 ACWR、F-V、RSI、FAT、PVL、SEL、Wathen、PHV、紅旗）"
            className="w-full h-10 pl-9 pr-3 rounded-xs border border-line bg-paper text-sm text-ink outline-none focus:border-ink focus:bg-surface"
          />
        </div>

        {/* 依項目分色篩選膠囊 */}
        <div className="space-y-1.5">
          <div className="text-[0.6875rem] font-bold text-muted">依項目組別分色篩選</div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDiscipline('all')}
              className={`px-3 h-8 rounded-xs text-xs font-bold border transition ${
                selectedDiscipline === 'all'
                  ? 'bg-ink text-white border-ink'
                  : 'bg-paper text-ink border-line hover:bg-subtle'
              }`}
            >
              全部項目 ({METRICS_CATALOG.length})
            </button>
            {DISCIPLINE_ORDER.map((id) => {
              const theme = DISCIPLINE_THEMES[id];
              const isActive = selectedDiscipline === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSelectedDiscipline(id);
                    setSelectedCat('all');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-xs text-xs font-bold border transition ${
                    isActive
                      ? theme.pillActive
                      : 'bg-surface text-ink border-line hover:bg-subtle'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-xs ${isActive ? 'bg-white' : theme.dot}`}
                  />
                  {theme.label} ({disciplineCounts[id] || 0})
                </button>
              );
            })}
          </div>
        </div>

        {/* 次級細分主題篩選 */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-line">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-2.5 h-7 rounded-xs text-[0.6875rem] font-bold border transition ${
              selectedCat === 'all'
                ? 'bg-ink text-white border-ink'
                : 'bg-paper text-muted border-line hover:text-ink'
            }`}
          >
            全部分類
          </button>
          {METRIC_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`px-2.5 h-7 rounded-xs text-[0.6875rem] font-bold border transition ${
                selectedCat === cat.id
                  ? 'bg-track text-white border-track'
                  : 'bg-surface text-muted border-line hover:text-ink'
              }`}
            >
              {cat.short} ({cat.count})
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((metric) => {
          const catMeta = METRIC_CATEGORIES.find((c) => c.id === metric.category);
          const theme = DISCIPLINE_THEMES[metric.discipline] || DISCIPLINE_THEMES.common;
          const live = metric.getLive(analytics);

          return (
            <article
              key={metric.id}
              className={`field-sheet p-4 space-y-3 flex flex-col justify-between ${theme.border}`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-base font-extrabold text-ink">{metric.code}</span>
                      <span
                        className={`text-[0.625rem] font-extrabold px-2 py-0.5 rounded-xs border ${theme.badge}`}
                      >
                        {theme.short}
                      </span>
                      <span className="font-mono text-[0.6875rem] font-semibold px-2 py-0.5 rounded-xs bg-subtle text-muted">
                        {metric.unit}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-ink mt-1">{metric.name}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-[0.6875rem] text-muted mt-0.5">
                      <span>{catMeta?.label}</span>
                      {metric.equipment && (
                        <span className="inline-flex items-center gap-1 text-muted font-semibold">
                          <Wrench className="w-3 h-3" />
                          {metric.equipment}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={`shrink-0 text-right px-2.5 py-1.5 rounded-xs border font-mono tabular-nums ${
                      STATUS_BADGE[live.status] || STATUS_BADGE.green
                    }`}
                  >
                    <div className="text-xs font-extrabold leading-tight">{live.value}</div>
                    {live.sub && (
                      <div className="text-[0.625rem] font-medium opacity-85 mt-0.5 max-w-[140px] truncate">
                        {live.sub}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-xs leading-relaxed">
                  <div>
                    <div className="font-bold text-ink">指標定義</div>
                    <p className="text-muted mt-0.5">{metric.definition}</p>
                  </div>
                  <div className="p-2.5 rounded-xs bg-paper border border-line">
                    <div className="font-bold text-ink">計算公式</div>
                    <p className="text-ink font-mono text-[0.6875rem] mt-0.5 break-words">
                      {metric.formula}
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-turf">參考值</div>
                    <p className="text-muted mt-0.5">{metric.benchmark}</p>
                  </div>
                  <div className="p-2.5 rounded-xs bg-paper border border-line">
                    <div className="font-bold text-ink">怎麼用</div>
                    <p className="text-muted mt-0.5">{metric.tip}</p>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
