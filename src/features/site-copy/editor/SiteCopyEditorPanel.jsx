import { useMemo, useState } from 'react';
import { useConfig } from '../../../contexts/ConfigContext';
import { COPY_REGISTRY } from '../registry';
import { hasOverLimitField } from '../copyModel';
import { useCopyDraft } from './useCopyDraft';
import CopyFieldRow from './CopyFieldRow';

export default function SiteCopyEditorPanel({
  keyPrefix = '',
  title = '介面文字自訂',
  description = '留空或點「還原預設」會退回系統預設字。修改完按一次「儲存」。',
}) {
  const { appConfig, updateAppConfig, cloudStatus } = useConfig();
  const { draft, dirty, saving, setField, resetField, resetAll, save } = useCopyDraft(
    appConfig?.site_copy,
    updateAppConfig
  );
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState(null);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byGroup = {};
    for (const [key, entry] of Object.entries(COPY_REGISTRY)) {
      if (keyPrefix && !key.startsWith(keyPrefix)) continue;
      const current = key in draft ? draft[key] : entry.default;
      if (q && ![key, entry.default, current].some((s) => s.toLowerCase().includes(q))) {
        continue;
      }
      if (!byGroup[entry.group]) byGroup[entry.group] = [];
      byGroup[entry.group].push({ key, entry, current });
    }
    return byGroup;
  }, [draft, query, keyPrefix]);

  const tooLong = hasOverLimitField(draft);
  const isOffline = cloudStatus !== 'connected';
  const hasAnyOverride = Object.keys(draft).some((k) => !keyPrefix || k.startsWith(keyPrefix));

  const handleSave = async () => {
    setNotice(null);
    const ok = await save();
    if (!ok) {
      setNotice({ tone: 'error', text: '雲端儲存失敗，請檢查網路後重試。' });
      return;
    }
    setNotice({
      tone: isOffline ? 'warn' : 'ok',
      text: isOffline ? '目前為離線模式，僅暫存於本機；恢復連線後請再儲存一次。' : '已儲存並同步至全隊。',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <p className="text-xs text-muted">{description}</p>
        </div>
        <div className="flex items-center gap-2">
          {hasAnyOverride && (
            <button
              type="button"
              onClick={() => resetAll(keyPrefix)}
              className="h-9 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-muted hover:text-ink"
            >
              全部還原預設
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving || tooLong}
            className="h-9 rounded-xs bg-track px-4 text-xs font-bold text-white hover:bg-track-dark disabled:opacity-40"
          >
            {saving ? '儲存中…' : '儲存文字'}
          </button>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className={`rounded-xs border px-3 py-2 text-xs font-bold ${
            notice.tone === 'error'
              ? 'border-track/40 bg-track-tint text-track'
              : notice.tone === 'warn'
                ? 'border-sand/40 bg-sand-tint text-sand'
                : 'border-turf/35 bg-turf-tint text-turf'
          }`}
        >
          {notice.text}
        </p>
      )}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="搜尋畫面上的字、預設值或代碼…"
        className="w-full rounded-xs border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-track"
      />

      {Object.entries(groups).map(([group, rows]) => (
        <section key={group} className="field-sheet space-y-1 p-4">
          <h3 className="pb-1 text-xs font-bold text-ink">{group}</h3>
          {rows.map(({ key, entry, current }) => (
            <CopyFieldRow
              key={key}
              entry={entry}
              value={current}
              onChange={(text) => setField(key, text)}
              onReset={() => resetField(key)}
            />
          ))}
        </section>
      ))}
    </div>
  );
}
