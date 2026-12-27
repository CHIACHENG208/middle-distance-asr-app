import { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

/** 頂端右邊留給頁面放按鈕的位置。只有寬螢幕有；窄的時候是 null，頁面自己找地方放 */
export const TopBarSlotContext = createContext(null);
export const useTopBarSlot = () => useContext(TopBarSlotContext);

export function InTopBar({ children }) {
  const slot = useTopBarSlot();
  return slot ? createPortal(children, slot) : null;
}
