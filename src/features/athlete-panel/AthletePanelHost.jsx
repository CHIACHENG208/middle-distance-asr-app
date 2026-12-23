import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AthletePanel from './AthletePanel';

const PanelContext = createContext(null);

export function useAthletePanel() {
  return useContext(PanelContext);
}

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/** 教練端右側選手側欄 Context Provider（讓側邊欄、搜尋列與主畫面都能一鍵開側欄） */
export function AthletePanelProvider({ children }) {
  const [state, setState] = useState({ id: null, order: [] });

  const openPanel = useCallback((id, order = []) => {
    if (!id) return;
    setState((prev) => ({
      id,
      order: Array.isArray(order) && order.length > 0 ? order : prev.order,
    }));
  }, []);

  const closePanel = useCallback(() => {
    setState((prev) => ({ ...prev, id: null }));
  }, []);

  const stepPanel = useCallback((delta) => {
    setState((prev) => {
      if (!prev.id || prev.order.length < 2) return prev;
      const idx = prev.order.indexOf(prev.id);
      if (idx < 0) return prev;
      const nextIdx = (idx + delta + prev.order.length) % prev.order.length;
      return { ...prev, id: prev.order[nextIdx] };
    });
  }, []);

  useEffect(() => {
    if (!state.id) return undefined;
    const onKey = (e) => {
      if (isTypingTarget(document.activeElement)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closePanel();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepPanel(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepPanel(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.id, closePanel, stepPanel]);

  const value = useMemo(
    () => ({
      activeId: state.id,
      order: state.order,
      openPanel,
      closePanel,
      stepPanel,
    }),
    [state.id, state.order, openPanel, closePanel, stepPanel]
  );

  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

/** 實際渲染右側選手側欄的插槽，與主內容並排 */
export function AthletePanelSlot() {
  const ctx = useAthletePanel();
  if (!ctx?.activeId) return null;
  return (
    <AthletePanel
      athleteId={ctx.activeId}
      canStep={ctx.order.length > 1}
      onPrev={() => ctx.stepPanel(-1)}
      onNext={() => ctx.stepPanel(1)}
      onClose={ctx.closePanel}
    />
  );
}

export default function AthletePanelHost({ children }) {
  return (
    <AthletePanelProvider>
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-y-auto">{children}</div>
        <AthletePanelSlot />
      </div>
    </AthletePanelProvider>
  );
}
