import React from 'react';

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-paper text-ink flex items-center justify-center p-6">
          <div className="w-full max-w-md field-sheet overflow-hidden">
            <div className="track-lane-bar" />
            <div className="p-6 space-y-4">
              <div className="text-[0.6875rem] font-bold text-track">
                系統異常復原
              </div>
              <h1 className="font-editorial-title text-xl font-bold text-ink">
                頁面發生暫時性渲染異常
              </h1>
              <p className="text-xs text-muted leading-relaxed">
                錯誤訊息：{String(this.state.error?.message || '未知錯誤')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-4 h-10 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
                >
                  立即重新整理
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      window.localStorage.clear();
                      window.sessionStorage.clear();
                    } catch {
                      // ignore
                    }
                    window.location.href = '/login';
                  }}
                  className="btn-risk px-4 h-10 rounded-xs border border-line bg-surface hover:bg-subtle text-ink text-xs font-bold"
                >
                  清除本機暫存並回登入頁
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
