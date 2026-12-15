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
      {canEdit ? (
        <>
          <Link
            to="/coach/athlete-copy"
            className="field-sheet flex items-center justify-between gap-2 p-4 text-sm font-bold text-ink hover:bg-subtle"
          >
            <span>選手端文字（各頁標題、按鈕、說明）</span>
            <ExternalLink className="h-4 w-4 text-track" />
          </Link>
          <SiteCopyEditorPanel keyPrefix="coach." title="教練端文字" />
        </>
      ) : (
        <div className="field-sheet p-5 text-xs text-muted">只有總管可以修改介面文字。</div>
      )}

      <section className="field-sheet space-y-2.5 p-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-ink">
            <FileText className="h-4 w-4 text-track" />
            <span>家長同意書與個資告知條款（版本 {LEGAL_POLICY_VERSION}）</span>
          </div>
          <Link
            to="/legal"
            className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle"
          >
            開啟列印範本
            <ExternalLink className="h-3.5 w-3.5 text-track" />
          </Link>
        </div>
        <p className="leading-relaxed text-muted">
          為確保未成年個資留痕與版本一致，法規條文獨立存放於系統常數，不受上方介面文字覆寫影響。個別學生的同意書登錄與撤回請由該生「選手工具 → 同意書與個資管理」操作。
        </p>
      </section>
    </div>
  );
}
