import { ClipboardList } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import ConsentLockNotice from '../../features/checkin/ConsentLockNotice';
import PreCheckForm from '../../features/checkin/PreCheckForm';

export default function AthletePreCheckPage() {
  const { currentAthlete, activeConsentMap, consentSchemaReady } = useApp();
  const locked = Boolean(consentSchemaReady && !activeConsentMap?.[currentAthlete?.id]);

  return (
    <div className="field-sheet overflow-hidden">
      <div className="track-lane-bar" />
      <div className="space-y-6 p-4 sm:p-6">
        {locked && <ConsentLockNotice />}
        <div className="border-b border-line pb-3">
          <h1 className="font-editorial-title flex items-center gap-2 text-xl font-bold text-ink">
            <ClipboardList className="h-5 w-5 shrink-0 text-track" />
            練前問卷
          </h1>
          <p className="mt-1 text-xs text-muted">熱身前填，約 30 秒。照實回答，教練才能幫你調整今天的課表。</p>
        </div>
        <PreCheckForm key={currentAthlete?.id} athlete={currentAthlete} locked={locked} />
      </div>
    </div>
  );
}
