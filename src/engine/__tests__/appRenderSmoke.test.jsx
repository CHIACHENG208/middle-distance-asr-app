import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../../App';
import { AppProvider } from '../../contexts/AppContext';
import LoginPage from '../../pages/LoginPage';
import CoachLayout from '../../layouts/CoachLayout';
import AthleteLayout from '../../layouts/AthleteLayout';
import TeamOverviewPage from '../../pages/coach/TeamOverviewPage';
import WorkoutManagerPage from '../../pages/coach/WorkoutManagerPage';
import BatchTestingPage from '../../pages/coach/BatchTestingPage';
import TechnicalTrainingPage from '../../pages/coach/TechnicalTrainingPage';
import CompetitionResultsPage from '../../pages/coach/CompetitionResultsPage';
import CoachWebSettingsPage from '../../pages/coach/CoachWebSettingsPage';
import CoachCalendarPage from '../../pages/coach/CoachCalendarPage';
import StaffManagementPanel from '../../pages/coach/StaffManagementPanel';
import LegalPage from '../../pages/LegalPage';
import ConsentStatusModal from '../../components/ConsentStatusModal';
import HurdleCalculatorPanel from '../../components/technical/HurdleCalculatorPanel';
import HighJumpCalculatorPanel from '../../components/technical/HighJumpCalculatorPanel';
import LongJumpCalculatorPanel from '../../components/technical/LongJumpCalculatorPanel';
import SeasonMacrocycleBanner from '../../components/weekly/SeasonMacrocycleBanner';
import RaceDayWarmupCard from '../../components/athlete/RaceDayWarmupCard';
import AthleteTodayPage from '../../pages/athlete/AthleteTodayPage';
import AthleteQuickCheckinPage from '../../pages/athlete/AthleteQuickCheckinPage';
import AthleteWeeklyPlanPage from '../../pages/athlete/AthleteWeeklyPlanPage';
import AthleteRacePage from '../../pages/athlete/AthleteRacePage';
import AthleteTeamBestsPage from '../../pages/athlete/AthleteTeamBestsPage';
import WeeklyPlannerPage from '../../components/WeeklyPlannerPage';
import AnalyticsPage from '../../components/AnalyticsPage';
import MetricsDashboard from '../../components/MetricsDashboard';
import MetricsGlossary from '../../components/MetricsGlossary';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { DEFAULT_TRAINING_GROUPS } from '../../data/defaultGroups';
import { buildWeeklyTemplate } from '../../data/defaultWeeklyPlan';
import { computeAthleteMetrics } from '../physiology';

// Provide minimal browser globals for SSR smoke testing
if (typeof globalThis.window === 'undefined') {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.window = {
    localStorage: globalThis.localStorage,
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { pathname: '/', href: 'https://chiachengtrainingplan.netlify.app/' },
    navigator: { userAgent: 'Mozilla/5.0', onLine: true },
  };
  globalThis.document = {
    title: '',
    documentElement: {
      setAttribute: () => {},
      classList: { toggle: () => {} },
    },
  };
}

describe('全站頁面 SSR Render Smoke Test（捕捉白屏／ReferenceError／Runtime Crash）', () => {
  it('1. 渲染 LoginPage 與 AppProvider 零拋錯', () => {
    const html = renderToString(
      <AppProvider>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(html.length).toBeGreaterThan(200);
  });

  it('2. 渲染教練端 8 大核心頁面與佈局零拋錯', () => {
    const pages = [
      ['CoachLayout', <CoachLayout />],
      ['TeamOverviewPage', <TeamOverviewPage />],
      ['CoachCalendarPage', <CoachCalendarPage />],
      ['WorkoutManagerPage', <WorkoutManagerPage />],
      ['BatchTestingPage', <BatchTestingPage />],
      ['TechnicalTrainingPage', <TechnicalTrainingPage />],
      ['CompetitionResultsPage', <CompetitionResultsPage />],
      ['CoachWebSettingsPage', <CoachWebSettingsPage />],
    ];
    for (const [name, el] of pages) {
      const html = renderToString(
        <AppProvider>
          <MemoryRouter initialEntries={['/coach/overview']}>{el}</MemoryRouter>
        </AppProvider>
      );
      expect(html.length, `${name} rendered empty`).toBeGreaterThan(100);
    }
  });

  it('3. 渲染選手端 4 大核心頁面與佈局零拋錯', () => {
    const pages = [
      ['AthleteLayout', <AthleteLayout />],
      ['AthleteTodayPage', <AthleteTodayPage />],
      ['AthleteQuickCheckinPage', <AthleteQuickCheckinPage />],
      ['AthleteWeeklyPlanPage', <AthleteWeeklyPlanPage />],
      ['AthleteRacePage', <AthleteRacePage />],
      ['AthleteTeamBestsPage', <AthleteTeamBestsPage />],
    ];
    for (const [name, el] of pages) {
      const html = renderToString(
        <AppProvider>
          <MemoryRouter initialEntries={['/athlete/today']}>{el}</MemoryRouter>
        </AppProvider>
      );
      expect(html.length, `${name} rendered empty`).toBeGreaterThan(100);
    }
  });

  it('4. 渲染週課表、訓練分析、生理監控與指標手冊零拋錯', () => {
    const ath = DEFAULT_ATHLETES[0];
    const plan = buildWeeklyTemplate('SPP');
    const htmlWeekly = renderToString(
      <MemoryRouter>
        <WeeklyPlannerPage
          trainingGroups={DEFAULT_TRAINING_GROUPS}
          athletes={DEFAULT_ATHLETES}
          workouts={ALL_DEFAULT_WORKOUTS}
          weeklySheets={[]}
          weeklyAssignments={[]}
        />
      </MemoryRouter>
    );
    expect(htmlWeekly.length).toBeGreaterThan(100);

    const htmlAnalytics = renderToString(
      <MemoryRouter>
        <AnalyticsPage
          currentWeeklyPlan={plan}
          weeklyHistory={[]}
          athletes={DEFAULT_ATHLETES}
          selectedAthleteId={ath.id}
          workouts={ALL_DEFAULT_WORKOUTS}
        />
      </MemoryRouter>
    );
    expect(htmlAnalytics.length).toBeGreaterThan(100);

    const htmlMonitor = renderToString(
      <MemoryRouter>
        <MetricsDashboard
          athlete={ath}
          masMetrics={computeAthleteMetrics(ath)}
          thresholds={{}}
        />
      </MemoryRouter>
    );
    expect(htmlMonitor.length).toBeGreaterThan(100);

    const htmlGlossary = renderToString(
      <MemoryRouter>
        <MetricsGlossary athlete={ath} thresholds={{}} />
      </MemoryRouter>
    );
    expect(htmlGlossary.length).toBeGreaterThan(100);

    const htmlHurdle = renderToString(<HurdleCalculatorPanel athlete={ath} />);
    const htmlHj = renderToString(<HighJumpCalculatorPanel athlete={ath} />);
    const htmlLj = renderToString(<LongJumpCalculatorPanel athlete={ath} athleteMss={8.8} />);
    const htmlMacro = renderToString(
      <SeasonMacrocycleBanner
        competitions={[{ id: 'c1', name: '全中運', date: '2026-12-23' }]}
        selectedWeekStart="2026-12-07"
      />
    );
    const htmlRaceDay = renderToString(<RaceDayWarmupCard athlete={ath} />);
    const htmlLegal = renderToString(
      <MemoryRouter initialEntries={['/legal']}>
        <LegalPage />
      </MemoryRouter>
    );
    const htmlConsentModal = renderToString(
      <MemoryRouter>
        <ConsentStatusModal open={true} athlete={ath} coachProfile={{ role: 'super_admin' }} />
      </MemoryRouter>
    );
    const htmlStaffPanel = renderToString(
      <MemoryRouter>
        <StaffManagementPanel trainingGroups={DEFAULT_TRAINING_GROUPS} />
      </MemoryRouter>
    );
    expect(htmlHurdle.length).toBeGreaterThan(200);
    expect(htmlHj.length).toBeGreaterThan(200);
    expect(htmlLj.length).toBeGreaterThan(200);
    expect(htmlMacro.length).toBeGreaterThan(200);
    expect(htmlRaceDay.length).toBeGreaterThan(200);
    expect(htmlLegal.length).toBeGreaterThan(400);
    expect(htmlConsentModal.length).toBeGreaterThan(400);
    expect(htmlStaffPanel.length).toBeGreaterThan(300);
  });

  it('5. 確認未登入輕量選手物件（缺 masValue / mssValue）計算生理指標絕不拋錯白屏', () => {
    expect(typeof App).toBe('function');
    const lightweight = {
      id: 'ath-lite',
      name: '周芷晴',
      groupId: 'distance',
      grade: '國二',
      sex: 'female',
      mainEvent: '1500m',
    };
    // S6：不拋錯，但也不再補假基準；未測選手標示為待測
    const m = computeAthleteMetrics(lightweight);
    expect(m.masStatus).toBe('missing');
    expect(m.mssStatus).toBe('missing');
    expect(Number.isNaN(m.mas)).toBe(true);
    expect(m.profileReady).toBe(false);
    expect(m.baselineNote).toBe('待測：MAS、MSS');
  });
});
