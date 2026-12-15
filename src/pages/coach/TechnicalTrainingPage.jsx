import React, { useEffect, useMemo, useState } from 'react';
import { Compass, Dumbbell, Footprints, Layers, Medal, Ruler, UserCheck } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { TrackMasthead } from '../../components/ui/TrackPrimitives';
import HurdleCalculatorPanel from '../../components/technical/HurdleCalculatorPanel';
import HighJumpCalculatorPanel from '../../components/technical/HighJumpCalculatorPanel';
import LongJumpCalculatorPanel from '../../components/technical/LongJumpCalculatorPanel';
import RmConversionTableTab from '../../features/technical/RmConversionTableTab';
import { LIFT_DEFINITIONS } from '../../features/technical/rmTableModel';
import { fmtSpeedWithUnit } from '../../engine/core/baselineStatus';
import CombinedEventsPanel from '../../features/combined/CombinedEventsPanel';

const TECH_TABS = [
  {
    id: 'hurdle',
    label: '欄架高度與欄間距',
    en: 'HURDLES',
    desc: '5 格精確高度換算 · 110m 欄 9.14m · 96% / 94% 速度步幅查表',
    icon: Layers,
    mark: 'track',
  },
  {
    id: 'highJump',
    label: '跳高弧線助跑',
    en: 'HIGH JUMP',
    desc: '4/6/8/10 步 J 型弧線 · Radius / Out / Back · 起跳偏移與失誤檢核',
    icon: Compass,
    mark: 'jump',
  },
  {
    id: 'longJump',
    label: '跳遠／三級跳 18 步',
    en: 'LONG / TRIPLE JUMP',
    desc: '10 組 18 步累積尺規 · MARK / COACHES CHECK · Fly 10m 速度潛力與步頻推估',
    icon: Footprints,
    mark: 'jump',
  },
  {
    id: 'rm_table',
    label: '1RM 與次數換算',
    en: '1RM & LOAD TABLE',
    desc: 'Wathen 青少年安全估算 · 奧舉防呆 · 50–100% 槓片進位與單邊掛片查表',
    icon: Dumbbell,
    mark: 'track',
  },
  {
    id: 'combined',
    label: '全能計分換算',
    en: 'COMBINED EVENTS',
    desc: '國男／國女五項 · 高女七項 · 高男十項 · 國際田總計分 · 目標反推與換算表',
    icon: Medal,
    mark: 'track',
  },
];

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

  const [activeTab, setActiveTab] = useState(() => inferDefaultTabForAthlete(currentAthlete));

  // 切換選手時依主項／組別自動導引至最合適的技術計算分頁
  useEffect(() => {
    if (!currentAthlete?.id) return;
    setActiveTab(inferDefaultTabForAthlete(currentAthlete));
  }, [currentAthlete?.id]);

  const groupMap = useMemo(
    () => new Map((trainingGroups || []).map((g) => [g.id, g.short_name || g.name])),
    [trainingGroups]
  );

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
    await handleInlineUpdateAthlete(nextAthlete);
    const domainLabel =
      domainKey === 'hurdle'
        ? '欄架設定'
        : domainKey === 'highJump'
          ? '跳高弧線標記'
          : '跳遠 18 步標記';
    showToast(`已儲存 ${currentAthlete.name} 的${domainLabel}，選手手機首頁已同步更新`);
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
    await handleInlineUpdateAthlete({ ...currentAthlete, specialtyMetrics: nextSpec });
    showToast(`已更新 ${currentAthlete.name} 的 ${def?.label || liftKey} 1RM = ${kgVal} kg`);
  };

  const activeTabMeta = TECH_TABS.find((t) => t.id === activeTab) || TECH_TABS[0];

  return (
    <div className="space-y-4">
      {/* 賽事公報式標頭 + 選手快速綁定切換器 */}
      <TrackMasthead
        kicker="技術分析 · 欄架 · 跳高 · 跳遠 · 全能"
        title="技術分析"
        subtitle="欄架高度與欄間距、跳高弧線、跳遠 18 步尺規、1RM 換算與全能計分；可連動選手 MSS 實測並把場邊標記同步到選手手機首頁。"
        mark={activeTabMeta.mark}
        metaRight={
          currentAthlete
            ? `MSS ${fmtSpeedWithUnit(currentMetrics?.mss, currentMetrics?.pendingLabel)} · Fly10 ≈ ${
                currentMetrics?.mss > 4 ? `${(10 / currentMetrics.mss).toFixed(2)}s` : '--'
              }`
            : undefined
        }
        rightSlot={
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
              <UserCheck className="w-3.5 h-3.5 text-track shrink-0" />
              <span className="hidden sm:inline">套用選手：</span>
              <select
                value={currentAthlete?.id || ''}
                onChange={(e) => setSelectedAthleteId(e.target.value)}
                className="h-9 px-2.5 rounded-xs border border-line bg-surface text-xs font-bold text-ink outline-none focus:border-track max-w-[220px]"
              >
                {(athletes || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}（{groupMap.get(a.groupId) || '隊員'} · {a.mainEvent || '田徑'}）
                  </option>
                ))}
              </select>
            </label>
          </div>
        }
      />

      {/* 目前選手已儲存之場邊標記摘要條（有紀錄才顯示，方便教練一眼檢視） */}
      {currentAthlete && (savedMarks.hurdle || savedMarks.highJump || savedMarks.longJump) && (
        <section className="field-sheet px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs num-precision">
          <div className="inline-flex items-center gap-1.5 font-mono text-[0.625rem] font-bold uppercase tracking-widest text-track">
            <Ruler className="w-3.5 h-3.5" />
            <span>{currentAthlete.name} 已同步至手機的專屬標記</span>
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
              跳高：{savedMarks.highJump.steps}步 · R={savedMarks.highJump.radius}m / Out={savedMarks.highJump.out}m /
              Back={Number(savedMarks.highJump.back).toFixed(2)}m
            </button>
          )}
          {savedMarks.longJump && (
            <button
              type="button"
              onClick={() => setActiveTab('longJump')}
              className="font-mono text-[0.6875rem] text-ink hover:text-track underline-offset-2 hover:underline"
            >
              跳遠 18 步：全長 {Number(savedMarks.longJump.fullDistance).toFixed(2)}m · MARK{' '}
              {Number(savedMarks.longJump.markDistanceFromStart).toFixed(2)}m · CHECK{' '}
              {Number(savedMarks.longJump.coachesCheckFromBoard).toFixed(2)}m
            </button>
          )}
        </section>
      )}

      {/* 四大專項技術與重訓分頁切換列（Track Editorial 1px 實線結構） */}
      <div className="field-sheet grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-line overflow-hidden">
        {TECH_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-left transition flex items-start gap-3 ${
                active
                  ? 'bg-ink text-white'
                  : 'bg-surface hover:bg-subtle text-ink'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xs flex items-center justify-center shrink-0 mt-0.5 ${
                  active ? 'bg-track text-white' : 'bg-paper border border-line text-track'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div
                  className={`font-mono text-[0.625rem] font-bold tracking-widest uppercase ${
                    active ? 'text-split' : 'text-muted'
                  }`}
                >
                  {tab.en}
                </div>
                <div className="text-sm font-bold leading-snug mt-0.5">{tab.label}</div>
                <div
                  className={`text-[0.6875rem] mt-0.5 leading-snug ${
                    active ? 'text-white/70' : 'text-muted'
                  }`}
                >
                  {tab.desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 主計算面板 */}
      {activeTab === 'hurdle' && (
        <HurdleCalculatorPanel
          athlete={currentAthlete}
          onSaveTechMark={handleSaveTechMark}
          showToast={showToast}
        />
      )}

      {activeTab === 'highJump' && (
        <HighJumpCalculatorPanel
          athlete={currentAthlete}
          onSaveTechMark={handleSaveTechMark}
          showToast={showToast}
        />
      )}

      {activeTab === 'longJump' && (
        <LongJumpCalculatorPanel
          athlete={currentAthlete}
          athleteMss={currentMetrics?.mss}
          onSaveTechMark={handleSaveTechMark}
          showToast={showToast}
        />
      )}

      {activeTab === 'combined' && <CombinedEventsPanel athlete={currentAthlete} showToast={showToast} />}

      {activeTab === 'rm_table' && (
        <RmConversionTableTab
          currentAthlete={currentAthlete}
          onSaveBenchmark={handleSaveBenchmark}
        />
      )}
    </div>
  );
}
