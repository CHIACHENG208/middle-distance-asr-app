import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * 將全螢幕彈窗／浮層掛載至 document.body，避免被外層 sticky、overflow 或 transform
 * 建立的 CSS stacking context 裁切，或被同層頁面元件蓋在上方。
 * 僅於客戶端掛載後啟用 createPortal，確保 SSR / renderToString 零拋錯。
 */
export default function ModalPortal({ children }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || typeof document === 'undefined' || !document.body) {
    return children;
  }
  return createPortal(children, document.body);
}
