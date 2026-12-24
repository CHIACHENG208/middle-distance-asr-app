import { useMemo, useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { useOptionalConfig } from '../../contexts/ConfigContext';
import { BUILTIN_TESTS, TEST_TIERS, calcRsi, sortTestsByTier } from '../../engine/core/cscsRules';

const STORE_KEY = 'mdjh_test_day_selected';
const readSelected = () => {
  try {
    const v = JSON.parse(window.localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writeSelected = (ids) => {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(ids));
  } catch {
    // 無痕模式等情況存不了，只影響下次打開時的勾選
  }
};

/** 測驗日流程：選項目 → 自動照 CSCS 七個順位排好；可以自己新增項目 */
export default function TestDayPlanner() {
  const cfg = useOptionalConfig();
  const custom = useMemo(() => cfg?.appConfig?.test_day_items || [], [cfg?.appConfig?.test_day_items]);
  const all = useMemo(() => [...BUILTIN_TESTS, ...custom], [custom]);
  const [selected, setSelected] = useState(readSelected);
  const [draft, setDraft] = useState({ name: '', tier: 3, unit: '' });
  const [rsi, setRsi] = useState({ h: '', ct: '' });

  const toggle = (id) => {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    setSelected(next);
    writeSelected(next);
  };
  const ordered = sortTestsByTier(all.filter((t) => selected.includes(t.id)));

  const saveCustom = async (list) => {
    if (!cfg?.updateAppConfig) return false;
    return cfg.updateAppConfig({ test_day_items: list }, { silent: true });
  };
  const addCustom = async () => {
    const name = draft.name.trim();
    if (!name) return;
    const id = `custom-${Date.now().toString(36)}`;
    const ok = await saveCustom([...custom, { id, name, tier: Number(draft.tier), unit: draft.unit.trim() }]);
    if (ok !== false) {
      const next = [...selected, id];
      setSelected(next);
      writeSelected(next);
      setDraft({ name: '', tier: draft.tier, unit: '' });
    }
  };
  const removeCustom = async (id) => {
    await saveCustom(custom.filter((c) => c.id !== id));
    const next = selected.filter((x) => x !== id);
    setSelected(next);
    writeSelected(next);
  };

  const rsiValue = calcRsi(rsi.h, rsi.ct);

  return (
    <details data-guide="order" className="field-sheet overflow-hidden text-xs text-ink">
      <summary className="cursor-pointer bg-paper px-4 py-3 text-sm font-bold">測驗日流程：選項目，自動排順序</summary>
      <div className="space-y-4 p-4 leading-relaxed">
        <p>同一天測好幾項時，先測不會累的，有氧一定放最後，避免前面的疲勞影響後面的結果。勾選今天要測的項目，右邊會照順序排好。</p>

        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-3">
            {TEST_TIERS.map((tier) => {
              const tests = all.filter((t) => t.tier === tier.tier);
              return (
                <div key={tier.tier}>
                  <p className="mb-1 font-bold">{tier.tier}. {tier.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {tests.map((t) => (
                      <span key={t.id} className="inline-flex items-stretch">
                        <button
                          type="button"
                          aria-pressed={selected.includes(t.id)}
                          onClick={() => toggle(t.id)}
                          className={`h-9 rounded-xs border px-2.5 font-bold ${selected.includes(t.id) ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-track'} ${t.custom ? 'rounded-r-none' : ''}`}
                        >
                          {t.name}{t.custom && <span className="ml-1 font-normal opacity-70">自訂</span>}
                        </button>
                        {t.custom && (
                          <button type="button" aria-label={`刪除自訂項目${t.name}`} onClick={() => removeCustom(t.id)} className="flex h-9 w-8 items-center justify-center rounded-xs rounded-l-none border border-l-0 border-line bg-surface text-muted hover:text-track">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="space-y-2 rounded-xs border border-dashed border-line p-3">
              <p className="font-bold">新增自己的測驗項目</p>
              <div className="flex flex-wrap items-center gap-2">
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="項目名稱（例如：60m 衝刺）" className="h-9 min-w-[12rem] flex-1 rounded-xs border border-line bg-surface px-2" />
                <select value={draft.tier} onChange={(e) => setDraft({ ...draft, tier: Number(e.target.value) })} className="h-9 rounded-xs border border-line bg-surface px-1.5" aria-label="屬於哪一類">
                  {TEST_TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.tier}. {t.label}</option>)}
                </select>
                <input value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} placeholder="單位" className="h-9 w-20 rounded-xs border border-line bg-surface px-2" />
                <button type="button" onClick={addCustom} disabled={!draft.name.trim() || !cfg?.updateAppConfig} className="inline-flex h-9 items-center gap-1 rounded-xs bg-track px-3 font-bold text-white disabled:opacity-40">
                  <Plus className="h-3.5 w-3.5" />新增
                </button>
              </div>
              <p className="text-[0.625rem] text-muted">選它屬於哪一類，系統就知道要排在第幾順位。自訂項目全隊教練共用。</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-xs border border-line bg-paper p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-bold">今天的順序（{ordered.length} 項）</p>
                {ordered.length > 0 && (
                  <button type="button" onClick={() => window.print()} className="inline-flex h-8 items-center gap-1 rounded-xs border border-line bg-surface px-2 font-bold text-ink">
                    <Printer className="h-3.5 w-3.5" />列印
                  </button>
                )}
              </div>
              {ordered.length === 0 ? (
                <p className="text-muted">還沒選項目。</p>
              ) : (
                <ol className="list-decimal space-y-1 pl-5">
                  {ordered.map((t) => (
                    <li key={t.id}>
                      <span className="font-bold">{t.name}</span>
                      {t.unit && <span className="text-muted">（{t.unit}）</span>}
                      <span className="ml-1 text-[0.625rem] text-muted">{TEST_TIERS[t.tier - 1]?.label}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="space-y-1.5 rounded-xs border border-line bg-paper p-3">
              <p className="font-bold">RSI 計算</p>
              <div className="flex flex-wrap gap-2">
                <label className="flex items-center gap-1">跳躍高度<input inputMode="decimal" value={rsi.h} onChange={(e) => setRsi({ ...rsi, h: e.target.value })} className="h-9 w-14 rounded-xs border border-line bg-surface px-1 text-center font-mono" />cm</label>
                <label className="flex items-center gap-1">觸地時間<input inputMode="numeric" value={rsi.ct} onChange={(e) => setRsi({ ...rsi, ct: e.target.value })} className="h-9 w-14 rounded-xs border border-line bg-surface px-1 text-center font-mono" />毫秒</label>
              </div>
              <p>{rsiValue != null ? <>RSI = <strong className="font-mono text-track">{rsiValue}</strong></> : <span className="text-muted">RSI = 跳躍高度（公尺）÷ 觸地時間（秒）</span>}</p>
            </div>
            <p className="text-[0.625rem] text-muted">國中生不一定要測 1RM，可以用 5RM、10RM 推估，或用垂直跳、立定跳遠、握力追蹤；要測 1RM，先熟悉動作，每次都要有合格教練在旁邊。</p>
            <p className="text-[0.625rem] text-muted">出處：教練規範（CSCS 第四版第 7、12、13 章）；NSCA 2009 青少年立場聲明</p>
          </div>
        </div>
      </div>
    </details>
  );
}
