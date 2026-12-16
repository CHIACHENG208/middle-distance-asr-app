/** 週課表上的配速摘要：短跑看單趟與速度，中長跑看 200m／400m */
export default function PaceSummary({ seg, large = false }) {
  if (!seg) return null;
  const strong = large ? 'font-scoreboard text-base font-extrabold text-track' : 'font-bold text-track';
  if (seg.sprintView) {
    return (
      <div className="font-mono text-muted num-precision">
        <div>單趟 {seg.unitVal}m <strong className={strong}>{seg.repTarget}</strong></div>
        <div>{seg.speedMsText}</div>
      </div>
    );
  }
  return null;
}
