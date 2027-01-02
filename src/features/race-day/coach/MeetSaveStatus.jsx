/** 存檔狀態。正常時只有小字；沒存到或別人改過才會跳出來要教練處理 */
export default function MeetSaveStatus({ meet, status, onRetry, onResolve }) {
  const state = status?.state;
  const act = 'h-10 rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink hover:border-ink';
  if (state === 'error') {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-track"><strong>還沒上傳</strong><span className="text-muted">先存在這台，連上網路會自動傳</span><button type="button" onClick={onRetry} className={act}>再試一次</button></div>
    );
  }
  if (state === 'conflict') {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-ink"><strong>這場比賽剛在別的裝置改過</strong><button type="button" onClick={() => onResolve(false)} className={act}>看最新的</button><button type="button" onClick={() => onResolve(true)} className={act}>用我的蓋過去</button></div>
    );
  }
  if (meet.dayPlanLocalOnly) return <span role="alert" className="text-sm text-ink"><strong>每天的安排目前只存在這台裝置</strong><span className="ml-2 text-muted">資料庫更新後才能同步給其他人</span></span>;
  return <span className="text-xs text-muted" role="status">{state === 'saving' ? '儲存中…' : state === 'saved' ? '已儲存' : ''}</span>;
}
