import { useRef } from 'react';
import { useApp } from '../../contexts/AppContext';
import CheckinForm from '../../features/checkin/CheckinForm';
import ConsentLockNotice from '../../features/checkin/ConsentLockNotice';
import { useCopy } from '../../features/site-copy/useCopy';

// 選手回報頁：標題、同意書狀態與 CSV 匯入在這裡，表單本體在 features/checkin
export default function AthleteQuickCheckinPage() {
  const { currentAthlete, activeConsentMap, consentSchemaReady, importAthleteCsvLogs } = useApp();
  const t = useCopy();
  const csvRef = useRef(null);
  const hasValidConsent = Boolean(activeConsentMap?.[currentAthlete?.id]);
  const isConsentLocked = Boolean(consentSchemaReady && !hasValidConsent);

  return (
    <div className="field-sheet overflow-hidden">
      <h1 className="card-band px-4 py-3 text-xl font-black text-ink sm:px-6">{t('athlete.checkin.title')}</h1>
      <div className="space-y-6 p-4 sm:p-6">
        {isConsentLocked && <ConsentLockNotice />}

        {/* key 讓切換選手時表單整個重置，避免 A 的數字寫進 B */}
        <CheckinForm
          key={currentAthlete?.id}
          athlete={currentAthlete}
          locked={isConsentLocked}
        />

        <div className="text-center">
          <button data-guide="csv"
            type="button"
            onClick={() => csvRef.current?.click()}
            className="inline-flex h-11 items-center gap-1 px-3 text-sm text-muted underline underline-offset-4"
          >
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
      </div>
    </div>
  );
}
