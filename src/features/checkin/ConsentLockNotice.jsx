import { Link } from 'react-router-dom';
import { FileText, Lock } from 'lucide-react';

// 法定代理人同意書尚未登錄時的說明（練前問卷與練後回報共用）
export default function ConsentLockNotice() {
  return (
    <div className="space-y-1.5 rounded-xs border-l-4 border-track bg-sand-tint p-3.5 text-xs">
      <div className="flex items-center gap-1.5 font-bold text-track">
        <Lock className="h-4 w-4 shrink-0" />
        <span>尚未完成「法定代理人同意書」登錄，生理與訓練不適回報暫時鎖定</span>
      </div>
      <p className="leading-relaxed text-ink">
        依《個人資料保護法》與《民法》未成年保護規定，您仍可正常查閱今日課表與本週排程；繳回紙本家長同意書並由教練登錄後，即可開啟每日回報功能。
      </p>
      <Link to="/legal" className="inline-flex items-center gap-1 font-bold text-ink underline hover:text-track">
        <FileText className="h-3.5 w-3.5 text-track" />
        檢視與列印法定代理人同意書範本
      </Link>
    </div>
  );
}
