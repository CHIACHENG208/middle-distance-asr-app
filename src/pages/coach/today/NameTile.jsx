/** 名單最左邊的方塊：填滿＝今天回報了，空心＝還沒。旁邊另外有文字寫明，不只靠這個看 */
export default function NameTile({ name = '', status }) {
  const on = status && status !== 'missing';
  return (
    <span aria-hidden="true" className={`flex h-[2.375rem] w-[2.375rem] shrink-0 items-center justify-center rounded-xs text-base font-bold ${on ? 'bg-[rgb(var(--tile))] text-[rgb(var(--on-tile))]' : 'border-[1.5px] border-line text-muted'}`}>
      {String(name).trim().slice(0, 1)}
    </span>
  );
}
