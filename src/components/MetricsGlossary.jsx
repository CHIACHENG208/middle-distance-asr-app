import React, { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { METRIC_CATEGORIES, METRICS_CATALOG } from '../data/metricsCatalog';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';

const STATUS_BADGE = {
  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-100 text-amber-900 border-amber-200',
  red: 'bg-rose-100 text-rose-800 border-rose-200',
};

export default function MetricsGlossary({ athlete }) {
  const [selectedCat, setSelectedCat] = useState('all');
  const [query, setQuery] = useState('');

  const analytics = useMemo(() => computeFullAthleteAnalytics(athlete), [athlete]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return METRICS_CATALOG.filter((m) => {
      if (selectedCat !== 'all' && m.category !== selectedCat) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.definition.toLowerCase().includes(q) ||
        m.tip.toLowerCase().includes(q)
      );
    });
  }, [selectedCat, query]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              運動科學 28 項指標說明手冊（對應選手：{athlete.name}）
            </h2>
          </div>
          <span className="text-xs font-bold text-slate-500">
            顯示 {filtered.length} / {METRICS_CATALOG.length} 項
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋指標代碼或關鍵字（如 ACWR、GAP、LSS、DOMS、Minetti、閾值）"
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3 h-9 rounded-xl text-xs font-bold border transition ${
              selectedCat === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            全部 ({METRICS_CATALOG.length})
          </button>
          {METRIC_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`px-3 h-9 rounded-xl text-xs font-bold border transition ${
                selectedCat === cat.id
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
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
          const live = metric.getLive(analytics);

          return (
            <article
              key={metric.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-base font-extrabold text-slate-900">{metric.code}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {metric.unit}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-600 mt-0.5">{metric.name}</h3>
                    <div className="text-[11px] text-slate-400 mt-0.5">{catMeta?.label}</div>
                  </div>

                  <div
                    className={`shrink-0 text-right px-2.5 py-1.5 rounded-xl border tabular-nums ${
                      STATUS_BADGE[live.status] || STATUS_BADGE.green
                    }`}
                  >
                    <div className="text-xs font-extrabold leading-tight">{live.value}</div>
                    {live.sub && (
                      <div className="text-[10px] font-medium opacity-85 mt-0.5 max-w-[140px] truncate">
                        {live.sub}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-xs leading-relaxed">
                  <div>
                    <div className="font-bold text-slate-800">指標定義</div>
                    <p className="text-slate-600 mt-0.5">{metric.definition}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="font-bold text-slate-800">計算公式</div>
                    <p className="text-slate-700 font-mono text-[11px] mt-0.5 break-words">
                      {metric.formula}
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-emerald-800">參考基準</div>
                    <p className="text-slate-600 mt-0.5">{metric.benchmark}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="font-bold text-slate-800">訓練應用與注意事項</div>
                    <p className="text-slate-600 mt-0.5">{metric.tip}</p>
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
