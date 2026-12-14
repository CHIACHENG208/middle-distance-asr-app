import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Save, Trash2, Trophy } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import CompetitionCalendarCard from '../../../components/settings/CompetitionCalendarCard';

export default function SeasonAndShoesTab() {
  const { appConfig, updateAppConfig, showToast } = useApp();
  const navigate = useNavigate();
  const [shoeOptions, setShoeOptions] = useState(appConfig.shoe_options || []);
  const [newShoe, setNewShoe] = useState('');

  useEffect(() => {
    if (Array.isArray(appConfig.shoe_options)) setShoeOptions(appConfig.shoe_options);
  }, [appConfig.shoe_options]);

  const handleAddShoe = () => {
    const trimmed = newShoe.trim();
    if (!trimmed || shoeOptions.includes(trimmed)) return;
    setShoeOptions((prev) => [...prev, trimmed]);
    setNewShoe('');
  };

  return (
    <div className="space-y-5 text-xs">
      <CompetitionCalendarCard
        competitions={appConfig.competitions || []}
        onSaveCompetitions={async (nextComps) => {
          await updateAppConfig({ competitions: nextComps }, { silent: true });
          showToast('已更新賽季賽事行事曆');
        }}
      />

      <section className="field-sheet flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <Trophy className="h-4 w-4 text-track" />
            <span>達標門檻與比賽日 3 條提示</span>
          </div>
          <p className="mt-0.5 text-muted">管理全中運／市中運參賽標準與各組賽中提示語</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/coach/results')}
          className="h-9 rounded border border-line bg-surface px-3.5 font-bold text-ink hover:bg-subtle"
        >
          前往比賽成績頁設定
        </button>
      </section>

      <section className="field-sheet space-y-3 p-5">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="text-sm font-bold text-ink">選手回報鞋款選項</h2>
            <p className="text-muted">供選手在回報頁補充穿著鞋款</p>
          </div>
          <button
            type="button"
            onClick={() => updateAppConfig({ shoe_options: shoeOptions })}
            className="inline-flex h-9 items-center gap-1.5 rounded bg-track px-4 font-bold text-white hover:bg-track-dark"
          >
            <Save className="h-3.5 w-3.5" />
            儲存鞋款
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {shoeOptions.map((shoe) => (
            <span
              key={shoe}
              className="inline-flex items-center gap-1.5 rounded border border-line bg-paper px-3 py-1.5 font-bold text-ink"
            >
              <span>{shoe}</span>
              <button
                type="button"
                onClick={() => setShoeOptions((prev) => prev.filter((s) => s !== shoe))}
                className="text-muted hover:text-track"
                title="移除"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex max-w-md items-center gap-2">
          <input
            type="text"
            value={newShoe}
            onChange={(e) => setNewShoe(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddShoe();
              }
            }}
            placeholder="新增鞋款（如：場地馬拉松鞋）"
            className="h-9 flex-1 rounded border border-line bg-paper px-3 text-ink outline-none focus:border-track focus:bg-surface"
          />
          <button
            type="button"
            onClick={handleAddShoe}
            className="inline-flex h-9 items-center gap-1 rounded bg-ink px-3 font-bold text-white hover:bg-ink/90"
          >
            <Plus className="h-3.5 w-3.5" />
            新增
          </button>
        </div>
      </section>
    </div>
  );
}
