import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, RefreshCw } from 'lucide-react';
import { runSchemaHealthCheck } from '../../services/schemaHealthService';

/**
 * Supabase 資料庫 Schema 一鍵健檢燈號面板 (P1-6)
 */
export default function SchemaHealthPanel() {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);

  const handleCheck = async () => {
    setLoading(true);
    try {
      const res = await runSchemaHealthCheck();
      setReport(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleCheck();
  }, []);

  const allReady = report && report.readyCount === report.totalCount;

  return (
    <section className="field-sheet p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-track" />
          <div>
            <h2 className="font-editorial-title text-sm font-bold text-ink">
              雲端資料庫 Schema 健檢燈號
            </h2>
            <p className="text-xs text-muted">
              即時檢測 Supabase 資料表、軟刪除與安全欄位是否完成遷移（未執行前系統皆會自動安全降級）
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {report && (
            <span
              className={`px-2.5 py-1 rounded-xs font-mono text-xs font-bold border ${
                allReady
                  ? 'bg-turf-tint text-turf border-turf/35'
                  : 'bg-sand-tint text-sand border-sand/40'
              }`}
            >
              {report.readyCount} / {report.totalCount} 項已就緒
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={handleCheck}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xs bg-ink hover:bg-ink/90 text-white text-xs font-bold disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            重新健檢
          </button>
        </div>
      </div>

      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {report.items.map((item) => (
            <div
              key={item.id}
              className={`p-2.5 rounded-xs border text-xs flex items-start justify-between gap-2 ${
                item.ready
                  ? 'bg-turf-tint/60 border-turf/35 text-ink'
                  : 'bg-sand-tint/70 border-sand/40 text-ink'
              }`}
            >
              <div className="min-w-0">
                <div className="font-bold truncate">{item.label}</div>
                <div className="font-mono text-[0.625rem] text-muted mt-0.5">
                  {item.ready ? '雲端原生表運行中' : `請於 SQL Editor 執行 ${item.sqlHint}`}
                </div>
              </div>
              {item.ready ? (
                <CheckCircle2 className="w-4 h-4 text-turf shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-sand shrink-0 mt-0.5" />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
