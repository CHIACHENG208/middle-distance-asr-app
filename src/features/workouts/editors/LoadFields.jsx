import NumberInput from '../../../components/common/NumberInput';
import { LOAD_KINDS, LOAD_LEVELS, loadKindOf, newLoad } from '../../../engine/core/runLoad';

const BOX = 'h-10 rounded-xs border border-line bg-surface px-2 font-bold text-ink';

/** 負重方式、重量、方向；沒選負重時只占一個欄位 */
export default function LoadFields({ load, onChange }) {
  const kind = loadKindOf(load);
  const set = (partial) => onChange({ ...load, ...partial });
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
      <label className="space-y-1">
        <span className="block text-muted">負重或阻力</span>
        <select value={kind?.id || ''} onChange={(e) => onChange(newLoad(e.target.value))} className={`${BOX} w-36`}>
          <option value="">沒有</option>
          {LOAD_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </label>
      {kind?.kg && (
        <div className="space-y-1">
          <span className="block text-muted">重量</span>
          <div className="flex">
            <NumberInput min="0" step="0.5" aria-label="重量" value={load.value ?? ''} onChange={(e) => set({ value: Math.max(0, Number(e.target.value) || 0) })} className={`${BOX} w-16 rounded-r-none font-mono`} />
            <select aria-label="重量單位" value={load.unit} onChange={(e) => set({ unit: e.target.value })} className="h-10 w-20 rounded-xs rounded-l-none border border-l-0 border-line bg-paper px-1.5 font-bold text-ink">
              <option value="bw">% 體重</option>
              <option value="kg">公斤</option>
            </select>
          </div>
        </div>
      )}
      {kind && !kind.kg && (
        <label className="space-y-1">
          <span className="block text-muted">{kind.id === 'hill' ? '坡度' : '阻力'}</span>
          <select value={load.level || ''} onChange={(e) => set({ level: e.target.value })} className={`${BOX} w-16`}>
            {(LOAD_LEVELS[kind.id] || LOAD_LEVELS.other).map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
      )}
      {kind?.dir && (
        <label className="space-y-1">
          <span className="block text-muted">方向</span>
          <select value={load.dir || 'fwd'} onChange={(e) => set({ dir: e.target.value })} className={`${BOX} w-20`}>
            <option value="fwd">往前</option>
            <option value="back">倒退</option>
          </select>
        </label>
      )}
      {kind && (
        <label className="space-y-1">
          <span className="block text-muted">最多比平常慢</span>
          <span className="flex items-center gap-1 text-muted"><NumberInput min="0" max="80" value={load.slowPct || ''} placeholder="不限" onChange={(e) => set({ slowPct: Math.min(80, Number(e.target.value) || 0) })} className={`${BOX} w-16 font-mono`} />%</span>
        </label>
      )}
    </div>
  );
}

export function LoadNote({ load }) {
  const kind = loadKindOf(load);
  if (!kind) return null;
  return (
    <p className="text-[0.6875rem] text-muted">
      {kind.kg && load.unit === 'bw' ? '會用每個人的體重換成公斤。' : ''}負重時不看秒數，選手會看到重量和用力程度。{kind.kg && load.unit === 'bw' ? '同樣的百分比，每個人變慢的程度差很多，看姿勢和速度再調整。' : ''}
    </p>
  );
}
