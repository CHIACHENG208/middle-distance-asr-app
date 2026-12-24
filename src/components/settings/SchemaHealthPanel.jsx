import React, { useEffect, useState } from 'react';
import { runSchemaHealthCheck } from '../../services/schemaHealthService';

/**
 * 檢查資料庫更新到哪一版；都正常時只有一行字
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

  const missing = (report?.items || []).filter((item) => !item.ready);

  return (
    <section data-guide="health" className="field-sheet space-y-3 p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-ink">資料庫版本</h2>
          <p className="mt-0.5 text-muted">
            {!report ? '檢查中…' : allReady ? '都更新到最新了。' : `有 ${missing.length} 項還沒更新，其他功能照常可以用。`}
          </p>
        </div>
        <button type="button" disabled={loading} onClick={handleCheck} className="h-11 rounded-xs border border-line bg-surface px-4 font-bold text-ink hover:border-ink disabled:opacity-50">
          {loading ? '檢查中…' : '再檢查一次'}
        </button>
      </div>
      {missing.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {missing.map((item) => (
            <li key={item.id} className="py-2">
              <strong className="text-ink">{item.label}</strong>
              <span className="block break-all text-xs text-muted">到 Supabase 的 SQL Editor 執行 {item.sqlHint}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
