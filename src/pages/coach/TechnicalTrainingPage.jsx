import React, { useEffect, useState } from 'react';
import { useArrival } from '../../hooks/useArrival';
import { useApp } from '../../contexts/AppContext';
import TextTabs from '../../components/common/TextTabs';
import { useFocusAthlete } from '../../features/team-first/useFocusAthlete';
import HurdleCalculatorPanel from '../../components/technical/HurdleCalculatorPanel';
import HighJumpCalculatorPanel from '../../components/technical/HighJumpCalculatorPanel';
import LongJumpCalculatorPanel from '../../components/technical/LongJumpCalculatorPanel';
import RmConversionTableTab from '../../features/technical/RmConversionTableTab';
import { LIFT_DEFINITIONS } from '../../domain/workouts/rmTableModel';
import { highJumpMarkText } from '../../engine/highJumpApproach';
import CombinedEventsPanel from '../../features/combined/CombinedEventsPanel';

const TECH_TABS = [{ id: 'hurdle', label: '欄架' }, { id: 'highJump', label: '跳高' }, { id: 'longJump', label: '跳遠和三級跳' }, { id: 'rm_table', label: '重訓' }, { id: 'combined', label: '全能' }];

function inferDefaultTabForAthlete(athlete) {
  if (!athlete) return 'hurdle';
  const evt = String(athlete.mainEvent || '').toLowerCase();
  const group = String(athlete.groupId || '').toLowerCase();
  if (evt.includes('跳高') || evt.includes('hj') || evt.includes('high')) return 'highJump';
  if (
    evt.includes('跳遠') ||
    evt.includes('三級') ||
    evt.includes('lj') ||
    evt.includes('tj') ||
    evt.includes('jump') ||
    group === 'jumps'
  ) {
    return 'longJump';
  }
  if (evt.includes('欄') || evt.includes('h') || evt.includes('hurdle') || group === 'sprint') {
    return 'hurdle';
  }
  return 'hurdle';
}

export default function TechnicalTrainingPage() {
  const {
    athletes,
    trainingGroups,
    currentAthlete,
    currentMetrics,
    setSelectedAthleteId,
    handleInlineUpdateAthlete,
    showToast,
  } = useApp();

  // 從別頁帶著 who 進來就看那一位；在這裡換人，網址也跟著換，回去時才不會又變成上一位
  const focus = useFocusAthlete();
  const pick = (id) => (focus.athlete ? focus.switchAthlete(id) : setSelectedAthleteId(id));
  const [activeTab, setActiveTab] = useState(() => inferDefaultTabForAthlete(currentAthlete));

  // 換人就打開他主項的那一頁；正在看重訓或全能時留在原地
  useEffect(() => {
    if (!currentAthlete?.id) return;
    setActiveTab((tab) => (['rm_table', 'combined'].includes(tab) ? tab : inferDefaultTabForAthlete(currentAthlete)));
  }, [currentAthlete?.id]);

  useArrival('technical', (job) => setActiveTab(job.tab));

  const savedMarks = currentAthlete?.specialtyMetrics?.techMarks || {};

  const handleSaveTechMark = async (domainKey, payload) => {
    if (!currentAthlete) return;
    const prevSpec = currentAthlete.specialtyMetrics || {};
    const prevMarks = prevSpec.techMarks || {};
    const nextAthlete = {
      ...currentAthlete,
      specialtyMetrics: {
        ...prevSpec,
        techMarks: {
          ...prevMarks,
          [domainKey]: payload,
        },
      },
    };
    if ((await handleInlineUpdateAthlete(nextAthlete)) === false) return;
    const domainLabel =
      domainKey === 'hurdle'
        ? '欄架設定'
        : domainKey === 'highJump'
          ? '跳高弧線標記'
          : '跳遠 18 步標記';
    showToast(`已儲存 ${currentAthlete.name} 的${domainLabel}，選手手機看得到`);
  };

  const handleSaveBenchmark = async (liftKey, kgVal) => {
    if (!currentAthlete || !(Number(kgVal) > 0)) return;
    const def = LIFT_DEFINITIONS.find((l) => l.key === liftKey);
    const prevSpec = currentAthlete.specialtyMetrics || {};
    const prevBench = prevSpec.benchmarks || {};
    const nextSpec = {
      ...prevSpec,
      benchmarks: { ...prevBench, [liftKey]: Number(kgVal) },
    };
    if (def?.legacyKey) nextSpec[def.legacyKey] = Number(kgVal);
    if ((await handleInlineUpdateAthlete({ ...currentAthlete, specialtyMetrics: nextSpec })) === false) return;
    showToast(`已更新 ${currentAthlete.name} 的 ${def?.label || liftKey} 1RM = ${kgVal} kg`);
  };


  return (
    <div className="space-y-4">
      <TextTabs label="技術分析" items={TECH_TABS} value={activeTab} onChange={setActiveTab}>
        <select data-guide="who" aria-label="哪一位選手" value={currentAthlete?.id || ''} onChange={(e) => pick(e.target.value)} className="h-11 max-w-[16rem] rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink">
          {trainingGroups.map((g) => {
            const own = athletes.filter((a) => (a.groupId || 'distance') === g.id);
            return own.length ? <optgroup key={g.id} label={g.name}>{own.map((a) => <option key={a.id} value={a.id}>{a.name}　{a.mainEvent}</option>)}</optgroup> : null;
          })}
        </select>
      </TextTabs>

      {/* 目前選手已儲存之場邊標記摘要條（有紀錄才顯示，方便教練一眼檢視） */}
      {currentAthlete && (savedMarks.hurdle || savedMarks.highJump || savedMarks.longJump) && (
        <section className="field-sheet px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs num-precision">
          <div className="inline-flex items-center gap-1.5 font-mono text-[0.625rem] font-bold text-track">
            <span>{currentAthlete.name}手機上看得到的</span>
          </div>
          {savedMarks.hurdle && (
            <button
              type="button"
              onClick={() => setActiveTab('hurdle')}
              className="font-mono text-[0.6875rem] text-ink hover:text-track underline-offset-2 hover:underline"
            >
              欄架：第 {savedMarks.hurdle.heightLevel} 格 ({savedMarks.hurdle.heightCm}cm) ·{' '}
              {savedMarks.hurdle.spacingMeters ? `${Number(savedMarks.hurdle.spacingMeters).toFixed(2)}m` : '待設定'}
            </button>
          )}
          {savedMarks.highJump && (
            <button
              type="button"
              onClick={() => setActiveTab('highJump')}
              className="font-mono text-[0.6875rem] text-ink hover:text-track underline-offset-2 hover:underline"
            >
              跳高：{highJumpMarkText(savedMarks.highJump)}
            </button>
          )}
          {savedMarks.longJump && (
            <button
              type="button"
              onClick={() => setActiveTab('longJump')}
              className="font-mono text-[0.6875rem] text-ink hover:text-track underline-offset-2 hover:underline"
            >
              跳遠 18 步：全長 {Number(savedMarks.longJump.fullDistance).toFixed(2)}m，標記{' '}
              {Number(savedMarks.longJump.markDistanceFromStart).toFixed(2)}m，最後 4 步{' '}
              {Number(savedMarks.longJump.coachesCheckFromBoard).toFixed(2)}m
            </button>
          )}
        </section>
      )}

      {/* 主計算面板 */}
      {activeTab === 'hurdle' && (
        <HurdleCalculatorPanel
          key={currentAthlete?.id || 'none'}
          athlete={currentAthlete}
          onSaveTechMark={handleSaveTechMark}
          showToast={showToast}
        />
      )}

      {activeTab === 'highJump' && (
        <HighJumpCalculatorPanel
          athlete={currentAthlete}
          athletes={athletes}
          onSelectAthlete={pick}
          onSaveTechMark={handleSaveTechMark}
          showToast={showToast}
        />
      )}

      {activeTab === 'longJump' && (
        <LongJumpCalculatorPanel
          key={currentAthlete?.id || 'none'}
          athlete={currentAthlete}
          athleteMss={currentMetrics?.mss}
          onSaveTechMark={handleSaveTechMark}
          showToast={showToast}
        />
      )}

      {activeTab === 'combined' && <CombinedEventsPanel athlete={currentAthlete} onSelectAthlete={pick} showToast={showToast} />}

      {activeTab === 'rm_table' && (
        <RmConversionTableTab
          currentAthlete={currentAthlete}
          onSaveBenchmark={handleSaveBenchmark}
        />
      )}
    </div>
  );
}
