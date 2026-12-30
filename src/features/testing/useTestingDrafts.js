import { useEffect, useMemo, useRef, useState } from 'react';
import { isRealDate, pruneEmptyDrafts, readTestingDrafts, readTestingSettings, writeTestingDrafts } from './batchTestingModel';
import { TEST_TYPES } from './testTypes';
import { todayTaipei } from '../../utils/taipeiDate';

const EMPTY_DRAFT = {};

/** 測驗登錄填到一半的數字，連同項目、日期和計時方式一起存在這台裝置 */
export default function useTestingDrafts() {
  // 有草稿才還原當時的設定；沒有草稿就從今天開始
  const [saved] = useState(() => {
    const savedDrafts = readTestingDrafts();
    const hasDrafts = Object.keys(savedDrafts).length > 0;
    return { drafts: savedDrafts, hasDrafts, settings: hasDrafts ? readTestingSettings() : null };
  });
  const [testType, setTestType] = useState(() =>
    TEST_TYPES.some((t) => t.id === saved.settings?.testType) ? saved.settings.testType : 'fly30m'
  );
  const [testDate, setTestDate] = useState(() => saved.settings?.testDate || todayTaipei());
  const [timingSource, setTimingSource] = useState(saved.settings?.timingSource || 'VIDEO_240');
  const [fps, setFps] = useState(saved.settings?.fps || 240);
  const [surface, setSurface] = useState(saved.settings?.surface || 'hard');
  // 舊版草稿沒存設定，畫面上是預設值，要教練看過才算數
  const [settingsUnconfirmed, setSettingsUnconfirmed] = useState(saved.hasDrafts && !saved.settings);

  // 每個項目各自記著填到一半的數字，同步寫入本機 localStorage，重新整理或切去回訊息也不會消失
  const [drafts, setDrafts] = useState(saved.drafts);
  // 各項目的草稿各有日期：週二填的 Flying 30m 沒存，週四改日期測 3000m，切回來仍是週二
  const [draftDates, setDraftDates] = useState(saved.settings?.draftDates || {});
  const hasDraft = (type) => Object.values(drafts[type] || {}).some((v) => String(v || '').trim());
  const currentHasDraft = hasDraft(testType);
  useEffect(() => {
    if (currentHasDraft) {
      setDraftDates((prev) => (prev[testType] === testDate ? prev : { ...prev, [testType]: testDate }));
    }
  }, [currentHasDraft, testType, testDate]);

  const selectTestType = (type) => {
    setTestType(type);
    if (hasDraft(type) && isRealDate(draftDates[type])) setTestDate(draftDates[type]);
  };

  // 日期、計時方式這些設定跟數字一起存，否則重整後會用預設值存錯
  useEffect(() => {
    writeTestingDrafts(
      drafts,
      undefined,
      settingsUnconfirmed ? null : { testType, testDate, timingSource, fps, surface, draftDates }
    );
  }, [drafts, settingsUnconfirmed, testType, testDate, timingSource, fps, surface, draftDates]);

  const draftValues = drafts[testType] || EMPTY_DRAFT;
  const setDraftValues = (next) =>
    setDrafts((prev) => ({
      ...prev,
      [testType]: typeof next === 'function' ? next(prev[testType] || {}) : next,
    }));

  const totalDraftCount = useMemo(
    () => Object.values(pruneEmptyDrafts(drafts)).reduce((sum, obj) => sum + Object.keys(obj).length, 0),
    [drafts]
  );

  // 草稿都存完或清空，就沒有東西需要確認了
  useEffect(() => {
    if (totalDraftCount === 0) setSettingsUnconfirmed(false);
  }, [totalDraftCount]);

  // 頁面開著放到隔天：沒有草稿、日期也沒改過，就換成新的今天
  const autoDate = useRef(saved.settings ? null : testDate);
  useEffect(() => {
    const refresh = () => {
      const today = todayTaipei();
      if (document.visibilityState !== 'visible' || totalDraftCount > 0) return;
      if (testDate !== autoDate.current || testDate === today) return;
      autoDate.current = today;
      setTestDate(today);
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [testDate, totalDraftCount]);

  const confirmSettings = () => {
    // 舊草稿都還沒有日期，看過後一律用畫面上這一天
    setDraftDates(Object.fromEntries(Object.keys(pruneEmptyDrafts(drafts)).map((type) => [type, testDate])));
    setSettingsUnconfirmed(false);
  };

  return {
    testType, selectTestType, testDate, setTestDate, timingSource, setTimingSource, fps, setFps, surface, setSurface,
    settingsUnconfirmed, confirmSettings, drafts, setDrafts, draftValues, setDraftValues, totalDraftCount,
  };
}
