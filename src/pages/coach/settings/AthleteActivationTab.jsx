import { useEffect, useMemo, useState } from 'react';
import { KeyRound, RefreshCw } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import { fetchClaimCodeStatus, saveClaimCodes } from '../../../services/athletePinService';
import { claimStateOf, normalizeClaimCode, parseClaimLines, randomClaimCode } from './claimCodeModel';

const STATE_TEXT = {
  missing: { label: '還沒設定', className: 'text-track' },
  ready: { label: '可以開通', className: 'text-turf' },
  active: { label: '已開通', className: 'text-muted' },
};
const INPUT = 'rounded border border-line bg-paper px-3 text-ink';

export default function AthleteActivationTab() {
  const { athletes, showToast } = useApp();
  const roster = useMemo(() => athletes || [], [athletes]);
  const [readyIds, setReadyIds] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [pasted, setPasted] = useState('');
  const [drafts, setDrafts] = useState({});
  const [issued, setIssued] = useState({}); // 這次設定的開通碼，離開頁面就看不到
  const [saving, setSaving] = useState(false);
  const [onlyMissing, setOnlyMissing] = useState(false);

  const loadStatus = async () => {
    setLoadError('');
    try {
      setReadyIds(await fetchClaimCodeStatus());
    } catch (err) {
      setLoadError(err?.message || '讀取開通碼狀態失敗');
    }
  };
  useEffect(() => {
    loadStatus();
  }, []);

  const preview = useMemo(() => parseClaimLines(pasted, roster), [pasted, roster]);
  const counts = useMemo(() => {
    const c = { missing: 0, ready: 0, active: 0 };
    roster.forEach((a) => { c[claimStateOf(a, readyIds)] += 1; });
    return c;
  }, [roster, readyIds]);

  const save = async (items) => {
    setSaving(true);
    try {
      const saved = await saveClaimCodes(items.map(({ athleteId, code }) => ({ athleteId, code })));
      setReadyIds((prev) => new Set([...(prev || []), ...saved]));
      setIssued((prev) => ({ ...prev, ...Object.fromEntries(items.map((x) => [x.athleteId, x.code])) }));
      showToast(`已設定 ${saved.length} 位選手的開通碼`);
      return true;
    } catch (err) {
      showToast(err?.message || '儲存開通碼失敗', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveOne = async (athlete) => {
    const code = normalizeClaimCode(drafts[athlete.id]);
    if (!code) return showToast('開通碼須為 4 至 20 碼英文或數字', 'error');
    if (await save([{ athleteId: athlete.id, code }])) setDrafts((prev) => ({ ...prev, [athlete.id]: '' }));
  };

  const rows = onlyMissing ? roster.filter((a) => claimStateOf(a, readyIds) === 'missing') : roster;

  return (
    <div className="space-y-5 text-xs">
      <section className="field-sheet space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-track" />
            <h2 className="text-sm font-bold text-ink">選手開通碼</h2>
          </div>
          {readyIds && (
            <p className="font-bold text-ink">
              已開通 {counts.active}．可以開通 {counts.ready}．<span className="text-track">還沒設定 {counts.missing}</span>
            </p>
          )}
        </div>
        <ul className="list-disc space-y-1 pl-4 leading-relaxed text-ink">
          <li>選手第一次登入要輸入開通碼，對了才能設定自己的 PIN。開通碼就是他的學號。</li>
          <li>沒有學號的選手，由你在下面幫他設定一組。</li>
          <li>已經有 PIN 的選手照常登入。你重設他的 PIN 後，他要再輸入一次開通碼。</li>
          <li>同學可能知道彼此的學號，設定好後請盡快讓全隊一起開通。</li>
        </ul>
        {loadError && (
          <div className="flex flex-wrap items-center gap-2 border-l-4 border-track bg-track-tint p-2.5 font-bold text-track">
            <span>{loadError}</span>
            <button type="button" onClick={loadStatus} className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-3 text-ink">
              <RefreshCw className="h-3 w-3" /> 再試一次
            </button>
          </div>
        )}
      </section>

      <section className="field-sheet space-y-3 p-5">
        <h2 className="text-sm font-bold text-ink">一次貼上全隊學號</h2>
        <p className="text-muted">從 Excel 或點名表複製「姓名、學號」兩欄貼上，一行一位。</p>
        <textarea
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          rows={6}
          aria-label="姓名與學號名單"
          placeholder={'姓名　學號\n姓名　學號'}
          className={`w-full py-2 font-mono text-sm ${INPUT}`}
        />
        {preview.problems.length > 0 && (
          <div className="space-y-1 border-l-4 border-track bg-track-tint p-2.5 text-track">
            <p className="font-bold">這 {preview.problems.length} 行不會儲存：</p>
            {preview.problems.map((p) => (
              <p key={p.line}>第 {p.line} 行「{p.text}」：{p.reason}</p>
            ))}
          </div>
        )}
        {preview.items.length > 0 && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 border border-line p-2.5 text-ink sm:grid-cols-4">
            {preview.items.map((x) => (
              <span key={x.athleteId}>{x.name}　<span className="font-mono">{x.code}</span></span>
            ))}
          </div>
        )}
        <button
          type="button"
          disabled={saving || preview.items.length === 0}
          onClick={async () => { if (await save(preview.items)) setPasted(''); }}
          className="h-10 rounded bg-ink px-4 font-bold text-white hover:bg-ink/90 disabled:opacity-50"
        >
          {saving ? '儲存中…' : `儲存 ${preview.items.length} 位的開通碼`}
        </button>
      </section>

      <section className="field-sheet space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">個別設定</h2>
          <label className="inline-flex items-center gap-1.5 font-bold text-ink">
            <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
            只看還沒設定的
          </label>
        </div>
        <p className="text-muted">系統不保存原本的開通碼，所以離開這頁後就看不到了。忘記時重新設定一組即可。</p>
        <div className="divide-y divide-line border-y border-line">
          {rows.length === 0 && <p className="py-3 text-muted">沒有符合的選手。</p>}
          {rows.map((a) => {
            const state = STATE_TEXT[claimStateOf(a, readyIds)];
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-2 py-2">
                <div className="min-w-[8.5rem] flex-1">
                  <span className="text-sm font-bold text-ink">{a.name}</span>
                  {readyIds && <span className={`ml-2 font-bold ${state.className}`}>{state.label}</span>}
                  {issued[a.id] && <div className="font-mono text-ink">剛設定：{issued[a.id]}</div>}
                </div>
                <input
                  value={drafts[a.id] || ''}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [a.id]: e.target.value }))}
                  maxLength={20}
                  autoComplete="off"
                  aria-label={`${a.name} 的開通碼`}
                  placeholder="學號或自訂"
                  className={`h-10 w-32 font-mono text-sm ${INPUT}`}
                />
                <button type="button" onClick={() => setDrafts((prev) => ({ ...prev, [a.id]: randomClaimCode() }))} className="h-10 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle">
                  產生
                </button>
                <button type="button" disabled={saving || !drafts[a.id]} onClick={() => saveOne(a)} className="h-10 rounded bg-ink px-3 font-bold text-white disabled:opacity-40">
                  儲存
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
