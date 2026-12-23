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
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-surface rounded-t-sm sm:rounded-sm shadow-2xl border border-line">
        <div className="track-lane-bar" />
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-ink text-white border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xs bg-track flex items-center justify-center">
              <Smartphone className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="font-editorial-title text-base sm:text-lg font-bold leading-tight">
                裝到手機或電腦桌面
              </h2>
              <p className="text-[0.6875rem] text-white/70">
                裝了以後像 App 一樣打開，沒網路也看得到課表
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xs text-white/70 hover:bg-white/10"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div className="p-3.5 rounded-xs bg-paper border border-line space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">網路</span>
              <span
                className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-xs ${
                  isOnline
                    ? 'bg-turf-tint text-turf'
                    : 'bg-sand-tint text-sand'
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {isOnline ? '已連線' : '沒有網路'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">沒網路時能不能用</span>
              <span
                className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-xs ${
                  offlineReady
                    ? 'bg-turf-tint text-turf'
                    : 'bg-subtle text-muted'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {offlineReady ? '可以' : '準備中'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">現在是</span>
              <span className="font-bold text-ink">
                {isStandalone ? '已經裝好的 App' : '瀏覽器'}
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
                    你現在用這個
                  </span>
                )}
              </div>
              <ol className="list-decimal list-inside text-xs text-muted space-y-1 leading-relaxed">
                <li>按 Safari 的「分享」。</li>
                <li>選「加入主畫面」。</li>
                <li>按右上角「新增」。</li>
              </ol>
            </div>

            <div className="p-3.5 rounded-xs bg-surface border border-line space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-ink text-xs sm:text-sm">
                <Smartphone className="w-4 h-4 text-turf" />
                Android（Chrome / Edge）
              </div>
              <p className="text-xs text-muted leading-relaxed">
                按上面的安裝，或從右上角「⋮」選「安裝應用程式」。
              </p>
            </div>

            <div className="p-3.5 rounded-xs bg-surface border border-line space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-ink text-xs sm:text-sm">
                <Laptop className="w-4 h-4 text-sand" />
                電腦桌面（Mac / Windows）
              </div>
              <p className="text-xs text-muted leading-relaxed">
                Chrome / Edge：按網址列右邊的安裝圖示。<br />
                macOS Safari：上方選單「檔案」，選「加入 Dock」。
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
