import { useState } from 'react';
import { ChevronDown, Layers } from 'lucide-react';
import { PHASES, PROFILE_IDS, PROFILE_LABELS, QUALITIES, QUALITY_IDS } from '../../engine/core/periodization/periodRules';
import { defaultWeights, weightsOf } from '../../engine/core/periodization/periodSettings';
import { waveText } from '../../engine/core/periodization/periodContext';
import { profileToBlockGroupId, resolveCustomBlockForWeek } from '../periodization/customPeriodBlocks';
import PeriodBlockManagerModal from '../periodization/PeriodBlockManagerModal';
import SlotEditor from '../periodization/SlotEditor';
import WeightEditor from '../periodization/WeightEditor';
import WeightTableModal from '../periodization/WeightTableModal';
import SeasonMacrocycleBanner from '../../components/weekly/SeasonMacrocycleBanner';
import RaceDoseCard from './RaceDoseCard';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const field = 'mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink';

function Fold({ title, summary, open, onToggle, children }) {
  return (
    <section className="rounded-xs border border-line">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left">
        <span className="min-w-0"><span className="block font-bold text-ink">{title}</span><span className="text-muted">{summary}</span></span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-2 border-t border-line p-3">{children}</div>}
    </section>
  );
}

function MeetForm({ onAdd }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  return (
    <div className="space-y-2 rounded-xs border border-sand/40 bg-sand-tint p-3">
      <p className="font-bold text-ink">下一場主要比賽是哪天？</p>
      <p className="text-muted">填了會自動倒推階段，賽前自動減量。</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="font-bold text-muted">日期<input type="date" aria-label="比賽日期" value={date} onChange={(e) => setDate(e.target.value)} className={`${field} block min-w-0 appearance-none font-mono`} /></label>
        <label className="font-bold text-muted">名稱<input type="text" aria-label="比賽名稱" value={name} onChange={(e) => setName(e.target.value)} placeholder="可不填" className={field} /></label>
      </div>
      <button type="button" disabled={!date} onClick={() => onAdd({ name: name.trim() || '主要比賽', date })} className="min-h-11 w-full rounded-xs bg-ink font-bold text-white disabled:opacity-40">{date ? '加入這場比賽' : '先選日期'}</button>
    </div>
  );
}

/** 這週的階段、比重、時段 */
export default function PeriodPanel({ planner, weekStart, competitions, onSelectWeek, onGoSettings, onSaveSettings, onAddMeet, onKeepProfile, showToast }) {
  const { settings, season, customBlock, periodDivergence, scopedCompetitions, checkedAthleteIds, weekMeets, stopPractice, profile, phase, weekInPhase, weights, chosen, env, exam, history, others, setPeriod, basic } = planner;
  const [fold, setFold] = useState('');
  const [tableOpen, setTableOpen] = useState(false);
  const [blocksModalOpen, setBlocksModalOpen] = useState(false);
  const toggle = (id) => setFold((v) => (v === id ? '' : id));
  const saved = weightsOf(settings, profile, phase);
  const phaseLabel = PHASES.find((p) => p.id === phase).label;
  const save = (patch, text) => {
    onSaveSettings({ ...settings, ...patch });
    showToast?.(text);
  };
  const meet = season.meet;
  const why = customBlock
    ? `自己排的：${customBlock.label}（${customBlock.progressText}）`
    : !meet
      ? '還沒填比賽，先沿用上週的階段。'
      : season.afterMeet
        ? season.isDualPeakBridge
          ? '剛比完大賽先恢復 1 週，下週直接接續專項訓練（不退回基礎期）。'
          : '剛比完賽，這週先恢復。'
        : season.weeksToMeet === 0
          ? `本週比賽：${meet.name}`
          : `距離「${meet.name}」${season.weeksToMeet} 週。`;
  const blockGroupId = profileToBlockGroupId(profile);
  const customResolver =
    settings.phaseMode === 'custom'
      ? (wkIso) =>
          resolveCustomBlockForWeek(wkIso, settings.customBlocks, {
            groupId: blockGroupId,
            athleteIds: checkedAthleteIds,
          })
      : null;

  return (
    <div className="space-y-3 text-xs">
      {!meet && !customBlock && <MeetForm onAdd={onAddMeet} />}

      {/* 自訂週期區塊入口列 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-line bg-paper px-3 py-2">
        <div className="min-w-0">
          <div className="font-bold text-ink">
            {customBlock
              ? `自己排的：${customBlock.label} · ${customBlock.progressText}`
              : settings.phaseMode === 'custom'
                ? '自己排的階段沒有包含這一週'
                : '照比賽日期自動排'}
          </div>
          <div className="text-[0.6875rem] text-muted">
            {customBlock
              ? `這週練平常的 ${Math.round(customBlock.waveMultiplier * 100)}%`
              : '已經練了幾週，或有兩場大比賽，可以自己排'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setBlocksModalOpen(true)}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xs border border-ink bg-surface px-2.5 font-bold text-ink hover:bg-subtle"
        >
          <Layers className="h-3.5 w-3.5 text-track" />
          自己排
        </button>
      </div>

      {periodDivergence?.hasDivergence && (
        <div className="rounded-xs border border-track/45 bg-track-tint px-3 py-2 leading-relaxed text-ink">
          <strong className="text-track">勾選的人要比的比賽不一樣：</strong>
          {periodDivergence.groups
            .map((g) => `${g.label}（${g.names.slice(0, 3).join('、')}${g.names.length > 3 ? ` 等${g.names.length}人` : ''}）`)
            .join('；')}
          。分開排，減量的時間才對得上。
        </div>
      )}

      {weekMeets?.secondaryBMeets?.length > 0 && (
        <div className="rounded-xs border border-sand/50 bg-sand-tint px-3 py-2 leading-relaxed text-ink">
          <strong className="text-sand">這週有 B 級比賽：</strong>
          {weekMeets.secondaryBMeets.map((m) => `${m.name} (${m.dateIso.slice(5)})`).join('、')}。前 2–3 天不排高強度和最重的重訓。
        </div>
      )}

      <RaceDoseCard planner={planner} />

      {stopPractice?.events?.length > 0 && (
        <div className="rounded-xs border border-line bg-subtle px-3 py-2 leading-relaxed text-ink">
          <strong>這週有停練：</strong>
          {stopPractice.events.map((e) => e.title || '停練日').join('、')}，那幾個時段不排課。
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-bold text-ink">階段 <span className="font-normal text-muted">{why}</span></h3>
        <div className="grid grid-cols-3 gap-1.5">
          {PHASES.map((p) => (
            <button key={p.id} type="button" aria-pressed={phase === p.id} onClick={() => setPeriod({ phase: p.id, weights: undefined, weekInPhase: undefined })} className={`min-h-11 rounded-xs border px-1 font-bold ${phase === p.id ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}>{p.label}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="font-bold text-muted">以哪個項目為主
            <select value={profile} onChange={(e) => setPeriod({ profile: e.target.value, weights: undefined })} className={field}>
              {PROFILE_IDS.map((id) => <option key={id} value={id}>{PROFILE_LABELS[id]}</option>)}
            </select>
          </label>
          <label className="font-bold text-muted">這個階段第幾週
            <select value={weekInPhase} onChange={(e) => setPeriod({ weekInPhase: Number(e.target.value) })} className={field}>
              {Array.from({ length: Math.max(12, weekInPhase) }, (_, i) => <option key={i} value={i + 1}>{waveText(i + 1)}</option>)}
            </select>
          </label>
        </div>
        <p className="text-ink">本週量 {Math.round(env.wave * 100)}%{exam ? `，遇到${exam.label || '考試週'}自動降到七成` : ''}。</p>
        {others.some((o) => o.names.length) && (
          <div className="rounded-xs border border-sand/40 bg-sand-tint p-2.5 leading-relaxed text-ink">
            還勾了 {others.filter((o) => o.names.length).map((o) => `${PROFILE_LABELS[o.id]} ${o.names.length} 人`).join('、')}，練的重點不同。
            <button type="button" onClick={onKeepProfile} className="mt-1.5 block min-h-10 w-full rounded-xs border border-sand/50 bg-surface font-bold text-sand">這份只留 {PROFILE_LABELS[profile]}，其他人另外排</button>
          </div>
        )}
        {history.result.n >= 3 && (
          <p className="leading-relaxed text-ink">上週回報 {history.result.n} 筆{history.result.completion !== null ? `，平均完成 ${Math.round(history.result.completion)}%` : ''}{history.result.rpeGap !== null ? `，強度比預期${history.result.rpeGap >= 0 ? '高' : '低'} ${Math.abs(history.result.rpeGap).toFixed(1)}` : ''}。{history.hold ? '這週先不加量。' : '可以照計畫走。'}</p>
        )}
      </div>

      <Fold title="訓練比重" summary={QUALITY_IDS.filter((q) => weights[q] > 0).map((q) => `${QUALITIES[q].label} ${weights[q]}`).join('、')} open={fold === 'weights'} onToggle={() => toggle('weights')}>
        <p className="text-muted">調一項，其他會自動補到 100%。按鎖頭可以固定某一項。</p>
        <WeightEditor weights={weights} onChange={(next) => setPeriod({ weights: next })} />
        <div className="flex flex-wrap gap-2 pt-1">
          {!same(weights, saved) && (
            <>
              <button type="button" onClick={() => save({ weights: { ...settings.weights, [profile]: { ...settings.weights[profile], [phase]: weights } } }, `已存成 ${PROFILE_LABELS[profile]}${phaseLabel}的預設比重`)} className="min-h-10 rounded-xs border border-track/40 bg-track-tint px-3 font-bold text-track">存成預設比重</button>
              <button type="button" onClick={() => setPeriod({ weights: undefined })} className="min-h-10 px-2 font-bold text-muted">還原</button>
            </>
          )}
          {same(weights, saved) && !same(saved, defaultWeights(profile, phase)) && <span className="self-center text-muted">使用你存的比重</span>}
          <button type="button" onClick={() => setTableOpen(true)} className="min-h-10 rounded-xs border border-line bg-surface px-3 font-bold text-ink">看各項目的比重表</button>
        </div>
      </Fold>

      <Fold title="練習時段" summary={`一週 ${new Set(chosen.map((s) => s.day)).size} 天、${chosen.length} 練，高強度課最多 ${env.keyCap} 堂`} open={fold === 'slots'} onToggle={() => toggle('slots')}>
        <SlotEditor slots={chosen} onChange={(slots) => setPeriod({ slots })} />
        {!same(chosen, settings.slots) && (
          <div className="flex gap-2">
            <button type="button" onClick={() => save({ slots: chosen }, '已存成預設時段')} className="min-h-10 rounded-xs border border-track/40 bg-track-tint px-3 font-bold text-track">存成預設時段</button>
            <button type="button" onClick={() => setPeriod({ slots: undefined })} className="min-h-10 px-2 font-bold text-muted">還原</button>
          </div>
        )}
        <label className="flex items-center justify-between gap-2 font-bold text-muted">高強度課一週最多
          <select value={env.keyCap} onChange={(e) => { setPeriod({ keyCap: undefined }); onSaveSettings({ ...settings, keyCap: Number(e.target.value) }); }} className="h-10 rounded-xs border border-line bg-surface px-2 font-bold text-ink">
            {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} 堂</option>)}
          </select>
        </label>
      </Fold>

      <label className="flex items-center justify-between gap-2 rounded-xs border border-line px-3 py-2 font-bold text-ink">
        <span>重訓動作<span className="block font-normal text-muted">{basic ? '初學：自重、啞鈴、壺鈴，每組 8 下以上' : '有基礎：含上搏、硬舉與 %1RM'}</span></span>
        <select aria-label="重訓動作程度" value={settings.strengthLevel} onChange={(e) => save({ strengthLevel: e.target.value }, '已更新重訓程度')} className="h-10 shrink-0 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink">
          <option value="auto">依年級</option><option value="basic">初學</option><option value="trained">有基礎</option>
        </select>
      </label>

      <Fold title="整季行程" summary={customBlock ? `${customBlock.label} · ${customBlock.progressText}` : meet ? `${meet.name} ${meet.date}` : '看 16 週的階段安排'} open={fold === 'season'} onToggle={() => toggle('season')}>
        <SeasonMacrocycleBanner weekStart={weekStart} competitions={scopedCompetitions || competitions} resolveCustomBlock={customResolver} onSelectWeekStart={onSelectWeek} onGoSettings={onGoSettings} />
      </Fold>
      {tableOpen && <WeightTableModal settings={settings} initialProfile={profile} onClose={() => setTableOpen(false)} onSave={(next) => { setPeriod({ weights: undefined }); save({ weights: next }, '已儲存比重表'); setTableOpen(false); }} />}
      {blocksModalOpen && (
        <PeriodBlockManagerModal
          settings={settings}
          weekStart={weekStart}
          competitions={competitions}
          defaultGroupId={blockGroupId}
          onClose={() => setBlocksModalOpen(false)}
          onSave={(patch) => {
            setPeriod({ phase: undefined, weekInPhase: undefined });
            save(patch, patch.phaseMode === 'custom' ? '改用你自己排的階段' : '改成照比賽日期自動排');
            setBlocksModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
