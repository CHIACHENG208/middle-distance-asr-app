import { Link } from 'react-router-dom';
import { ExternalLink, FileText } from 'lucide-react';
import { LEGAL_POLICY_VERSION } from '../../../constants/legalTexts';
import { useAuth } from '../../../contexts/AuthContext';
import SiteCopyEditorPanel from '../../../features/site-copy/editor/SiteCopyEditorPanel';

export default function CopyAndLegalTab() {
  const { coachProfile } = useAuth();
  const canEdit =
    coachProfile?.role === 'super_admin' || Boolean(coachProfile?.permissions?.can_edit_config);

  return (
    <div className="space-y-5">
      {canEdit ? (
        <SiteCopyEditorPanel />
      ) : (
        <div className="field-sheet p-5 text-xs text-muted">
          僅總管或具備「修改系統設定」權限之帳號可修改全站介面文字。
        </div>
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
