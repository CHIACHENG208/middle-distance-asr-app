import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../../../contexts/AppContext';
import { useCopy } from '../../../features/site-copy/useCopy';
import { buildCoachNav, findCoachSection } from '../coachNav';

const LAST_KEY = 'mdjh_coach_last_page_v1';

/** 每個分頁記住上次停在哪個子頁面，從底部分頁鈕回來時回到原處 */
export function rememberSectionPage(sectionId, to) {
  try {
    const map = JSON.parse(window.sessionStorage.getItem(LAST_KEY) || '{}');
    map[sectionId] = to;
    window.sessionStorage.setItem(LAST_KEY, JSON.stringify(map));
  } catch {
    // 無痕模式寫不進去就算了，回到分頁第一頁即可
  }
}

export function lastSectionPage(sectionId) {
  try {
    return JSON.parse(window.sessionStorage.getItem(LAST_KEY) || '{}')[sectionId] || null;
  } catch {
    return null;
  }
}

/** 側欄、底部分頁鈕、頁首子分頁共用的導覽資料 */
export function useCoachSections() {
  const { appConfig, teamSnapshots, coachProfile, currentAthlete } = useApp();
  const t = useCopy();
  const { pathname } = useLocation();
  const teamAlertCount = useMemo(
    () => teamSnapshots.filter((s) => s.phys.readinessEval.isAlert).length,
    [teamSnapshots]
  );
  const sections = buildCoachNav({
    t,
    labels: appConfig?.custom_labels || {},
    teamAlertCount,
    isSuperAdmin: coachProfile?.role === 'super_admin',
    isPhysio: coachProfile?.role === 'physio',
  });
  const where = findCoachSection(pathname);
  const active = sections.find((s) => s.id === where?.sectionId) || null;
  return { sections, active, activeItemId: where?.itemId || null, teamAlertCount, currentAthlete };
}
