import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, Printer, ShieldCheck } from 'lucide-react';
import {
  GUARDIAN_CONSENT_ITEMS,
  LEGAL_POLICY_VERSION,
  NON_MEDICAL_NOTICE,
  PRIVACY_NOTICE_SECTIONS,
} from '../constants/legalTexts';
import { TrackEightLanesStrip, TrackMasthead } from '../components/ui/TrackPrimitives';

export default function LegalPage() {
  return (
    <div className="min-h-[100dvh] bg-paper text-ink safe-top safe-main-pb px-3.5 sm:px-6 py-4">
      <div className="max-w-4xl mx-auto space-y-5">
        <TrackMasthead
          eyebrow={`隱私權與個資保護聲明（版本 ${LEGAL_POLICY_VERSION}）`}
          title="個人資料保護告知事項、非醫療聲明與家長同意書範本"
          subtitle="對齊台灣《個人資料保護法》（含 2025 修法）、《民法》未成年保護規範與運動科學非醫療界線"
          actions={
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-ink text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5 text-track" />
                列印紙本同意書
              </button>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-ink hover:bg-track text-white text-xs font-bold transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                返回系統首頁
              </Link>
            </div>
          }
        />

        {/* 非醫療聲明醒目警示框 */}
        <section className="field-sheet border-l-4 border-l-track p-4 sm:p-5 bg-track-tint/60 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono font-extrabold uppercase tracking-wider text-track">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>NON-MEDICAL &amp; ATHLETE SAFETY BOUNDARY // 非醫療性質重要聲明</span>
          </div>
          <p className="text-xs sm:text-sm font-bold text-ink leading-relaxed">
            {NON_MEDICAL_NOTICE}
          </p>
        </section>

        {/* 個資法第 6、8 條告知條款 */}
        <section className="field-sheet overflow-hidden">
          <TrackEightLanesStrip caption={`個人資料保護法告知事項（${LEGAL_POLICY_VERSION}）`} />
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h2 className="font-editorial-title text-base sm:text-lg font-bold text-ink">
                  明德國中田徑隊個人資料蒐集、處理及利用告知事項
                </h2>
                <p className="font-mono text-[0.6875rem] text-muted mt-0.5">
                  條款版本：{LEGAL_POLICY_VERSION} ｜ 適用範圍：明德田徑隊單隊專用系統
                </p>
              </div>
              <span className="font-mono text-[0.6875rem] font-bold px-2.5 py-1 rounded-xs bg-turf-tint text-turf border border-turf/35">
                FORCE RLS 資料庫級隔離保護
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {PRIVACY_NOTICE_SECTIONS.map((sec) => (
                <article
                  key={sec.code}
                  className="p-3.5 rounded-xs bg-paper border border-line space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[0.625rem] font-extrabold px-1.5 py-0.5 rounded-xs bg-ink text-white">
                      ART.{sec.code}
                    </span>
                    <h3 className="text-xs sm:text-sm font-extrabold text-ink">{sec.title}</h3>
                  </div>
                  <p className="text-xs text-muted leading-relaxed pl-1">{sec.content}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 可直接列印之紙本法定代理人同意書回條 */}
        <section className="field-sheet p-4 sm:p-6 space-y-4 print-break-avoid">
          <div className="flex items-center justify-between border-b-2 border-ink pb-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-track" />
              <h2 className="font-editorial-title text-base sm:text-lg font-bold text-ink">
                未成年選手法定代理人同意書（紙本簽署留存聯）
              </h2>
            </div>
            <span className="font-mono text-[0.6875rem] font-bold text-muted">
              核對編號：MD-________
            </span>
          </div>

          <ul className="space-y-2 text-xs text-ink leading-relaxed list-decimal pl-5">
            {GUARDIAN_CONSENT_ITEMS.map((item, idx) => (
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
