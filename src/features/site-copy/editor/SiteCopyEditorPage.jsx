import { Navigate } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import SiteCopyEditorPanel from './SiteCopyEditorPanel';

export default function SiteCopyEditorPage() {
  const { coachProfile } = useAuth();
  // 2026-12-15 決定：介面文字只有總管能改
  const canEdit = coachProfile?.role === 'super_admin';

  if (!canEdit) {
    return <Navigate to="/coach/settings" replace />;
  }

  return (
    <div className="mx-auto max-w-3xl p-2 sm:p-4">
      <SiteCopyEditorPanel />
    </div>
  );
}
