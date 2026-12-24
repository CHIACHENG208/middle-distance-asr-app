import { useCallback, useState } from 'react';

const KEY = 'mdjh_coach_todo_v1';
export const OWN_MAX = 80;

function read() {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    return { hidden: v.hidden || {}, own: Array.isArray(v.own) ? v.own : [] };
  } catch {
    return { hidden: {}, own: [] };
  }
}

/** 教練自己加的事、先不提醒的項目，只存在這台裝置（可能有選手名字，不放進大家讀得到的設定） */
export default function useTodoStore() {
  const [state, setState] = useState(read);
  const save = useCallback((change) => setState((prev) => {
    const next = change(prev);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch { /* 存不了就只在這次有效 */ }
    return next;
  }), []);
  return {
    ...state,
    hide: (key, until, today) => save((s) => ({ ...s, hidden: { ...Object.fromEntries(Object.entries(s.hidden).filter(([, d]) => d > today)), [key]: until } })),
    showAll: () => save((s) => ({ ...s, hidden: {} })),
    add: (text) => save((s) => ({ ...s, own: [...s.own, { id: `own-${Date.now()}`, text: text.trim().slice(0, OWN_MAX) }] })),
    done: (id) => save((s) => ({ ...s, own: s.own.filter((x) => x.id !== id) })),
  };
}
