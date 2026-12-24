import { useAuth } from '../../../contexts/AuthContext';
import SiteCopyEditorPanel from '../../../features/site-copy/editor/SiteCopyEditorPanel';
import ConsentEditor from './ConsentEditor';

export default function CopyAndLegalTab() {
  const { coachProfile } = useAuth();
  // 2026-12-15 決定：介面文字和同意書只有總管能改
  const canEdit = coachProfile?.role === 'super_admin';
  return (
    <div className="space-y-5">
      <ConsentEditor canEdit={canEdit} />
      {canEdit ? (
        <SiteCopyEditorPanel keyPrefix="coach." title="教練端的字" />
      ) : (
        <div className="field-sheet p-5 text-xs text-muted">只有總管可以改畫面上的字。</div>
      )}
    </div>
  );
}
