import { useEffect, useState } from 'react';

/** 螢幕符不符合這個條件，例：useMedia('(min-width: 1280px)') */
export default function useMedia(query) {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(query)?.matches));
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return undefined;
    const read = () => setOn(media.matches);
    read();
    media.addEventListener?.('change', read);
    return () => media.removeEventListener?.('change', read);
  }, [query]);
  return on;
}
