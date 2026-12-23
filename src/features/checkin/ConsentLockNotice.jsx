import { Link } from 'react-router-dom';
import { FileText, Lock } from 'lucide-react';

// 法定代理人同意書尚未登錄時的說明（練前問卷與練後回報共用）
export default function ConsentLockNotice() {
  return (
    <div className="space-y-1.5 rounded-xs border-l-4 border-track bg-sand-tint p-3.5 text-xs">
      <div className="flex items-center gap-1.5 font-bold text-track">
        <Lock className="h-4 w-4 shrink-0" />
        <span>家長同意書還沒交，先不能填回報</span>
      </div>
      <p className="leading-relaxed text-ink">
        課表還是可以看。把家長（法定代理人）簽好的同意書交給教練，登記後就能填。這是《個人資料保護法》和《民法》對未成年人的規定。
      </p>
      <Link to="/legal" className="inline-flex items-center gap-1 font-bold text-ink underline hover:text-track">
        <FileText className="h-3.5 w-3.5 text-track" />
        檢視與列印法定代理人同意書範本
      </Link>
    </div>
  );
}
