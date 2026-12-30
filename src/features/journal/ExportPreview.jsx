import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import ModalPortal from '../../components/common/ModalPortal';
import ExportOptions from './ExportOptions';
import { downloadExcel, journalTables } from './journalExcel';
import { KINDS, PersonReport, TeamReport, exportDates, rangeOf, spanLabel } from './reportKinds';
import { useJournalData } from './useJournalData';

const PAPER = 794;

/**
 * 匯出前先看長什麼樣子。PDF 用瀏覽器的列印存檔，字是字，不是圖片。
 * job：{ kind, file, at, athletes, title }。own＝選手匯出自己的，內容全部放、不用選。
 */
export default function ExportPreview({ job, options, onOptions, onClose, own = false }) {
  const { athletes: everyone, trainingGroups, competitionResults, showToast } = useApp();
  const { kind, file, at, athletes, title } = job;
  const meta = KINDS.find((k) => k.id === kind);
  const { ctx, ready, failed, reload } = useJournalData({ ...rangeOf(kind, at), athlete: athletes.length === 1 && meta.person ? athletes[0] : null });
  const use = own ? { words: true, body: true, code: false } : options;
  const box = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const codes = useMemo(() => new Map(everyone.map((a, i) => [a.id, `選手 ${String(i + 1).padStart(2, '0')}`])), [everyone]);
  const nameOf = (a) => (use.code ? codes.get(a.id) || '選手' : a.name);
  const who = meta.person ? (athletes.length === 1 ? nameOf(athletes[0]) : `${athletes.length}人`) : title;
  const fileName = `訓練日誌_${meta.label}_${who}_${spanLabel(kind === 'month' || kind === 'season' ? kind : 'week', at)}`.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '');

  useEffect(() => {
    const fit = () => setZoom(Math.min(1, ((box.current?.clientWidth || PAPER) - 24) / PAPER));
    fit();
    window.addEventListener('resize', fit);
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('journal-printing');
    return () => {
      window.removeEventListener('resize', fit);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = before;
      document.body.classList.remove('journal-printing');
    };
  }, [onClose]);

  const print = () => {
    // 瀏覽器拿網頁標題當檔名
    const before = document.title;
    document.title = fileName;
    const back = () => { document.title = before; window.removeEventListener('afterprint', back); };
    window.addEventListener('afterprint', back);
    window.print();
  };
  const excel = async () => {
    setBusy(true);
    try {
      await downloadExcel(journalTables({ ctx, athletes, dates: exportDates(kind, at, ctx.today), kind, at, groups: trainingGroups, options: use, name: nameOf }), fileName);
    } catch {
      showToast('Excel 沒有存成功，再按一次', 'error');
    } finally {
      setBusy(false);
    }
  };
  const isExcel = file === 'xlsx';
  const tables = isExcel && ready ? journalTables({ ctx, athletes, dates: exportDates(kind, at, ctx.today), kind, at, groups: trainingGroups, options: use, name: nameOf }) : [];

  return (
    <ModalPortal>
      <div ref={box} role="dialog" aria-modal="true" aria-label="匯出預覽" className="journal-preview">
        <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
        <div className="no-print sticky top-0 z-10 space-y-1 border-b border-line bg-surface px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))]">
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-base font-black text-ink">{meta.label}　{who}</p>
            <button type="button" disabled={!ready || busy} onClick={isExcel ? excel : print} className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xs bg-track px-4 text-base font-bold text-white disabled:opacity-40">{isExcel ? <Download className="h-4 w-4" /> : <Printer className="h-4 w-4" />}{busy ? '整理中' : isExcel ? '下載 Excel' : '存成 PDF'}</button>
            <button type="button" aria-label="關掉預覽" onClick={onClose} className="tint-btn flex h-11 w-11 items-center justify-center rounded-xs text-ink"><X className="h-5 w-5" /></button>
          </div>
          {!own && <ExportOptions inline value={options} onChange={onOptions} />}
          <p className="text-sm text-muted">{isExcel ? '' : '按下去會打開列印，選「儲存為 PDF」。'}存下來的檔案離開系統，誰拿到都看得到內容。</p>
        </div>
        {failed ? <p role="alert" className="p-6 text-center text-base text-ink">讀不到資料。<button type="button" onClick={reload} className="link-text min-h-11 px-2 font-bold text-track">再讀一次</button></p>
          : !ready ? <p className="p-10 text-center text-base text-muted">整理中</p>
            : isExcel ? <ExcelPeek tables={tables} />
              : (
                <div className="journal-pages" style={{ zoom }}>
                  {meta.person ? athletes.map((a) => <PersonReport key={a.id} kind={kind} ctx={ctx} athlete={a} at={at} groups={trainingGroups} results={competitionResults} name={nameOf(a)} words={use.words} body={use.body} paper />)
                    : <TeamReport kind={kind} ctx={ctx} athletes={athletes} at={at} groups={trainingGroups} title={title} name={nameOf} body={use.body} paper />}
                </div>
              )}
      </div>
    </ModalPortal>
  );
}

function ExcelPeek({ tables }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-5 p-4">
      {tables.map((t) => (
        <section key={t.name} className="field-sheet overflow-hidden">
          <h2 className="card-band px-4 py-2 text-base font-black text-ink">{t.name}<span className="ml-2 text-sm font-normal text-muted">{t.rows.length - 1} 列{t.rows.length > 9 ? '，先看前 8 列' : ''}</span></h2>
          <div className="overflow-x-auto"><table className="text-sm text-ink"><tbody>{t.rows.slice(0, 9).map((r, i) => <tr key={i} className={i ? 'border-t border-line' : 'font-bold'}>{r.map((c, j) => <td key={j} className="max-w-[16rem] truncate whitespace-nowrap px-3 py-2">{c}</td>)}</tr>)}</tbody></table></div>
        </section>
      ))}
    </div>
  );
}
