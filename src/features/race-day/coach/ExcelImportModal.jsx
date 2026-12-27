import { useState } from 'react';
import { todayTaipei } from '../../../utils/taipeiDate';
import { downloadRaceTemplateXlsx, parseRaceExcelBuffers } from '../excelNoticeParser';
import BoardDialog from '../meet-board/BoardDialog';

const FileBox = ({ title, hint, file, onPick }) => (
  <label className="block cursor-pointer rounded-xs border border-dashed border-line bg-paper p-4 text-center hover:border-track">
    <span className="block text-base font-bold text-ink">{title}</span>
    <span className="mt-0.5 block break-all text-sm text-muted">{file ? file.name : hint}</span>
    <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => onPick(e.target.files?.[0] || null)} />
  </label>
);

/** 大會賽程和集合通知單的 Excel，先看讀到什麼再匯入 */
export default function ExcelImportModal({ athletes = [], onImport, onClose }) {
  const [mode, setMode] = useState('single'); // 'single' | 'dual'
  const [files, setFiles] = useState({ single: null, schedule: null, assembly: null });
  const [preview, setPreview] = useState(null);
  const [meetName, setMeetName] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const pick = (key) => (file) => { setFiles((f) => ({ ...f, [key]: file })); setPreview(null); };
  const chosen = (mode === 'single' ? [files.single] : [files.schedule, files.assembly]).filter(Boolean);

  const read = async () => {
    setError('');
    setReading(true);
    try {
      const inputs = await Promise.all(chosen.map(async (f) => ({ name: f.name, buffer: await f.arrayBuffer() })));
      const parsed = parseRaceExcelBuffers(inputs, athletes, { defaultYear: todayTaipei().slice(0, 4) });
      setPreview(parsed);
      setMeetName(parsed.meetName || '');
    } catch (e) {
      setError(`讀不到這個檔案：${e?.message || '確認是 Excel 檔（.xlsx 或 .xls）'}`);
    } finally {
      setReading(false);
    }
  };

  return (
    <BoardDialog wide title="Excel 匯入" sub="賽程和集合通知單" onClose={onClose}>
      <div className="wk-seg flex rounded-full p-1">
        {[['single', '一個檔案，兩個分頁'], ['dual', '分成兩個檔案']].map(([id, text]) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); setPreview(null); }} className={`min-h-11 flex-1 rounded-full px-2 text-sm font-bold ${mode === id ? 'wk-seg-on text-ink' : 'text-muted'}`}>{text}</button>)}
      </div>
      {mode === 'single' ? <FileBox title="選檔案" hint="裡面有賽程表和集合通知單" file={files.single} onPick={pick('single')} /> : (
        <div className="grid gap-3 sm:grid-cols-2"><FileBox title="賽程表" hint="選檔案" file={files.schedule} onPick={pick('schedule')} /><FileBox title="集合通知單" hint="選檔案" file={files.assembly} onPick={pick('assembly')} /></div>
      )}
      <p className="text-sm leading-relaxed text-muted">名字可以只寫兩個字，也可以寫「全體」「短跑組」這種組別。同一項分好幾組，時間用 / 隔開，例如 10:30 / 10:48。<button type="button" onClick={() => downloadRaceTemplateXlsx()} className="ml-1 min-h-11 font-bold text-ink underline underline-offset-4">下載範本</button></p>
      {error && <p role="alert" className="rounded-xs bg-[rgb(var(--bg-alert-tint))] px-3 py-2.5 text-base font-bold text-alert">{error}</p>}
      {!preview ? <button type="button" disabled={reading || !chosen.length} onClick={read} className="h-12 w-full rounded-xs bg-track text-base font-bold text-white disabled:opacity-40">{reading ? '讀取中…' : chosen.length ? '看讀到什麼' : '先選檔案'}</button> : (
        <div className="space-y-3 border-t border-line pt-4">
          <label className="block space-y-1"><span className="block text-sm font-bold text-muted">比賽名稱</span><input value={meetName} onChange={(e) => setMeetName(e.target.value)} placeholder="例：市中運" className="h-11 w-full rounded-xs border border-line bg-surface px-3 text-base font-bold text-ink outline-none focus:border-track" /></label>
          <p className="text-base text-ink">讀到 {preview.entries.length} 場比賽、{preview.assemblies.length} 個集合時間、{preview.notices.length} 則提醒。</p>
          {preview.unmatchedTokens.length > 0 && <p className="rounded-xs bg-sand-tint px-3 py-2.5 text-base text-ink">找不到這些人，匯入後要自己選：{preview.unmatchedTokens.join('、')}</p>}
          <button type="button" onClick={() => onImport({ ...preview, meetName: meetName.trim() || preview.meetName || '未命名賽會' })} className="h-12 w-full rounded-xs bg-track text-base font-bold text-white">匯入</button>
        </div>
      )}
    </BoardDialog>
  );
}
