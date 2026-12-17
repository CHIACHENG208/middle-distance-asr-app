import { useNavigate, useSearchParams } from 'react-router-dom';
import { Sliders, Smartphone } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { TrackMasthead } from '../../components/ui/TrackPrimitives';
import { SETTINGS_TABS, resolveSettingsTab } from './settings/settingsModel';
import TeamDisplayTab from './settings/TeamDisplayTab';
import AthleteActivationTab from './settings/AthleteActivationTab';
import CopyAndLegalTab from './settings/CopyAndLegalTab';
import SeasonAndShoesTab from './settings/SeasonAndShoesTab';
import ThresholdsWatchTab from './settings/ThresholdsWatchTab';
import SystemMaintenanceTab from './settings/SystemMaintenanceTab';

export default function CoachWebSettingsPage() {
  const { setLayoutStudioOpen } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const activeTab = resolveSettingsTab(params.get('tab'));

  const selectTab = (tabId) => setParams({ tab: tabId }, { replace: true });

  return (
    <div className="max-w-5xl space-y-4">
      <TrackMasthead
        title="系統設定"
        mark="track"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLayoutStudioOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-subtle"
            >
              <Sliders className="h-3.5 w-3.5 text-track" />
              版面與字體
            </button>
            <button
              type="button"
              onClick={() => navigate('/athlete/today')}
              className="inline-flex h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-subtle"
            >
              <Smartphone className="h-3.5 w-3.5" />
              預覽選手端
            </button>
          </div>
        }
      />

      <nav aria-label="設定分頁" className="flex flex-wrap gap-1.5 border-b border-line pb-2">
        {SETTINGS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => selectTab(tab.id)}
            className={`h-9 rounded px-3.5 text-xs font-bold transition ${
              activeTab === tab.id
                ? 'bg-ink text-white'
                : 'border border-line bg-surface text-ink hover:bg-subtle'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'team' && <TeamDisplayTab />}
      {activeTab === 'activation' && <AthleteActivationTab />}
      {activeTab === 'copy' && <CopyAndLegalTab />}
      {activeTab === 'season' && <SeasonAndShoesTab />}
      {activeTab === 'thresholds' && <ThresholdsWatchTab />}
      {activeTab === 'system' && <SystemMaintenanceTab />}
    </div>
  );
}
