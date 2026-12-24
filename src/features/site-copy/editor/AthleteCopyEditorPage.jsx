import { Navigate } from 'react-router-dom';
import { ExternalLink, Smartphone } from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import SiteCopyEditorPanel from './SiteCopyEditorPanel';

/**
 * 選手端文字：總管修改選手端各頁的標題、按鈕與說明文字。
 * 醫療警示、同意書與法規文字、回報選項清單不開放修改。
 */
export default function AthleteCopyEditorPage() {
  const { coachProfile } = useAuth();
  if (coachProfile?.role !== 'super_admin') {
    return <Navigate to="/coach/settings" replace />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-2 sm:p-4">
      <section data-guide="tips" className="field-sheet space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-track" />
            <h1 className="text-lg font-bold text-ink">選手端文字</h1>
          </div>
          <a
            href="/athlete/today"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-subtle"
          >
            開啟選手端預覽
            <ExternalLink className="h-3.5 w-3.5 text-track" />
          </a>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
          <li>依頁面分組；可用搜尋框直接找畫面上的字。</li>
          <li>留空或按「還原預設」會恢復原本的文字。修改後按「儲存文字」，全隊選手會同步看到。</li>
          <li>預覽只會顯示已儲存的文字。{'{'}數字{'}'} 這類大括號是系統自動帶入的內容，請保留。</li>
          <li>紅旗等醫療警示、同意書與法規文字、回報選項（部位、痛的種類）不在這裡修改。</li>
        </ul>
      </section>

      <SiteCopyEditorPanel
        keyPrefix="athlete."
        title="選手端各頁文字"
        description="改完按一次「儲存文字」。"
      />
    </div>
  );
}
