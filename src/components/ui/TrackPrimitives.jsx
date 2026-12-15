import React from 'react';
import { FONT_PRESETS } from '../../theme/fontPresets';

/**
 * 1. McMaster-Carr CAD 風格：極細單色 400m 標準跑道技術線稿（1.25px 描邊）
 */
export function TrackOvalCadMark({ className = 'w-14 h-7 text-track' }) {
  return (
    <svg viewBox="0 0 120 56" fill="none" aria-hidden="true" className={className}>
      <rect x="4" y="4" width="112" height="48" rx="24" stroke="currentColor" strokeWidth="1.25" />
      <rect
        x="10"
        y="10"
        width="100"
        height="36"
        rx="18"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeOpacity="0.65"
      />
      <rect x="16" y="16" width="88" height="24" rx="12" stroke="currentColor" strokeWidth="1.25" />
      <line x1="88" y1="4" x2="88" y2="16" stroke="#111110" strokeWidth="1.5" />
      <line
        x1="32"
        y1="40"
        x2="32"
        y2="52"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeDasharray="2 2"
      />
    </svg>
  );
}

/**
 * 1b. CAD 跳遠起跳板與沙坑刻度線稿（跳部專項視覺標記）
 */
export function JumpPitCadMark({ className = 'w-14 h-7 text-sand' }) {
  return (
    <svg viewBox="0 0 120 40" fill="none" aria-hidden="true" className={className}>
      <line x1="4" y1="20" x2="48" y2="20" stroke="currentColor" strokeWidth="1.25" />
      <rect x="48" y="12" width="4" height="16" fill="#111110" />
      <rect x="56" y="8" width="60" height="24" stroke="currentColor" strokeWidth="1.25" />
      <line x1="72" y1="8" x2="72" y2="14" stroke="currentColor" strokeWidth="0.9" />
      <line x1="88" y1="8" x2="88" y2="14" stroke="currentColor" strokeWidth="0.9" />
      <line x1="104" y1="8" x2="104" y2="14" stroke="currentColor" strokeWidth="0.9" />
    </svg>
  );
}

/**
 * 1c. CAD 短跑起跑器與起跑白線技術線稿（短跑／測驗視覺標記）
 */
export function StartingBlockCadMark({ className = 'w-14 h-7 text-track' }) {
  return (
    <svg viewBox="0 0 120 40" fill="none" aria-hidden="true" className={className}>
      <line x1="6" y1="32" x2="114" y2="32" stroke="#111110" strokeWidth="1.4" />
      <line x1="18" y1="29" x2="96" y2="29" stroke="currentColor" strokeWidth="1.2" />
      <polygon points="30,29 42,14 46,29" stroke="currentColor" strokeWidth="1.25" fill="none" />
      <polygon points="56,29 70,12 74,29" stroke="currentColor" strokeWidth="1.25" fill="none" />
      <line x1="98" y1="8" x2="98" y2="35" stroke="#111110" strokeWidth="1.5" strokeDasharray="2 2" />
    </svg>
  );
}

/**
 * 1d. CAD L 型競賽欄架與高度格線技術線稿（欄架／技術訓練標記）
 */
export function HurdleCadMark({ className = 'w-14 h-7 text-track' }) {
  return (
    <svg viewBox="0 0 120 40" fill="none" aria-hidden="true" className={className}>
      <line x1="8" y1="34" x2="112" y2="34" stroke="#111110" strokeWidth="1.1" strokeDasharray="3 2" />
      <path d="M 24 34 L 44 34 L 44 10 M 76 10 L 76 34 L 96 34" stroke="#111110" strokeWidth="1.35" />
      <rect x="38" y="8" width="44" height="5" stroke="currentColor" strokeWidth="1.3" />
      <line x1="48" y1="8" x2="45" y2="13" stroke="currentColor" strokeWidth="1.1" />
      <line x1="60" y1="8" x2="57" y2="13" stroke="currentColor" strokeWidth="1.1" />
      <line x1="72" y1="8" x2="69" y2="13" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
}

/**
 * 1e. CAD 終點計時碼錶與終點線旗標（賽事成績／PB 牆視覺標記）
 */
export function FinishTimerCadMark({ className = 'w-14 h-7 text-track' }) {
  return (
    <svg viewBox="0 0 120 40" fill="none" aria-hidden="true" className={className}>
      <circle cx="38" cy="22" r="13" stroke="#111110" strokeWidth="1.3" />
      <line x1="38" y1="6" x2="38" y2="9" stroke="#111110" strokeWidth="1.6" />
      <line x1="34" y1="6" x2="42" y2="6" stroke="#111110" strokeWidth="1.4" />
      <line x1="38" y1="22" x2="45" y2="15" stroke="currentColor" strokeWidth="1.4" />
      <line x1="66" y1="8" x2="66" y2="34" stroke="#111110" strokeWidth="1.4" />
      <rect x="66" y="9" width="38" height="14" stroke="currentColor" strokeWidth="1.2" />
      <line x1="78" y1="9" x2="78" y2="23" stroke="currentColor" strokeWidth="1" />
      <line x1="91" y1="9" x2="91" y2="23" stroke="currentColor" strokeWidth="1" />
      <line x1="66" y1="16" x2="104" y2="16" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/**
 * 1f. 8 道標準田徑跑道階梯起跑線橫幅（用於登入頁、PB 榮譽牆或大週期頁首）
 */
export function TrackEightLanesStrip({ caption = '', dark = false }) {
  const lanes = [1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <div
      className={`px-3.5 py-2 border-b ${
        dark ? 'bg-ink text-white border-white/15' : 'bg-track text-white border-ink'
      }`}
    >
      {caption && (
        <div className="flex items-center justify-between gap-2 text-[0.6875rem] font-bold opacity-90 mb-1">
          <span>{caption}</span>
        </div>
      )}
      <div className="grid grid-cols-8 border-t border-b border-white/45 divide-x divide-white/40 font-scoreboard text-[0.6875rem] font-bold">
        {lanes.map((ln) => (
          <div key={ln} className="relative h-4 flex items-center justify-between px-1.5">
            <span className="opacity-90">L{ln}</span>
            <span
              style={{ marginRight: `${(8 - ln) * 2}px` }}
              className="w-0.5 h-2.5 bg-white inline-block"
              title={`第 ${ln} 道起跑線`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 1g. 田徑選手號碼布徽章 (Chest Bib Number Badge)
 */
export function AthleteBibBadge({ code = 'MD', number = '01', dark = false }) {
  const cleanNum = String(number || '01').slice(0, 6);
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-scoreboard text-xs font-bold tracking-wider num-precision shrink-0 ${
        dark
          ? 'bg-white text-ink border border-white border-t-2 border-t-track'
          : 'athlete-bib text-ink'
      }`}
    >
      {code && <span className="font-mono text-[0.5625rem] text-track font-extrabold">{code}</span>}
      <span>{cleanNum}</span>
    </span>
  );
}

/**
 * 1h. 官方風速計標籤 (IAAF / World Athletics Wind Gauge Readout: ≤ +2.0 m/s 合規 vs > +2.0w 超風速)
 */
export function WindGaugeBadge({ wind }) {
  if (wind === null || wind === undefined || wind === '') return null;
  const val = Number(wind);
  if (!Number.isFinite(val)) return null;
  const formatted = `${val >= 0 ? '+' : ''}${val.toFixed(1)} m/s`;
  const illegal = val > 2.0;
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-mono text-[0.625rem] font-bold border num-precision ${
        illegal
          ? 'bg-sand-tint text-sand border-sand/45'
          : 'bg-paper text-ink border-line'
      }`}
      title={illegal ? '順風超過 +2.0 m/s（超風速輔助成績 w）' : '合規風速（≤ +2.0 m/s）'}
    >
      <span>WIND {formatted}</span>
      {illegal && <span className="text-track font-extrabold">(w)</span>}
    </span>
  );
}

/**
 * 2. 賽事公報式標頭 (NYT 襯線大標 + Stripe 導引網格 + 跑道磚紅道次線 + 專項 CAD 圖記)
 */
export function TrackMasthead({
  eyebrow,
  kicker,
  title,
  subtitle,
  metaRight,
  actions,
  rightSlot,
  mark = 'track',
}) {
  const eyebrowText = eyebrow || kicker || 'MINGDE TRACK & FIELD // 2026';
  const actionContent = actions || rightSlot;
  const renderMark = () => {
    if (mark === 'jump') return <JumpPitCadMark className="hidden sm:block w-14 h-7 text-sand shrink-0" />;
    if (mark === 'sprint') return <StartingBlockCadMark className="hidden sm:block w-14 h-7 text-track shrink-0" />;
    if (mark === 'hurdle') return <HurdleCadMark className="hidden sm:block w-14 h-7 text-track shrink-0" />;
    if (mark === 'trophy') return <FinishTimerCadMark className="hidden sm:block w-14 h-7 text-track shrink-0" />;
    return <TrackOvalCadMark className="hidden sm:block w-14 h-7 text-track shrink-0" />;
  };
  return (
    <header className="field-sheet track-guide-bg overflow-hidden">
      <div className="track-lane-bar" />
      <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {renderMark()}
          <div className="min-w-0">
            <div className="font-mono text-[0.625rem] font-bold tracking-[0.14em] uppercase text-muted">
              {eyebrowText}
            </div>
            <h1 className="font-editorial-title text-xl sm:text-2xl font-bold text-ink mt-0.5">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-muted mt-0.5 leading-relaxed">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {metaRight && (
            <div className="font-mono text-xs text-muted border-r border-line pr-3 num-precision">
              {metaRight}
            </div>
          )}
          {actionContent}
        </div>
      </div>
    </header>
  );
}

/**
 * 3. NYT 1px 實線指標條（取代 4 張浮動圓角白卡；單一指標一格，大數字採計分板窄體）
 */
export function EditorialStatStrip({ items = [] }) {
  const colorMap = {
    track: 'text-track',
    turf: 'text-turf',
    sand: 'text-sand',
    ink: 'text-ink',
  };

  return (
    <section className="field-sheet">
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-line">
        {items.map((item, idx) => (
          <div key={idx} className="px-4 py-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[0.6875rem] font-medium tracking-wider uppercase text-muted">
                {item.label}
              </span>
              {item.badge && (
                <span className="font-mono text-[0.625rem] font-bold px-1.5 py-0.5 border border-line bg-paper text-ink rounded-xs">
                  {item.badge}
                </span>
              )}
            </div>

            <div className="mt-1 flex items-baseline gap-1">
              <span
                className={`font-scoreboard text-3xl sm:text-4xl font-extrabold ${
                  colorMap[item.highlight] || 'text-ink'
                }`}
              >
                {item.value}
              </span>
              {item.unit && (
                <span className="font-mono text-xs font-medium text-muted">{item.unit}</span>
              )}
            </div>

            {item.sub && (
              <div className="mt-1 font-mono text-[0.6875rem] text-muted truncate num-precision">
                {item.sub}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * 4. 炭黑場邊計時條（僅局部使用高對比暗底＋琥珀金秒數，大太陽下直覺讀秒）
 */
export function SplitScoreboardBar({ athleteName, groupLabel, event, splits = [] }) {
  return (
    <div className="bg-ink text-white border-b-2 border-track px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="w-1.5 h-5 bg-track inline-block shrink-0" />
        <span className="font-editorial-title text-base sm:text-lg font-bold tracking-tight">
          {athleteName}
        </span>
        <span className="font-mono text-[0.6875rem] px-1.5 py-0.5 border border-white/25 text-white/85 rounded-xs">
          {groupLabel} · {event}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4 sm:gap-6 num-precision">
        {splits.map((sp, i) => (
          <div key={i} className="flex items-baseline gap-1.5">
            <span className="font-mono text-[0.625rem] uppercase tracking-wider text-white/60">
              {sp.label}
            </span>
            <span
              className={`font-scoreboard text-xl sm:text-2xl font-bold ${
                sp.accent ? 'text-split' : 'text-white'
              }`}
            >
              {sp.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 5. GOV.UK 風格單欄選手回報欄位（大字體、強對比、明確左紅線警示，零誤填）
 */
export function GovAccessibleField({ id, label, hint, error, children }) {
  return (
    <div
      className={`max-w-[540px] py-2 ${
        error ? 'border-l-4 border-track pl-3.5 bg-track-tint/60' : ''
      }`}
    >
      <label
        htmlFor={id}
        className="block text-base sm:text-[1.0625rem] font-bold text-ink leading-snug"
      >
        {label}
      </label>
      {hint && <p className="text-sm text-muted mt-0.5 leading-relaxed">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm font-bold text-track mt-1">
          注意：{error}
        </p>
      )}
      <div className="mt-2">{children}</div>
    </div>
  );
}

/**
 * 6. 教練後台字體切換器（放入 LayoutStudioDrawer 或 CoachWebSettingsPage）
 */
export function FontPresetSwitcher({ value = 'editorial', onChange }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-ink tracking-wide">
        介面字體排印方案（即時生效）
      </div>
      <div className="divide-y divide-line border border-line bg-surface rounded-xs">
        {FONT_PRESETS.map((preset) => {
          const active = value === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.id)}
              className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition ${
                active
                  ? 'bg-track-tint border-l-[3px] border-l-track'
                  : 'hover:bg-subtle/60 border-l-[3px] border-l-transparent'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-ink">{preset.name}</div>
                <div className="text-[0.6875rem] text-muted mt-0.5">{preset.subtitle}</div>
              </div>
              <span
                className={`font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs border shrink-0 ${
                  active
                    ? 'bg-track text-white border-track'
                    : 'bg-paper text-muted border-line'
                }`}
              >
                {preset.tag}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 7. 跳部專項微視覺：三級跳三段比例尺（Hop / Step / Jump 35-30-35%，Step < 28% 反紅；無實測誠實標示）
 */
export function TripleJumpRatioRuler({ pHop = null, pStep = null, pJump = null, measuredAt = null }) {
  const hasData = Number(pHop) > 0 && Number(pStep) > 0 && Number(pJump) > 0;
  if (!hasData) {
    return (
      <div className="field-sheet p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono font-bold text-ink uppercase tracking-wider">
          TRIPLE JUMP PHASE RULER // 黃金 35-30-35%
        </span>
        <span className="text-muted">
          尚未登錄實測（請至「測驗日批次登錄 → 跳部專項評估」輸入三段距離）
        </span>
      </div>
    );
  }
  const stepCollapse = Number(pStep) < 28;
  return (
    <div className="field-sheet p-3.5 space-y-2 num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem] font-mono">
        <span className="font-bold text-ink uppercase tracking-wider">
          TRIPLE JUMP PHASE RULER // 黃金 35-30-35%{measuredAt ? ` (${measuredAt})` : ''}
        </span>
        <span className={stepCollapse ? 'text-track font-bold' : 'text-turf font-bold'}>
          {stepCollapse ? 'STEP < 28% 塌陷紅旗' : '三段結構正常'}
        </span>
      </div>
      <div className="flex h-7 border border-ink overflow-hidden font-mono text-[0.6875rem] font-bold">
        <div
          style={{ width: `${Math.max(10, pHop)}%` }}
          className="bg-subtle text-ink flex items-center justify-center border-r border-ink/40"
        >
          HOP {pHop}%
        </div>
        <div
          style={{ width: `${Math.max(10, pStep)}%` }}
          className={`flex items-center justify-center border-r border-ink/40 ${
            stepCollapse ? 'bg-track text-white' : 'bg-sand-tint text-sand'
          }`}
        >
          STEP {pStep}%
        </div>
        <div
          style={{ width: `${Math.max(10, pJump)}%` }}
          className="bg-ink text-white flex items-center justify-center"
        >
          JUMP {pJump}%
        </div>
      </div>
    </div>
  );
}

/**
 * 8. 短跑專項微視覺：極速與課中衰退率（3.0% 停課紅線炭黑讀秒條；無實測誠實標示）
 */
export function SprintVelocityLossBar({
  mss = null,
  fly30Sec = null,
  vlPct = null,
  measuredAt = null,
  stopLinePct = 3.0,
}) {
  const hasVl = vlPct !== null && vlPct !== undefined && Number.isFinite(Number(vlPct));
  const pct = hasVl ? Math.max(0, Number(vlPct)) : 0;
  const stopHit = hasVl && pct >= stopLinePct;
  const fillWidth = hasVl ? Math.min(100, (pct / (stopLinePct * 1.5)) * 100) : 0;
  const stopMarkerLeft = Math.min(95, (stopLinePct / (stopLinePct * 1.5)) * 100);

  return (
    <div className="bg-ink text-white border border-ink p-3.5 space-y-2 num-precision rounded-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.6875rem]">
        <span className="text-white/70 uppercase tracking-wider">
          SPRINT VELOCITY LOSS GATE // 停課線 {stopLinePct.toFixed(1)}%
          {measuredAt ? ` (${measuredAt})` : ''}
        </span>
        <div className="flex items-center gap-3">
          {mss && (
            <span>
              MSS <strong className="font-scoreboard text-lg text-split">{Number(mss).toFixed(2)}</strong> m/s
            </span>
          )}
          {fly30Sec && (
            <span>
              30M FLY <strong className="font-scoreboard text-lg text-white">{fly30Sec}s</strong>
            </span>
          )}
          <span className={stopHit ? 'text-track font-bold' : 'text-white/80'}>
            {hasVl ? `VL ${pct.toFixed(1)}%${stopHit ? ' · STOP' : ''}` : 'VL 尚未登錄實測'}
          </span>
        </div>
      </div>
      <div className="relative h-2.5 bg-white/15 overflow-hidden">
        <div
          style={{ width: `${fillWidth}%` }}
          className={`h-full transition-all ${stopHit ? 'bg-track' : 'bg-split'}`}
        />
        <div
          style={{ left: `${stopMarkerLeft}%` }}
          className="absolute top-0 bottom-0 w-0.5 bg-track"
          title={`停課紅線 ${stopLinePct}%`}
        />
      </div>
    </div>
  );
}
