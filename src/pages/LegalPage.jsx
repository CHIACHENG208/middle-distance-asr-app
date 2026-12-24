import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileText, PenLine, Printer, ShieldCheck } from 'lucide-react';
import { resolveConsentTemplate } from '../constants/legalTexts';
import { useOptionalConfig } from '../contexts/ConfigContext';
import { fetchLoginRoster, isSupabaseConfigured } from '../services/supabaseClient';
import SignaturePad from '../components/common/SignaturePad';
import { TrackEightLanesStrip, TrackMasthead } from '../components/ui/TrackPrimitives';

export default function LegalPage() {
  const cfg = useOptionalConfig();
  const [searchParams] = useSearchParams();
  const urlAthleteId = searchParams.get('athleteId') || '';

  const [remoteConfig, setRemoteConfig] = useState(null);
  const [roster, setRoster] = useState([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState(urlAthleteId);
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('法定代理人（父母）');
  const [allowWearableSync, setAllowWearableSync] = useState(false);
  const [postGraduationAction, setPostGraduationAction] = useState('anonymize');
  const [agreed, setAgreed] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    let alive = true;
    // 家長沒有登入，讀不到系統設定，所以走公開的這一支。讀不到時用手機裡的；版本不對時送出會被擋
    if (isSupabaseConfigured) {
      fetch('/api/consent-template')
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (alive && json?.ok) setRemoteConfig({ consent_template: json.template });
        })
        .catch(() => null); // 讀不到就先顯示手機裡的版本，送出時伺服器會核對版本，刻意不提示
    }
    fetchLoginRoster()
      .then((res) => {
        if (!alive) return;
        const list = Array.isArray(res?.roster) ? res.roster : [];
        setRoster(list);
        if (!urlAthleteId && list.length > 0) {
          const cachedId = typeof window !== 'undefined' ? window.localStorage.getItem('mdjh_athlete_id') : '';
          if (cachedId && list.some((r) => r.id === cachedId)) {
            setSelectedAthleteId(cachedId);
          }
        }
      })
      .catch(() => null); // 離線或未登入名單讀取失敗時由網址參數指定
    return () => {
      alive = false;
    };
  }, [urlAthleteId]);

  const template = useMemo(
    () => resolveConsentTemplate(remoteConfig || cfg?.appConfig),
    [cfg?.appConfig, remoteConfig]
  );

  const selectedRosterEntry = useMemo(
    () => roster.find((r) => r.id === selectedAthleteId) || null,
    [roster, selectedAthleteId]
  );

  const handleSignSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedAthleteId) {
      setErrorMsg('請先選擇選手');
      return;
    }
    if (!guardianName.trim() || guardianName.trim().length < 2) {
      setErrorMsg('請輸入法定代理人中文全名');
      return;
    }
    if (!agreed) {
      setErrorMsg('請先勾選已詳閱並同意上述條款');
      return;
    }
    if (!signatureDataUrl) {
      setErrorMsg('請在簽名區親筆簽名後再送出');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/consent-sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          athleteId: selectedAthleteId,
          guardianName: guardianName.trim(),
          guardianRelation: guardianRelation.trim() || '法定代理人（父母）',
          policyVersion: template.version,
          allowWearableSync,
          postGraduationAction,
          signatureDataUrl,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || '送出失敗，請稍後再試或改用紙本簽署');
        return;
      }
      setReceipt(json.receipt);
    } catch {
      setErrorMsg('網路連線失敗，請確認網路後再試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-paper text-ink safe-top safe-main-pb px-3.5 sm:px-6 py-4">
      <div className="max-w-4xl mx-auto space-y-5">
        <TrackMasthead
          eyebrow={`隱私權與個資保護聲明（版本 ${template.version}）`}
          title={`${template.title}與個資告知事項`}
          subtitle="對齊台灣《個人資料保護法》（含 2025 修法）、《民法》未成年保護規範與運動科學非醫療界線"
          actions={
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-ink text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5 text-track" />
                列印紙本
              </button>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-ink hover:bg-track text-white text-xs font-bold transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                返回首頁
              </Link>
            </div>
          }
        />

        {/* 非醫療聲明醒目警示框 */}
        <section className="field-sheet border-l-4 border-l-track p-4 sm:p-5 bg-track-tint/60 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono font-extrabold uppercase tracking-wider text-track">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>非醫療性質重要聲明</span>
          </div>
          <p className="text-xs sm:text-sm font-bold text-ink leading-relaxed">
            {template.nonMedicalNotice}
          </p>
        </section>

        {/* 線上親筆簽署家長同意書區 */}
        <section className="field-sheet overflow-hidden border-2 border-ink">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-ink px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <PenLine className="h-4 w-4 text-split" />
              <h2 className="font-editorial-title text-base font-bold">
                {template.title}（家長線上親簽）
              </h2>
            </div>
            <span className="font-mono text-[0.6875rem] font-bold text-split">
              版本 {template.version}
            </span>
          </div>

          <div className="p-4 sm:p-6 space-y-4">
            <ul className="space-y-2 text-xs text-ink leading-relaxed list-decimal pl-5">
              {template.items.map((item, idx) => (
                <li key={idx} className="font-medium">
                  {item}
                </li>
              ))}
            </ul>

            {receipt ? (
              <div className="rounded-xs border-2 border-turf bg-turf-tint p-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-sm font-extrabold text-turf">
                  <CheckCircle2 className="h-5 w-5" />
                  已完成線上簽署！教練端已即時同步
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-ink">
                  <div>簽署編號：{receipt.refNo}</div>
                  <div>簽署日期：{receipt.signedDate}</div>
                  <div>法定代理人：{receipt.guardianName}（{receipt.guardianRelation}）</div>
                  <div>穿戴同步：{receipt.allowWearableSync ? '同意開啟' : '不同意（手動回報）'}</div>
                  <div>離隊處置：{receipt.postGraduationAction === 'hard_delete' ? '完整刪除' : '去識別化封存'}</div>
                </div>
                <p className="text-[0.6875rem] text-muted">建議截圖保存此簽署回執，或點擊上方「列印紙本」留存。</p>
              </div>
            ) : (
              <form onSubmit={handleSignSubmit} className="no-print space-y-4 border-t border-line pt-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1 font-bold text-ink">
                    <span>選擇選手 *</span>
                    <select
                      value={selectedAthleteId}
                      onChange={(e) => setSelectedAthleteId(e.target.value)}
                      required
                      className="h-10 w-full rounded-xs border border-line bg-paper px-2.5 font-bold text-ink"
                    >
                      <option value="">請選擇選手...</option>
                      {urlAthleteId && !selectedRosterEntry && (
                        <option value={urlAthleteId}>教練連結指定之選手</option>
                      )}
                      {roster.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.maskedName || r.name}
                          {r.hasConsent ? '（已簽署）' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1 font-bold text-ink">
                    <span>法定代理人姓名 *</span>
                    <input
                      type="text"
                      required
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="請輸入家長中文全名"
                      className="h-10 w-full rounded-xs border border-line bg-paper px-2.5 font-bold text-ink"
                    />
                  </label>
                  <label className="block space-y-1 font-bold text-ink">
                    <span>與選手關係</span>
                    <select
                      value={guardianRelation}
                      onChange={(e) => setGuardianRelation(e.target.value)}
                      className="h-10 w-full rounded-xs border border-line bg-paper px-2.5 font-bold text-ink"
                    >
                      <option value="法定代理人（父）">父親</option>
                      <option value="法定代理人（母）">母親</option>
                      <option value="法定代理人（監護人）">監護人</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex cursor-pointer items-start gap-2 rounded-xs border border-line bg-paper p-3">
                    <input
                      type="checkbox"
                      checked={allowWearableSync}
                      onChange={(e) => setAllowWearableSync(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-track"
                    />
                    <span className="text-ink">
                      <strong>同意開啟穿戴裝置運動數據同步</strong>
                      <span className="block text-[0.6875rem] text-muted">
                        不勾選則僅使用手動回報，日後隨時可更改
                      </span>
                    </span>
                  </label>

                  <label className="block rounded-xs border border-line bg-paper p-3 space-y-1 font-bold text-ink">
                    <span>畢業或離隊後資料處置</span>
                    <select
                      value={postGraduationAction}
                      onChange={(e) => setPostGraduationAction(e.target.value)}
                      className="h-9 w-full rounded-xs border border-line bg-surface px-2 text-xs font-bold text-ink"
                    >
                      <option value="anonymize">去識別化封存（抹除姓名，僅留匿名統計）</option>
                      <option value="hard_delete">完整刪除全部個人紀錄</option>
                    </select>
                  </label>
                </div>

                <SignaturePad onChange={setSignatureDataUrl} disabled={submitting} />

                <label className="flex cursor-pointer items-center gap-2 font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="h-4 w-4 accent-track"
                  />
                  <span>本人為上述選手之法定代理人，已詳閱並同意以上所有條款與非醫療聲明</span>
                </label>

                {errorMsg && (
                  <div className="rounded-xs border border-track bg-track-tint px-3 py-2 font-bold text-track">
                    {errorMsg}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[0.6875rem] text-muted">{template.footerNote}</span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xs bg-track px-5 text-xs font-extrabold text-white hover:bg-track-dark disabled:opacity-50"
                  >
                    <PenLine className="h-3.5 w-3.5" />
                    {submitting ? '送出簽署中...' : '完成線上簽署並送出'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* 個資法第 6、8 條告知條款 */}
        <section className="field-sheet overflow-hidden">
          <TrackEightLanesStrip caption={`個人資料保護法告知事項（${template.version}）`} />
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h2 className="font-editorial-title text-base sm:text-lg font-bold text-ink">
                  明德國中田徑隊個人資料蒐集、處理及利用告知事項
                </h2>
                <p className="font-mono text-[0.6875rem] text-muted mt-0.5">
                  條款版本：{template.version} ｜ 適用範圍：明德田徑隊單隊專用系統
                </p>
              </div>
              <span className="font-mono text-[0.6875rem] font-bold px-2.5 py-1 rounded-xs bg-turf-tint text-turf border border-turf/35">
                FORCE RLS 資料庫級隔離保護
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {template.sections.map((sec, i) => (
                <article
                  key={`${i}-${sec.title}`}
                  className="p-3.5 rounded-xs bg-paper border border-line space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[0.625rem] font-extrabold px-1.5 py-0.5 rounded-xs bg-ink text-white">
                      {i + 1}
                    </span>
                    <h3 className="text-xs sm:text-sm font-extrabold text-ink">{sec.title}</h3>
                  </div>
                  <p className="whitespace-pre-line text-xs text-muted leading-relaxed pl-1">{sec.content}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 列印用紙本回條（供無手機家長列印） */}
        <section className="hidden print:block field-sheet p-4 sm:p-6 space-y-4 print-break-avoid">
          <div className="flex items-center justify-between border-b-2 border-ink pb-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-track" />
              <h2 className="font-editorial-title text-base sm:text-lg font-bold text-ink">
                {template.title}（紙本簽署留存聯）
              </h2>
            </div>
            <span className="font-mono text-[0.6875rem] font-bold text-muted">
              核對編號：MD-________
            </span>
          </div>

          <ul className="space-y-2 text-xs text-ink leading-relaxed list-decimal pl-5">
            {template.items.map((item, idx) => (
              <li key={idx} className="font-medium">
                {item}
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-line text-xs font-bold text-ink">
            <div className="p-2.5 rounded-xs bg-paper border border-line">
              選手姓名／年級班座：____________________
            </div>
            <div className="p-2.5 rounded-xs bg-paper border border-line">
              法定代理人簽名（關係）：________________
            </div>
            <div className="p-2.5 rounded-xs bg-paper border border-line">
              簽署日期：202__ 年 ____ 月 ____ 日
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
