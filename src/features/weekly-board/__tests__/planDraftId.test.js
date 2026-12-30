/** 新課表的編號跟著草稿走：重新整理、換週再回來都一樣，另開一份就換新的。編號重複會蓋掉別份課表 */
import { beforeEach, expect, it, vi } from 'vitest';
import { usePlanDraft } from '../usePlanDraft';

const ui = vi.hoisted(() => ({ cells: [], n: 0 }));
vi.mock('react', async (load) => ({
  ...(await load()),
  useState: (init) => {
    const i = ui.n++;
    if (!(i in ui.cells)) ui.cells[i] = typeof init === 'function' ? init() : init;
    return [ui.cells[i], (v) => { ui.cells[i] = typeof v === 'function' ? v(ui.cells[i]) : v; }];
  },
  useRef: (init) => {
    const i = ui.n++;
    if (!(i in ui.cells)) ui.cells[i] = { current: init };
    return ui.cells[i];
  },
  useMemo: (f) => f(),
  useEffect: (f) => { f(); },
}));

const sheets = [];
const view = (weekStart) => {
  let draft;
  for (let i = 0; i < 3; i += 1) { // 多畫幾次，讓狀態的更新都跑完
    ui.n = 0;
    draft = usePlanDraft({ weekStart, sheets, assignments: [] });
  }
  return draft;
};
const reopen = (weekStart) => {
  ui.cells = [];
  return view(weekStart);
};
beforeEach(() => {
  const box = {};
  vi.stubGlobal('localStorage', { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } });
  ui.cells = [];
});

it('改過的新課表：重新整理、換週再回來，編號都不變', () => {
  const draft = view('2026-12-28');
  draft.setPlan({ ...draft.plan, title: '虛構新課表' });
  const { newId } = view('2026-12-28');
  expect(newId).toBe(draft.newId);
  expect(reopen('2026-12-28')).toMatchObject({ newId, dirty: true });
  expect(view('2027-01-04').newId).not.toBe(newId);
  expect(view('2026-12-28')).toMatchObject({ newId, dirty: true });
});

it('清掉重來、另開一份：換新的編號', () => {
  const draft = view('2026-12-28');
  draft.resetNew();
  const next = view('2026-12-28');
  expect(next.newId).not.toBe(draft.newId);
  next.openCopy(next.plan, ['a']);
  expect(view('2026-12-28').newId).not.toBe(next.newId);
});
