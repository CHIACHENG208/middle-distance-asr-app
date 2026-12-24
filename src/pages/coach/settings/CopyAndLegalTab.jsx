import { Link } from 'react-router-dom';
import { ExternalLink, FileText } from 'lucide-react';
import { LEGAL_POLICY_VERSION } from '../../../constants/legalTexts';
import { useAuth } from '../../../contexts/AuthContext';
import SiteCopyEditorPanel from '../../../features/site-copy/editor/SiteCopyEditorPanel';

export default function CopyAndLegalTab() {
  const { coachProfile } = useAuth();
  // 2026-12-15 決定：介面文字只有總管能改
  const canEdit = coachProfile?.role === 'super_admin';

  return (
    <div className="space-y-5">
      <section data-guide="consent" className="field-sheet space-y-2.5 p-5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-ink">
            <FileText className="h-4 w-4 text-track" />
            <span>家長同意書（{LEGAL_POLICY_VERSION} 版）</span>
          </div>
          <Link
            to="/legal"
            className="inline-flex h-11 items-center gap-1 rounded-xs border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle"
          >
            打開來印
            <ExternalLink className="h-3.5 w-3.5 text-track" />
          </Link>
        </div>
        <p className="leading-relaxed text-muted">
          同意書的內容不能在這裡改。要登記或撤回某位學生的同意書，到他的個人頁右上角的選單。
        </p>
      </section>

      {canEdit ? (
        <SiteCopyEditorPanel keyPrefix="coach." title="教練端的字" />
      ) : (
        <div className="field-sheet p-5 text-xs text-muted">只有總管可以改畫面上的字。</div>
      )}
    </div>
  );
}
