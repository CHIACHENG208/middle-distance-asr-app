import { useState } from 'react';
import { confirmAction } from '../../components/common/ConfirmDialog';
import { useApp } from '../../contexts/AppContext';
import {
  clearAthleteGarminKeySecure, saveAthleteGarminKeySecure, toggleAthleteWearableSyncSecure,
} from '../../services/garminSecretService';
import { useCopy } from '../site-copy/useCopy';

const BTN = 'h-11 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink disabled:opacity-40';
const INPUT = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink';

/** 手錶：同步、暫停、換金鑰、解除 */
export default function WatchCard({ athlete }) {
  const t = useCopy();
  const { activeConsentMap, consentSchemaReady, syncAthleteGarmin, syncingAthleteId, handleInlineUpdateAthlete, showToast } = useApp();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const bound = Boolean(athlete?.hasGarminKey || athlete?.intervalsApiKey);
  const syncing = syncingAthleteId === athlete?.id;
  const allowed = !consentSchemaReady || Boolean(activeConsentMap?.[athlete?.id]?.allow_wearable_sync);
  const openForm = () => setForm({ id: athlete?.intervalsAthleteId && athlete.intervalsAthleteId !== '0' ? athlete.intervalsAthleteId : '', key: '' });

  const run = async (fn, okText) => {
    setBusy(true);
    try {
      await fn();
      if (okText) showToast(okText);
    } catch (err) {
      showToast(err?.message || '沒有成功，等一下再試一次', 'error');
    } finally {
      setBusy(false);
    }
  };
  const save = (e) => {
    e.preventDefault();
    if (!form.key.trim()) return;
    run(async () => {
      const res = await saveAthleteGarminKeySecure(athlete.id, form.key.trim(), form.id.trim() || '0');
      await handleInlineUpdateAthlete({ ...athlete, intervalsAthleteId: res?.intervalsAthleteId || form.id.trim() || '0', hasGarminKey: Boolean(res?.hasKey), wearableSyncEnabled: true, intervalsApiKey: '' });
      setForm(null);
    }, '手錶接好了');
  };
  const toggle = () => run(async () => {
    const enabled = await toggleAthleteWearableSyncSecure(athlete.id, !athlete.wearableSyncEnabled);
    await handleInlineUpdateAthlete({ ...athlete, wearableSyncEnabled: enabled });
  });
  const remove = async () => {
    const ok = await confirmAction({
      title: '要解除手錶綁定嗎？',
      detail: '之前已經同步進來的訓練紀錄會留著，之後不會再自動同步。',
      confirmLabel: '解除手錶',
    });
    if (!ok) return;
    run(async () => {
      await clearAthleteGarminKeySecure(athlete.id);
      await handleInlineUpdateAthlete({ ...athlete, hasGarminKey: false, wearableSyncEnabled: false, intervalsApiKey: '' });
    }, '已解除手錶');
  };

  return (
    <section data-guide="watch" className="field-sheet space-y-3 p-4">
      <div>
        <h2 className="band-top mb-3 text-base font-black text-ink">{t('athlete.records.garminTitle')}</h2>
        <p className="text-sm text-muted">{!bound ? '還沒接手錶。用 Intervals.icu 把 Garmin 的紀錄帶進來。' : athlete.wearableSyncEnabled ? '每天自動同步。' : '現在暫停同步。'}</p>
      </div>
      {!allowed && !bound && <p className="text-sm font-bold text-sand">家長同意書還沒有勾選手錶同步，先找教練。</p>}
      <div className="flex flex-wrap gap-2">
        {bound && <button type="button" disabled={syncing || busy || !athlete.wearableSyncEnabled} onClick={() => syncAthleteGarmin(athlete.id)} className="h-11 rounded-xs bg-track px-5 text-sm font-bold text-white disabled:opacity-40">{syncing ? t('athlete.today.syncing') : t('athlete.today.syncNow')}</button>}
        {bound && <button type="button" disabled={busy} onClick={toggle} className={BTN}>{athlete.wearableSyncEnabled ? '暫停同步' : '恢復同步'}</button>}
        {!form && (bound || allowed) && <button type="button" onClick={openForm} className={BTN}>{bound ? '換金鑰' : '接手錶'}</button>}
        {bound && <button type="button" disabled={busy} onClick={remove} className="link-text h-11 px-3 text-sm font-bold text-track">解除</button>}
      </div>
      {form && (
        <form onSubmit={save} className="space-y-2 border-t border-line pt-3">
          <label className="block text-sm font-bold text-ink">API Key<input required autoComplete="off" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} className={`${INPUT} mt-1`} /></label>
          <p className="text-xs text-muted">在 Intervals.icu 的 Settings 最下面，Developer Settings 裡。</p>
          <label className="block text-sm font-bold text-ink">Athlete ID（可以不填）<input autoComplete="off" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} className={`${INPUT} mt-1`} /></label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !form.key.trim()} className="h-11 rounded-xs bg-track px-6 text-sm font-bold text-white disabled:opacity-40">{busy ? '確認中…' : '儲存'}</button>
            <button type="button" onClick={() => setForm(null)} className={BTN}>取消</button>
          </div>
        </form>
      )}
    </section>
  );
}
