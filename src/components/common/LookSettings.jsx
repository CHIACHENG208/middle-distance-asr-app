import { LOOKS, UNDER_GLASS, setAllLooks, toggleLook, useLookOff } from '../../theme/look';

const CHOICES = [
  { on: true, label: '新的' },
  { on: false, label: '原本的' },
];

/** 外觀：一次換成新的或原本的，也可以一項一項選。只改這台裝置 */
export default function LookSettings({ folded = false }) {
  const off = useLookOff();
  const now = off.length === 0 ? true : off.length === LOOKS.length ? false : null;
  const glass = !off.includes('glass');
  const rows = (
    <ul className="divide-y divide-line">
      {LOOKS.map((x) => (
        <li key={x.id}>
          <label className="flex min-h-[3.25rem] cursor-pointer items-center justify-between gap-3 py-1.5">
            <span className="min-w-0">
              <span className="block text-sm font-bold text-ink">{x.label}</span>
              <span className="block text-xs text-muted">{glass && UNDER_GLASS.includes(x.id) ? '「按鈕用液態玻璃」關掉後才會用到' : x.desc}</span>
            </span>
            <input type="checkbox" checked={!off.includes(x.id)} disabled={glass && UNDER_GLASS.includes(x.id)} onChange={() => toggleLook(x.id)} className="h-6 w-6 shrink-0 accent-track disabled:opacity-40" />
          </label>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label="外觀" className="grid grid-cols-2 gap-2">
        {CHOICES.map((c) => (
          <button key={c.label} type="button" role="radio" aria-checked={now === c.on} onClick={() => setAllLooks(c.on)}
            className={`min-h-11 rounded-xs border px-3 text-sm font-bold ${now === c.on ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink'}`}>
            {c.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">{now === null ? `有 ${off.length} 項用原本的。` : ''}只改這台裝置，別人的畫面不會變。</p>
      {folded ? (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-ink underline underline-offset-4">一項一項選</summary>
          {rows}
        </details>
      ) : rows}
    </div>
  );
}
