import { HOOPER_ITEMS } from '../../../engine/loadEngine';
import { SectionHead } from './formAtoms';

// 今天練前已經答過四題，練後不再重問
export default function PreAnsweredSection({ hooper }) {
  return (
    <section className="space-y-3">
      <SectionHead step="2" title="身體恢復" required hint="練前問卷已填，不用再答一次" />
      <dl className="grid max-w-[540px] grid-cols-2 gap-2 sm:grid-cols-4">
        {HOOPER_ITEMS.map((item) => (
          <div key={item.key} className="rounded-xs border border-line bg-paper px-3 py-2">
            <dt className="text-xs text-muted">{item.label}</dt>
            <dd className="font-mono text-sm font-bold text-ink">{hooper[item.key]} / 5</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
