import { useMemo, useRef } from 'react';
import { ClipboardCheck, Upload } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { detectHasWearableData } from '../../engine/loadEngine';
import CheckinForm from '../../features/checkin/CheckinForm';
import ConsentLockNotice from '../../features/checkin/ConsentLockNotice';
import { useCopy } from '../../features/site-copy/useCopy';

// 選手回報頁：標題、同意書狀態與 CSV 匯入在這裡，表單本體在 features/checkin
export default function AthleteQuickCheckinPage() {
  const { currentAthlete, activeConsentMap, consentSchemaReady, importAthleteCsvLogs } = useApp();
  const t = useCopy();
  const csvRef = useRef(null);
  const hasWearable = useMemo(() => detectHasWearableData(currentAthlete), [currentAthlete]);
  const hasValidConsent = Boolean(activeConsentMap?.[currentAthlete?.id]);
  const isConsentLocked = Boolean(consentSchemaReady && !hasValidConsent);

  return (
    <div className="field-sheet overflow-hidden">
      <div className="track-lane-bar" />
      <div className="space-y-6 p-4 sm:p-6">
        {isConsentLocked && <ConsentLockNotice />}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <div className="text-[0.6875rem] font-bold text-muted">{t('athlete.checkin.dailyLabel')}</div>
            <h1 className="font-editorial-title mt-0.5 flex items-center gap-2 text-xl font-bold text-ink">
              <ClipboardCheck className="h-5 w-5 shrink-0 text-track" />
              {t('athlete.checkin.title')}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => csvRef.current?.click()}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xs border border-line bg-paper px-3 text-xs font-bold text-ink hover:bg-subtle"
          >
            <Upload className="h-3.5 w-3.5" />
            {t('athlete.checkin.importCsv')}
          </button>
          <input
            ref={csvRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              await importAthleteCsvLogs(currentAthlete.id, text);
              e.target.value = '';
            }}
          />
        </div>

        {/* key 讓切換選手時表單整個重置，避免 A 的數字寫進 B */}
        <CheckinForm
          key={currentAthlete?.id}
          athlete={currentAthlete}
          locked={isConsentLocked}
          hasWearable={hasWearable}
        />
      </div>
    </div>
  );
}
