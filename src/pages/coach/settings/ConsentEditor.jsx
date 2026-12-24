import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { buildConsentUpdate, DEFAULT_CONSENT_TEMPLATE, needsResign, resolveConsentTemplate } from '../../../constants/legalTexts';
import { useApp } from '../../../contexts/AppContext';

const box = 'w-full rounded-xs border border-line bg-paper px-3 py-2 text-base leading-relaxed text-ink';
const tool = 'flex h-11 w-11 items-center justify-center rounded-xs text-muted hover:text-ink disabled:opacity-30';
const add = 'inline-flex h-11 items-center gap-1 rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink hover:border-ink';
const FIELDS = ['title', 'nonMedicalNotice', 'items', 'sections', 'footerNote'];
const pick = (t) => Object.fromEntries(FIELDS.map((k) => [k, t[k]]));
const rowsFor = (text) => Math.min(12, Math.max(2, Math.ceil(String(text || '').length / 17)));

function move(list, i, step) {
  const next = [...list];
  [next[i], next[i + step]] = [next[i + step], next[i]];
  return next;
}

/** 一條的右上角：往上、往下、刪掉 */
function Tools({ name, i, list, onChange }) {
  return (
    <div className="flex shrink-0">
      <button type="button" aria-label={`${name}往上`} disabled={i === 0} onClick={() => onChange(move(list, i, -1))} className={tool}><ArrowUp className="h-4 w-4" /></button>
      <button type="button" aria-label={`${name}往下`} disabled={i === list.length - 1} onClick={() => onChange(move(list, i, 1))} className={tool}><ArrowDown className="h-4 w-4" /></button>
      <button type="button" aria-label={`刪掉${name}`} disabled={list.length === 1} onClick={() => onChange(list.filter((_, k) => k !== i))} className={`${tool} hover:text-track`}><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

/** 家長同意書：整份都能改。每次存檔都是新版本，舊的留著，查得到家長當時簽的是哪一份 */
export default function ConsentEditor({ canEdit }) {
  const { appConfig, updateAppConfig, cloudStatus, isSupabaseConfigured, coachProfile, activeConsentMap = {}, showToast } = useApp();
  const saved = appConfig?.consent_template || null;
  const current = useMemo(() => resolveConsentTemplate({ consent_template: saved }, { raw: true }), [saved]);
  const [draft, setDraft] = useState(null); // null = 還沒開始改
  const [minor, setMinor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const form = draft || pick(current);
  const set = (patch) => setDraft({ ...form, ...patch });
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(pick(current));
  const signed = Object.values(activeConsentMap);
  const outdated = signed.filter((c) => needsResign(c.policy_version, current.version)).length;
  const history = Array.isArray(saved?.history) ? saved.history : [];

  const save = async () => {
    setError('');
    const items = form.items.map((x) => x.trim()).filter(Boolean);
    const sections = form.sections.map((x) => ({ title: x.title.trim(), content: x.content.trim() })).filter((x) => x.title || x.content);
    if (!form.title.trim() || !items.length || !sections.length) {
      setError('標題、同意條款、告知事項都至少要有一項。');
      return;
    }
    // 沒連上雲端時只會存在這台裝置，家長看不到，不能說存好了
    if (isSupabaseConfigured && cloudStatus !== 'connected') {
      setError('現在沒連上雲端，還沒存。你改的字還在，連上網再按一次。');
      return;
    }
    setSaving(true);
    try {
      const next = buildConsentUpdate(saved, { ...form, items, sections }, { minor, by: coachProfile?.display_name || '' });
      const ok = await updateAppConfig({ consent_template: next }, { silent: true });
      if (ok === false) {
        setError('沒有存到，你改的字還在，再按一次。');
        return;
      }
      setDraft(null);
      setMinor(false);
      showToast?.(`同意書存好了，現在是 ${next.version} 版`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section data-guide="consent" className="field-sheet space-y-5 p-4 text-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-ink">家長同意書</h2>
          <p className="text-muted">{current.version} 版　{signed.length} 人有同意書{outdated > 0 && `，${outdated} 人要重簽`}</p>
        </div>
        <Link to="/legal" className={add}>打開來印<ExternalLink className="h-3.5 w-3.5 text-track" /></Link>
      </div>

      {!canEdit ? <p className="text-muted">只有總管可以改內容。</p> : (
        <>
          <label className="block space-y-1.5">
            <span className="font-bold text-ink">標題</span>
            <input value={form.title} onChange={(e) => set({ title: e.target.value })} className={box} />
          </label>
          <label className="block space-y-1.5">
            <span className="font-bold text-ink">最上面的聲明</span>
            <textarea rows={rowsFor(form.nonMedicalNotice)} value={form.nonMedicalNotice} onChange={(e) => set({ nonMedicalNotice: e.target.value })} className={box} />
          </label>

          <div className="space-y-3">
            <h3 className="font-bold text-ink">家長要同意的條款</h3>
            {form.items.map((text, i) => (
              <div key={i}>
                <div className="flex items-center justify-between"><span className="text-muted">第 {i + 1} 條</span><Tools name={`第 ${i + 1} 條`} i={i} list={form.items} onChange={(items) => set({ items })} /></div>
                <textarea aria-label={`第 ${i + 1} 條`} rows={rowsFor(text)} value={text} onChange={(e) => set({ items: form.items.map((x, k) => (k === i ? e.target.value : x)) })} className={box} />
              </div>
            ))}
            <button type="button" onClick={() => set({ items: [...form.items, ''] })} className={add}><Plus className="h-4 w-4" />加一條</button>
          </div>

          <div className="space-y-3">
            <h3 className="font-bold text-ink">個人資料告知事項</h3>
            {form.sections.map((sec, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex items-center justify-between"><span className="text-muted">第 {i + 1} 段</span><Tools name={`第 ${i + 1} 段`} i={i} list={form.sections} onChange={(sections) => set({ sections })} /></div>
                <input aria-label={`第 ${i + 1} 段標題`} value={sec.title} onChange={(e) => set({ sections: form.sections.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)) })} className={`${box} font-bold`} />
                <textarea aria-label={`第 ${i + 1} 段內容`} rows={rowsFor(sec.content)} value={sec.content} onChange={(e) => set({ sections: form.sections.map((x, k) => (k === i ? { ...x, content: e.target.value } : x)) })} className={box} />
              </div>
            ))}
            <button type="button" onClick={() => set({ sections: [...form.sections, { title: '', content: '' }] })} className={add}><Plus className="h-4 w-4" />加一段</button>
          </div>

          <label className="block space-y-1.5">
            <span className="font-bold text-ink">最下面的附註</span>
            <textarea rows={rowsFor(form.footerNote)} value={form.footerNote} onChange={(e) => set({ footerNote: e.target.value })} className={box} />
          </label>
          <p className="text-muted">寫「{'{版本}'}」的地方，家長看到的是現在的版本號。</p>

          <div className="space-y-3 border-t border-line pt-4">
            <div role="radiogroup" aria-label="這次改了什麼" className="grid gap-2 sm:grid-cols-2">
              {[[false, '內容有變', '簽過的家長要重簽'], [true, '只改錯字', '簽過的不用重簽']].map(([value, label, hint]) => (
                <button key={label} type="button" role="radio" aria-checked={minor === value} onClick={() => setMinor(value)} className={`min-h-14 rounded-xs border px-3 text-left ${minor === value ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>
                  <strong className="block">{label}</strong><span className={minor === value ? 'text-white/75' : 'text-muted'}>{hint}</span>
                </button>
              ))}
            </div>
            {error && <p role="alert" className="rounded-xs bg-track-tint p-3 font-bold text-track">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!dirty || saving} onClick={save} className="h-12 w-full whitespace-nowrap rounded-xs bg-track px-5 sm:w-auto sm:flex-1 text-base font-bold text-white hover:bg-track-dark disabled:opacity-40">{saving ? '儲存中…' : '存成新版本'}</button>
              {dirty && <button type="button" onClick={() => { setDraft(null); setError(''); }} className="h-12 rounded-xs border border-line bg-surface px-4 font-bold text-ink">放棄修改</button>}
              <button type="button" onClick={() => setDraft(pick(DEFAULT_CONSENT_TEMPLATE))} className="h-12 rounded-xs px-3 font-bold text-muted hover:text-ink">換回系統原本的字</button>
            </div>
          </div>
        </>
      )}

      {history.length > 0 && (
        <details className="border-t border-line pt-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-bold text-ink">以前的版本（{history.length}）</summary>
          <ul className="divide-y divide-line">
            {history.map((h) => (
              <li key={h.version}>
                <details>
                  <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-ink">{h.version}<span className="text-muted">{signed.filter((c) => c.policy_version === h.version).length} 人簽這版</span></summary>
                  <div className="space-y-2 pb-3 leading-relaxed text-muted">
                    <p className="font-bold text-ink">{h.title}</p>
                    <p>{h.nonMedicalNotice}</p>
                    <ol className="list-decimal space-y-1 pl-5">{(h.items || []).map((x, i) => <li key={i}>{x}</li>)}</ol>
                    {(h.sections || []).map((x, i) => <p key={i} className="whitespace-pre-line"><strong className="text-ink">{x.title}</strong><br />{x.content}</p>)}
                    <p>{h.footerNote}</p>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
