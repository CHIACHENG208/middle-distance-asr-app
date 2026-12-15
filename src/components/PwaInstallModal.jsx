import React from 'react';
import {
  CheckCircle2,
  Download,
  Laptop,
  Share,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

export default function PwaInstallModal({
  siteTitle = '明德田徑訓練課表管理系統',
  isOnline,
  isStandalone,
  offlineReady,
  isIos,
  canPromptInstall,
  onPromptInstall,
  onClose,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-surface rounded-t-sm sm:rounded-sm shadow-2xl border border-line">
        <div className="track-lane-bar" />
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-ink text-white border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xs bg-track flex items-center justify-center">
              <Smartphone className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="font-editorial-title text-base sm:text-lg font-bold leading-tight">
                安裝桌面與手機主畫面捷徑
              </h2>
              <p className="text-[0.6875rem] text-white/70">
                支援離線開啟與本機資料儲存
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xs text-white/70 hover:bg-white/10"
            aria-label="關閉視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div className="p-3.5 rounded-xs bg-paper border border-line space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">網路狀態</span>
              <span
                className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-xs ${
                  isOnline
                    ? 'bg-turf-tint text-turf'
                    : 'bg-sand-tint text-sand'
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {isOnline ? '已連線' : '離線運作'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">離線快取狀態</span>
              <span
                className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-xs ${
                  offlineReady
                    ? 'bg-turf-tint text-turf'
                    : 'bg-subtle text-muted'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {offlineReady ? '已就緒' : '初始化中'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">目前視窗模式</span>
              <span className="font-bold text-ink">
                {isStandalone ? '獨立應用程式視窗' : '一般瀏覽器分頁'}
              </span>
            </div>
          </div>

          {canPromptInstall && !isStandalone && (
            <button
              type="button"
              onClick={onPromptInstall}
              className="w-full h-12 rounded-xs bg-track hover:bg-track-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <Download className="w-4 h-4" />
              安裝「{siteTitle}」
            </button>
          )}

          <div className="space-y-3">
            <div
              className={`p-3.5 rounded-xs border space-y-1.5 ${
                isIos
                  ? 'bg-track-tint border-track ring-1 ring-track/30'
                  : 'bg-surface border-line'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-ink text-xs sm:text-sm">
                <Share className="w-4 h-4 text-track" />
                iPhone / iPad（Safari）
                {isIos && (
                  <span className="text-[0.625rem] px-1.5 py-0.5 rounded-xs bg-track text-white">
                    目前裝置
                  </span>
                )}
              </div>
              <ol className="list-decimal list-inside text-xs text-muted space-y-1 leading-relaxed">
                <li>點擊 Safari 底部或右上角的「分享」按鈕。</li>
                <li>選擇「加入主畫面」。</li>
                <li>點擊右上角「新增」完成安裝。</li>
              </ol>
            </div>

            <div className="p-3.5 rounded-xs bg-surface border border-line space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-ink text-xs sm:text-sm">
                <Smartphone className="w-4 h-4 text-turf" />
                Android（Chrome / Edge）
              </div>
              <p className="text-xs text-muted leading-relaxed">
                點擊上方安裝按鈕，或開啟右上角「⋮」選單選擇「安裝應用程式 / 加到主畫面」。
              </p>
            </div>

            <div className="p-3.5 rounded-xs bg-surface border border-line space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-ink text-xs sm:text-sm">
                <Laptop className="w-4 h-4 text-sand" />
                電腦桌面（Mac / Windows）
              </div>
              <p className="text-xs text-muted leading-relaxed">
                Chrome / Edge：點擊網址列右側安裝圖示。<br />
                macOS Safari：上方選單列「檔案 → 加入 Dock…」。
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-5 h-10 rounded-xs bg-ink text-white text-sm font-bold hover:bg-ink/90"
            >
              關閉
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
