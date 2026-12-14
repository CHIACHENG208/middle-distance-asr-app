import { Navigate } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import SiteCopyEditorPanel from './SiteCopyEditorPanel';

export default function SiteCopyEditorPage() {
  const { coachProfile } = useAuth();
  const canEdit =
    coachProfile?.role === 'super_admin' || Boolean(coachProfile?.permissions?.can_edit_config);

  if (!canEdit) {
    return <Navigate to="/coach/settings" replace />;
  }

  return (
    <div className="mx-auto max-w-3xl p-2 sm:p-4">
      <SiteCopyEditorPanel />
    </div>
  );
}
