import { useSearchParams } from 'react-router-dom';
import TextTabs from '../../components/common/TextTabs';
import { SETTINGS_TABS, resolveSettingsTab } from './settings/settingsModel';
import TeamDisplayTab from './settings/TeamDisplayTab';
import AthleteAppTab from './settings/AthleteAppTab';
import AppearanceTab from './settings/AppearanceTab';
import CopyAndLegalTab from './settings/CopyAndLegalTab';
import ThresholdsWatchTab from './settings/ThresholdsWatchTab';
import SystemMaintenanceTab from './settings/SystemMaintenanceTab';

export default function CoachWebSettingsPage() {
  const [params, setParams] = useSearchParams();
  const activeTab = resolveSettingsTab(params.get('tab'));

  return (
    <div className="max-w-5xl space-y-4">
      <TextTabs label="設定" items={SETTINGS_TABS} value={activeTab} onChange={(tab) => setParams({ tab }, { replace: true })} />
      {activeTab === 'team' && <TeamDisplayTab />}
      {activeTab === 'athlete' && <AthleteAppTab />}
      {activeTab === 'look' && <AppearanceTab />}
      {activeTab === 'thresholds' && <ThresholdsWatchTab />}
      {activeTab === 'copy' && <CopyAndLegalTab />}
      {activeTab === 'system' && <SystemMaintenanceTab />}
    </div>
  );
}
