import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, User, X } from 'lucide-react';
import { personPath } from '../../features/team-first/useFocusAthlete';
import { useAthletePanel } from '../../features/athlete-panel/AthletePanelHost';
import { useApp } from '../../contexts/AppContext';
import { useCopy } from '../../features/site-copy/useCopy';
import { buildQuickJumpResults } from './quickJumpModel';

export default function QuickJumpModal({ open, onClose }) {
  const { athletes, trainingGroups, setSelectedAthleteId } = useApp();
  const t = useCopy();
  const navigate = useNavigate();
  const panel = useAthletePanel();
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);

  const results = useMemo(
    () => buildQuickJumpResults({ query, athletes, trainingGroups, t }),
    [query, athletes, trainingGroups, t]
  );

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCursor(0);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  if (!open) return null;

  const selectItem = (item) => {
    if (!item) return;
    if (item.kind === 'athlete') {
      setSelectedAthleteId(item.id);
      if (panel) {
        panel.openPanel(
          item.id,
          athletes.map((a) => a.id)
        );
      } else {
        navigate(personPath('/coach/monitor', item.id));
      }
    } else {
      navigate(item.to);
    }
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => (results.length ? (c + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => (results.length ? (c - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[cursor]) {
      e.preventDefault();
      selectItem(results[cursor]);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[75] flex items-start justify-center bg-ink/55 p-4 pt-16 sm:pt-24">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="快速搜尋選手或頁面"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-lg border border-line bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="找名字、座號、頁面"
            className="h-11 w-full bg-transparent text-base text-ink outline-none placeholder:text-muted"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉搜尋"
            className="icon-btn -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded text-muted hover:bg-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-80 divide-y divide-line/60 overflow-y-auto py-1">
          {results.length === 0 ? (
            <li className="px-4 py-6 text-center text-xs text-muted">找不到符合的選手或頁面</li>
          ) : (
            results.map((item, idx) => (
              <li key={item.kind === 'athlete' ? `a-${item.id}` : `p-${item.to}`}>
                <button
                  type="button"
                  onClick={() => selectItem(item)}
                  className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs transition ${
                    idx === cursor ? 'bg-track-tint text-ink' : 'hover:bg-paper'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {item.kind === 'athlete' ? (
                      <User className="h-3.5 w-3.5 shrink-0 text-track" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                    )}
                    <span className="truncate font-bold text-ink">{item.title}</span>
                    {item.sub && <span className="truncate text-[0.6875rem] text-muted">{item.sub}</span>}
                  </span>
                  <span className="shrink-0 font-mono text-[0.625rem] text-muted">
                    {item.kind === 'athlete' ? '個人監控' : '頁面'}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
