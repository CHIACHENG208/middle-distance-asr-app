import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import ModalPortal from '../../components/common/ModalPortal';
import { HOME_BLOCKS, groupIdOf, hiddenGroupIds, normalizeHomeSettings, toggleBlock, toggleGroup } from './homeSettings';

/** 首頁要顯示哪些組別和區塊。開關馬上生效，不用按儲存 */
export default function HomeDisplay({ settings, groups, athletes, isPhysio = false, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    ref.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const hidden = hiddenGroupIds(settings, groups);
  const { hiddenBlocks } = normalizeHomeSettings(settings);
  const lastGroup = groups.length - hidden.size === 1;

  return (
    <>
      <button type="button" data-guide="homedisplay" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className="inline-flex h-11 items-center whitespace-nowrap rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink hover:border-ink xl:h-10">首頁顯示</button>
      {open && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-end bg-ink/40 sm:items-start sm:justify-end sm:bg-ink/10 sm:p-4 sm:pt-16" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="首頁顯示" className="home-display sheet-rise max-h-[88dvh] w-full overflow-y-auto p-5 outline-none sm:w-[36rem] sm:max-w-full">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-ink">首頁顯示</h2>
                <button type="button" aria-label="關閉" onClick={() => setOpen(false)} className="-mr-2 flex h-11 w-11 items-center justify-center text-muted hover:text-ink"><X className="h-5 w-5" /></button>
              </div>
              <div className="mt-1 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-sm font-bold text-muted">組別</h3>
                  {groups.map((g) => <Switch key={g.id} label={g.short_name || g.name} hint={`${athletes.filter((a) => groupIdOf(a) === g.id).length} 人`} on={!hidden.has(g.id)} disabled={lastGroup && !hidden.has(g.id)} onToggle={() => onChange(toggleGroup(settings, groups, g.id))} />)}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-muted">區塊</h3>
                  {HOME_BLOCKS.filter((b) => !(b.coachOnly && isPhysio)).map((b) => <Switch key={b.id} label={b.label} hint={b.wide ? '電腦版' : ''} on={!hiddenBlocks.includes(b.id)} onToggle={() => onChange(toggleBlock(settings, b.id))} />)}
                </div>
              </div>
              <p className="mt-4 border-t border-line pt-3 text-sm leading-relaxed text-muted">只影響首頁，每位教練看到的一樣。關掉的組別，課表和回報都還在，有人要留意時還是會提醒你。</p>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}

function Switch({ label, hint, on, disabled = false, onToggle }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={onToggle} title={disabled ? '至少留一組' : undefined} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-base text-ink disabled:opacity-50">
      <span>{label}{hint && <span className="ml-1.5 text-sm text-muted">{hint}</span>}</span>
      <span aria-hidden="true" className={`relative h-7 w-[2.875rem] shrink-0 rounded-full transition-colors ${on ? 'now-fill' : 'bg-[rgb(var(--fg-muted)/0.45)]'}`}>
        <span className={`absolute top-[0.1875rem] h-[1.375rem] w-[1.375rem] rounded-full bg-[rgb(var(--bg-surface))] shadow transition-[left] ${on ? 'left-[1.3125rem]' : 'left-[0.1875rem]'}`} />
      </span>
    </button>
  );
}
