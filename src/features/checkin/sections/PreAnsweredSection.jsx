import { HOOPER_ITEMS } from '../../../engine/loadEngine';
import { SectionHead } from './formAtoms';

// 今天練前已經答過四題，練後不再重問
export default function PreAnsweredSection({ hooper }) {
  return (
    <section data-guide="body" className="space-y-3">
      <SectionHead step="2" title="身體恢復" required hint="練前填過了，不用再填" />
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {HOOPER_ITEMS.map((item) => (
          <div key={item.key} className="rounded-xs border border-line bg-paper px-3 py-2">
            <dt className="text-xs text-muted">{item.label}</dt>
            <dd className="text-base tabular-nums font-bold text-ink">{hooper[item.key]}/5</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
