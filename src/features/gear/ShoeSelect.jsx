import { useState } from 'react';
import ShoeAddForm from './ShoeAddForm';

const NEW_SHOE = '__new_shoe__';

// 鞋款下拉：選單最後一項「＋ 新增鞋款」，就地展開表單，新增後自動選取
export default function ShoeSelect({ value, onChange, options = [], onAddShoe, className = '' }) {
  const [adding, setAdding] = useState(false);

  const handleSelect = (next) => {
    if (next === NEW_SHOE) {
      setAdding(true);
      return;
    }
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <select
        value={value}
        onChange={(e) => handleSelect(e.target.value)}
        className={className}
        aria-label="本堂穿著鞋款"
      >
        <option value="">未記錄</option>
        {options.map((s) => (
          <option key={`${s.id}-${s.name}`} value={s.name}>
            {s.name}（{s.sub}）
          </option>
        ))}
        {onAddShoe && <option value={NEW_SHOE}>＋ 新增鞋款…</option>}
      </select>

      {adding && onAddShoe && (
        <ShoeAddForm
          existingNames={options.map((o) => o.name)}
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            const row = await onAddShoe(input);
            onChange(row.name);
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}
