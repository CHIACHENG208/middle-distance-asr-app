import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AthletePanel from './AthletePanel';
import { panelKeyAllowed, stepInOrder } from './panelModel';

const PanelContext = createContext(null);
export const useAthletePanel = () => useContext(PanelContext);

/** 教練端選手側欄。openPanel(id, order)：order 是目前名單的順序，↑↓ 就照名單走 */
export function AthletePanelProvider({ children }) {
  const [state, setState] = useState({ id: null, order: [] });
  const openPanel = useCallback((id, order = []) => id && setState((prev) => ({ id, order: order.length ? order : prev.order })), []);
  const closePanel = useCallback(() => setState((prev) => ({ ...prev, id: null })), []);
  const stepPanel = useCallback((delta) => setState((prev) => ({ ...prev, id: stepInOrder(prev.order, prev.id, delta) })), []);

  useEffect(() => {
    if (!state.id) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !panelKeyAllowed(e.target)) return;
      if (e.key === 'Escape') closePanel();
      else if (e.key === 'ArrowDown') stepPanel(1);
      else if (e.key === 'ArrowUp') stepPanel(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.id, closePanel, stepPanel]);

  const value = useMemo(() => ({ activeId: state.id, order: state.order, openPanel, closePanel, stepPanel }), [state, openPanel, closePanel, stepPanel]);
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

/** 側欄的位置，和主內容並排 */
export function AthletePanelSlot() {
  const panel = useAthletePanel();
  if (!panel?.activeId) return null;
  return <AthletePanel athleteId={panel.activeId} canStep={panel.order.length > 1} onStep={panel.stepPanel} onClose={panel.closePanel} />;
}
