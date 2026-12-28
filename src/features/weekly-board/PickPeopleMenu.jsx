import { useEffect, useState } from 'react';
import { CheckSquare, ChevronDown, Square } from 'lucide-react';
import useMenuFit from '../../components/common/useMenuFit';

/** 整組一起改時，挑幾個人出來另外改。people 是這份課表的人，preset 是從誰那裡點進來的 */
export default function PickPeopleMenu({ people, preset = '', onPick }) {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState([]);
  const fit = useMenuFit(open);
  const toggle = () => {
    if (!open) setIds(people.some((a) => a.id === preset) ? [preset] : []);
    setOpen(!open);
  };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const all = ids.length === people.length;

  return (
    <div className="relative">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={toggle} className="inline-flex min-h-11 items-center gap-1 px-1 font-bold text-ink underline decoration-line underline-offset-4">
        選擇特定人選<ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <button type="button" aria-label="關閉選單" onClick={() => setOpen(false)} className="fixed inset-0 z-30 cursor-default" />
          <div ref={fit.ref} style={fit.style} role="dialog" aria-label="選擇特定人選" className="absolute right-0 top-full z-40 glass-menu flex w-60 max-w-[calc(100vw-1.5rem)] flex-col">
            <ul className="max-h-72 min-h-0 flex-1 overflow-y-auto">
              {people.map((a) => {
                const on = ids.includes(a.id);
                const Icon = on ? CheckSquare : Square;
                return (
                  <li key={a.id}>
                    <button type="button" role="checkbox" aria-checked={on} onClick={() => setIds(on ? ids.filter((id) => id !== a.id) : [...ids, a.id])} className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-bold text-ink hover:bg-paper">
                      <Icon className={`h-4 w-4 shrink-0 ${on ? 'text-track' : 'text-muted'}`} /><span className="min-w-0 flex-1 truncate">{a.name}</span><span className="shrink-0 text-xs font-normal text-muted">{a.mainEvent}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="shrink-0 border-t border-line p-2">
              <button type="button" disabled={!ids.length || all} onClick={() => { setOpen(false); onPick(ids); }} className="min-h-11 w-full rounded-xs bg-track px-3 text-sm font-bold text-white disabled:opacity-40">{all ? '全選就是整組一起改' : ids.length ? `只改這 ${ids.length} 人` : '先勾要改的人'}</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
