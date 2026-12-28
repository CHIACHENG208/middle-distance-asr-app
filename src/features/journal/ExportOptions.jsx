const ITEMS = [
  { id: 'words', label: '選手的話和你的回覆', sub: '他們寫的時候只有教練看得到' },
  { id: 'body', label: '身體狀況', sub: '睡眠、疲勞、痠痛、壓力、哪裡痛' },
  { id: 'code', label: '名字換成代號', sub: '選手 01、選手 02' },
];

/** 匯出要放什麼。選手的話和身體狀況預設不放 */
export default function ExportOptions({ value, onChange, inline = false }) {
  return (
    <div data-guide="journalopts" className={inline ? 'flex flex-wrap gap-x-5 gap-y-1' : 'grid gap-1'}>
      {ITEMS.map((x) => (
        <label key={x.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-ink">
          <input type="checkbox" checked={value[x.id]} onChange={(e) => onChange({ ...value, [x.id]: e.target.checked })} className="h-5 w-5 shrink-0 accent-track" />
          <span><span className="block text-base leading-snug">{x.label}</span>{!inline && <span className="block text-sm text-muted">{x.sub}</span>}</span>
        </label>
      ))}
    </div>
  );
}
