import { createPortal } from 'react-dom';

/**
 * 將全螢幕彈窗／浮層掛載至 document.body，避免被外層 sticky、overflow 或 transform
 * 建立的 CSS stacking context 裁切，或被同層頁面元件蓋在上方。
 */
export default function ModalPortal({ children }) {
  if (typeof document === 'undefined') return children;
  return createPortal(children, document.body);
}
