import { useState } from 'react';
import { AlertTriangle, Check, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { downloadRaceTemplateXlsx, parseRaceExcelBuffers } from '../excelNoticeParser';
import { todayTaipei } from '../../../utils/taipeiDate';

export default function ExcelImportModal({ athletes = [], onImport, onClose }) {
  const [mode, setMode] = useState('single'); // 'single' | 'dual'
  const [singleFile, setSingleFile] = useState(null);
  const [scheduleFile, setScheduleFile] = useState(null);
  const [assemblyFile, setAssemblyFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [meetName, setMeetName] = useState('');
  const [error, setError] = useState('');
  const [parsing, setParsing] = useState(false);

  const handleParse = async () => {
    setError('');
    const files = mode === 'single' ? [singleFile].filter(Boolean) : [scheduleFile, assemblyFile].filter(Boolean);
    if (files.length === 0) {
      setError('先選一個 Excel 檔（.xlsx 或 .xls）');
      return;
    }
    setParsing(true);
    try {
      const inputs = await Promise.all(
        files.map(async (f) => ({ name: f.name, buffer: await f.arrayBuffer() }))
      );
      const year = todayTaipei().slice(0, 4);
      const parsed = parseRaceExcelBuffers(inputs, athletes, { defaultYear: year });
      setPreview(parsed);
      setMeetName(parsed.meetName || '未命名賽會');
    } catch (e) {
      setError(`解析失敗：${e?.message || '請確認檔案格式為標準 Excel'}`);
    } finally {
      setParsing(false);
    }
  };

  const handleConfirm = () => {
    if (!preview) return;
    onImport({
      ...preview,
      meetName: meetName.trim() || preview.meetName || '未命名賽會',
    });
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
      <div className="field-sheet w-full max-w-xl max-h-[90vh] overflow-y-auto bg-surface p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2 font-bold text-ink">
            <FileSpreadsheet className="h-4 w-4 text-track" />
            匯入比賽賽程與集合通知（Excel）
          </div>
          <button type="button" onClick={onClose} className="p-1 text-muted hover:text-ink" aria-label="關閉">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded border border-line bg-paper p-3 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-ink">格式說明與範本</span>
            <button
              type="button"
              onClick={() => downloadRaceTemplateXlsx()}
              className="inline-flex h-7 items-center gap-1 rounded border border-track bg-surface px-2.5 font-bold text-track hover:bg-track-tint"
            >
              <Download className="h-3.5 w-3.5" />
              下載標準範本 (.xlsx)
            </button>
          </div>
          <p className="text-muted leading-relaxed">
            支援合併儲存格自動展開、兩字簡稱（如「品諺」）與組別反查（全體／中長跑組／短跑組／跳部）。多波次時間可用 <code className="font-mono">/</code> 分隔（如 <code className="font-mono">10:30 / 10:48</code>）。
          </p>
        </div>

        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => { setMode('single'); setPreview(null); }}
            className={`flex-1 h-9 rounded border font-bold ${mode === 'single' ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink'}`}
          >
            單檔雙分頁（賽程＋集合）
          </button>
          <button
            type="button"
            onClick={() => { setMode('dual'); setPreview(null); }}
            className={`flex-1 h-9 rounded border font-bold ${mode === 'dual' ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink'}`}
          >
            兩檔分開上傳
          </button>
        </div>

        {mode === 'single' ? (
          <label className="block rounded border border-dashed border-line bg-paper p-4 text-center text-xs cursor-pointer hover:border-track">
            <Upload className="mx-auto mb-1.5 h-5 w-5 text-track" />
            <div className="font-bold text-ink">{singleFile ? singleFile.name : '選有賽程表和集合通知單的 Excel 檔'}</div>
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => setSingleFile(e.target.files?.[0] || null)} />
          </label>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="block rounded border border-dashed border-line bg-paper p-3 text-center cursor-pointer hover:border-track">
              <div className="font-bold text-ink">1. 賽程表檔案</div>
              <div className="mt-1 truncate text-muted">{scheduleFile ? scheduleFile.name : '選擇 .xlsx'}</div>
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => setScheduleFile(e.target.files?.[0] || null)} />
            </label>
            <label className="block rounded border border-dashed border-line bg-paper p-3 text-center cursor-pointer hover:border-track">
              <div className="font-bold text-ink">2. 集合通知單檔案</div>
              <div className="mt-1 truncate text-muted">{assemblyFile ? assemblyFile.name : '選擇 .xlsx'}</div>
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => setAssemblyFile(e.target.files?.[0] || null)} />
            </label>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={parsing}
            onClick={handleParse}
            className="h-9 rounded bg-ink px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {parsing ? '解析中…' : '解析並預覽'}
          </button>
        </div>

        {error && (
          <div className="rounded border border-track bg-track-tint px-3 py-2 text-xs font-bold text-track">
            {error}
          </div>
        )}

        {preview && (
          <div className="space-y-3 rounded border border-line bg-paper p-3.5 text-xs">
            <div>
              <label className="block font-bold text-ink mb-1">賽會名稱</label>
              <input
                type="text"
                value={meetName}
                onChange={(e) => setMeetName(e.target.value)}
                className="w-full h-9 rounded border border-line bg-surface px-3 text-ink"
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded bg-surface p-2 border border-line">
                <div className="text-muted">賽程場次</div>
                <div className="text-base font-bold text-ink">{preview.entries.length}</div>
              </div>
              <div className="rounded bg-surface p-2 border border-line">
                <div className="text-muted">集合梯次</div>
                <div className="text-base font-bold text-ink">{preview.assemblies.length}</div>
              </div>
              <div className="rounded bg-surface p-2 border border-line">
                <div className="text-muted">注意事項</div>
                <div className="text-base font-bold text-ink">{preview.notices.length}</div>
              </div>
            </div>
            {preview.unmatchedTokens.length > 0 && (
              <div className="flex items-start gap-2 rounded border border-sand bg-sand-tint p-2.5 text-sand">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">以下文字未自動配對到隊員（匯入後可手動勾選）：</div>
                  <div className="mt-0.5 text-ink">{preview.unmatchedTokens.join('、')}</div>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="h-9 rounded border border-line bg-surface px-3 font-bold text-ink">
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex h-9 items-center gap-1 rounded bg-track px-4 font-bold text-white hover:bg-track-dark"
              >
                <Check className="h-4 w-4" />
                確認匯入建立賽會
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
