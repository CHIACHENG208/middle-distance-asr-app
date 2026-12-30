import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import AthleteLayout from '../layouts/AthleteLayout';
import LoginPage from '../pages/LoginPage';
import AthletePreCheckPage from '../pages/athlete/AthletePreCheckPage';
import AthleteQuickCheckinPage from '../pages/athlete/AthleteQuickCheckinPage';
import AthleteTodayPage from '../pages/athlete/AthleteTodayPage';
import AthleteWeeklyPlanPage from '../pages/athlete/AthleteWeeklyPlanPage';
import {
  AthleteCopyEditorPage,
  AthleteRacePage,
  AthleteTeamBestsPage,
  BatchTestingPage,
  CheckinTrackingPage,
  CoachCalendarPage,
  CoachLayout,
  CoachRaceRosterPage,
  CoachWebSettingsPage,
  CompetitionResultsPage,
  JournalPage,
  LegalPage,
  SiteCopyEditorPage,
  TeamOverviewPage,
  TechnicalTrainingPage,
  WorkoutManagerPage,
} from './lazyPages';
import { AthleteAnalyticsRoute, AthleteGlossaryRoute } from './routes/athleteRoutes';
import {
  CoachAnalyticsRoute,
  CoachGlossaryRoute,
  CoachMonitorRoute,
  CoachWeeklyRoute,
} from './routes/coachRoutes';

function RouteLoadingFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-xs font-bold text-muted">
      頁面載入中...
    </div>
  );
}

/**
 * 全站路由表。
 * 登入頁和選手每天會用的 4 頁直接 import，選手打開就有；其他頁用到才下載（lazyPages.js）。
 */
export default function AppRoutes() {
  const { session } = useApp();

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/legal" element={<LegalPage />} />

        {/* 教練端全寬路由保護 (/coach/*) */}
        <Route
          path="/coach"
          element={
            !session ? (
              <Navigate to="/login" replace />
            ) : session.role === 'coach' ? (
              <CoachLayout />
            ) : (
              <Navigate to="/athlete/today" replace />
            )
          }
        >
          <Route index element={<Navigate to="/coach/overview" replace />} />
          <Route path="overview" element={<TeamOverviewPage />} />
          <Route path="tracking" element={<CheckinTrackingPage />} />
          <Route path="journal" element={<JournalPage />} />
          <Route path="calendar" element={<CoachCalendarPage />} />
          <Route path="workouts" element={<WorkoutManagerPage />} />
          <Route path="weekly" element={<CoachWeeklyRoute />} />
          <Route path="testing" element={<BatchTestingPage />} />
          <Route path="technical" element={<TechnicalTrainingPage />} />
          <Route path="results" element={<CompetitionResultsPage />} />
          <Route path="raceday" element={<CoachRaceRosterPage />} />
          <Route path="analytics" element={<CoachAnalyticsRoute />} />
          <Route path="monitor" element={<CoachMonitorRoute />} />
          <Route path="glossary" element={<CoachGlossaryRoute />} />
          <Route path="settings" element={<CoachWebSettingsPage />} />
          <Route path="copy" element={<SiteCopyEditorPage />} />
          <Route path="athlete-copy" element={<AthleteCopyEditorPage />} />
        </Route>

        {/* 選手端手機介面路由 (/athlete/*，5 大分頁，教練亦可使用預覽模式檢視) */}
        <Route
          path="/athlete"
          element={session ? <AthleteLayout /> : <Navigate to="/login" replace />}
        >
          <Route index element={<Navigate to="/athlete/today" replace />} />
          <Route path="today" element={<AthleteTodayPage />} />
          <Route path="plan" element={<AthleteWeeklyPlanPage />} />
          <Route path="checkin" element={<AthleteQuickCheckinPage />} />
          <Route path="precheck" element={<AthletePreCheckPage />} />
          <Route path="race" element={<AthleteRacePage />} />
          <Route path="team" element={<AthleteTeamBestsPage />} />
          <Route path="analytics" element={<AthleteAnalyticsRoute />} />
          <Route path="glossary" element={<AthleteGlossaryRoute />} />
        </Route>

        {/* 依登入角色自動導向預設首頁 */}
        <Route
          path="*"
          element={
            <Navigate
              to={
                !session
                  ? '/login'
                  : session.role === 'coach'
                    ? '/coach/overview'
                    : '/athlete/today'
              }
              replace
            />
          }
        />
      </Routes>
    </Suspense>
  );
}
