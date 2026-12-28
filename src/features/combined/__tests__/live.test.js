import { describe, expect, it } from 'vitest';
import { formatCombinedForLine } from '../../../engine/combinedEvents';
import { bestSession, compareProgress, isRanked, mergeSessions, needForLast, pastSessions, per200, scoreSession } from '../../../engine/combinedSession';
import { applyResultToAthlete, removeResultFromAthlete } from '../../results/competitionRecordModel';
import { createCombinedStore, STORE_KEY } from '../../../services/combinedSessionService';

const A = '11111111-0000-4000-8000-000000000001';
const marks = (list) => Object.fromEntries(['jm_110h', 'jm_sp', 'jm_hj', 'jm_lj', 'jm_1500'].map((id, i) => [id, { raw: list[i] || '' }]));
const row = (list, over = {}) => ({ id: 's1', athlete_id: A, meet_name: '測試賽', start_date: '2026-12-01', division_id: 'jm5', marks: marks(list), status: 'live', ...over });
const BEST = row(['16.60', '11.35', '1.70', '5.72', '4:52.40'], { id: 'best', status: 'finished' });
const LAST = row(['16.88', '11.02', '1.67', '5.60', '4:58.10'], { id: 'last', status: 'finished', start_date: '2026-12-10' });
const NOW = row(['16.42', '11.80', '1.73'], { id: 'now', start_date: '2026-12-20' });

describe('比賽中計分', () => {
  it('填到一半就有總分和小計，下一項是還沒填的第一項', () => {
    const s = scoreSession(NOW);
    expect([s.total, s.day1, s.day2, s.completed]).toEqual([1849, 1849, 0, 3]);
    expect(s.next.event.short).toBe('跳遠');
  });
  it('沒成績算 0 分可以比完；沒出賽算棄賽，不列入最佳', () => {
    const nm = row(['16.42', '11.80', '', '5.72', '4:52.40'], { status: 'finished' });
    nm.marks.jm_hj = { raw: '', status: 'nm' };
    expect(scoreSession(nm).complete).toBe(true);
    expect(isRanked(nm)).toBe(true);
    nm.marks.jm_hj = { raw: '', status: 'dns' };
    expect(scoreSession(nm).abandoned).toBe(true);
    expect(isRanked(nm)).toBe(false);
  });
  it('每一項各自記計時方式', () => {
    const hand = row(['16.4']);
    hand.marks.jm_110h.hand = true;
    expect(scoreSession(hand).total).toBe(scoreSession(row(['16.64'])).total);
    expect(formatCombinedForLine(scoreSession(hand), '測試甲')).toContain('16.4（手計）');
  });
});

describe('和以前的比賽對比', () => {
  const past = pastSessions([BEST, LAST, NOW], { athleteId: A, divisionId: 'jm5', exceptId: 'now' });
  it('只比同樣的進度，剩下的照那場加上去', () => {
    expect(past.map((s) => s.id)).toEqual(['last', 'best']);
    expect(bestSession(past).id).toBe('best');
    const c = compareProgress(scoreSession(NOW), BEST);
    expect(c.items.slice(0, 3).map((i) => i.diff)).toEqual([19, 27, 25]);
    expect(c.lead).toBe(71);
    expect(c.projected).toBe(scoreSession(BEST).total + 71);
  });
  it('反推最後一項：代回去剛好到目標，慢 0.01 秒就不到', () => {
    const c = compareProgress(scoreSession(NOW), BEST);
    const r = needForLast(scoreSession(NOW), c, 2950);
    const total = (sec) => scoreSession(row(['16.42', '11.80', '1.73', '5.72', `4:${(sec - 240).toFixed(2)}`])).total;
    expect(total(r.value)).toBeGreaterThanOrEqual(2950);
    expect(total(r.value + 0.01)).toBeLessThan(2950);
    expect(per200(r.event, r.value)).toBeCloseTo(39.68, 1);
  });
  it('已經超過就說到了；沒有可比的場次又還剩好幾項就不猜', () => {
    expect(needForLast(scoreSession(NOW), compareProgress(scoreSession(NOW), BEST), 1000).reached).toBe(true);
    expect(needForLast(scoreSession(NOW), null, 2950)).toBeNull();
  });
  it('只有總分的舊比賽算最佳，但不能比單項', () => {
    const only = row([], { id: 'old', status: 'finished', total_only: 3000 });
    expect(bestSession([BEST, only]).id).toBe('old');
    expect(compareProgress(scoreSession(NOW), only)).toBeNull();
  });
});

describe('總分寫進成績庫', () => {
  it('比較低的總分不會蓋掉最佳；改低之後最佳會退回', () => {
    const r = (id, v, date) => ({ id, event: '全能運動', mark_raw: String(v), mark_value: v, meet_date: date, wind: null });
    const higher = { higherBetter: true };
    const first = applyResultToAthlete({ id: A, personalBests: [], specialtyMetrics: {} }, r('1', 2400, '2026-03-10'), higher).updatedAth;
    const second = applyResultToAthlete(first, r('2', 2909, '2026-04-10'), higher).updatedAth;
    const third = applyResultToAthlete(second, r('3', 2300, '2026-05-10'), higher);
    expect(third.brokePb).toBe(false);
    expect(third.updatedAth.personalBests[0].mark).toBe('2909 分');
    expect(removeResultFromAthlete(third.updatedAth, r('2', 2909, '2026-04-10'), higher).personalBests[0].mark).toBe('2400 分');
  });
});

/** 假的雲端：一張表、updated_at 每次加一、同一場只能有一列 */
function fakeCloud() {
  const table = new Map();
  let tick = 0;
  const cloud = { table, down: false, missing: false, writes: 0 };
  const run = (q) => {
    if (cloud.missing) return { data: null, error: { code: 'PGRST205', message: 'schema cache' } };
    if (cloud.down) return { data: null, error: { message: 'Failed to fetch' } };
    const hit = [...table.values()].filter((r) => q.where.every(([k, v]) => (r[k] ?? null) === v));
    if (q.op === 'insert') {
      if ([...table.values()].some((r) => !r.deleted_at && ['athlete_id', 'start_date', 'division_id', 'meet_name'].every((k) => r[k] === q.body[k]))) return { data: null, error: { code: '23505' } };
      const saved = { ...structuredClone(q.body), updated_at: `t${(tick += 1)}` };
      table.set(saved.id, saved);
      cloud.writes += 1;
      return { data: [structuredClone(saved)], error: null };
    }
    if (q.op === 'update') {
      const out = hit.map((r) => {
        const saved = { ...r, ...structuredClone(q.body), updated_at: `t${(tick += 1)}` };
        table.set(saved.id, saved);
        cloud.writes += 1;
        return structuredClone(saved);
      });
      return { data: out, error: null };
    }
    return { data: structuredClone(hit), error: null };
  };
  cloud.client = {
    from: () => {
      const q = { op: 'select', where: [], one: false };
      const chain = {
        insert: (body) => { q.op = 'insert'; q.body = body; return chain; },
        update: (body) => { q.op = 'update'; q.body = body; return chain; },
        select: () => chain, order: () => chain, limit: () => chain,
        eq: (k, v) => { q.where.push([k, v]); return chain; },
        is: (k, v) => { q.where.push([k, v]); return chain; },
        maybeSingle: () => { q.one = true; return chain; },
        then: (ok, no) => Promise.resolve().then(() => { const r = run(q); return q.one && r.data ? { ...r, data: r.data[0] || null } : r; }).then(ok, no),
      };
      return chain;
    },
  };
  return cloud;
}
function device(cloud, disk = new Map()) {
  const storage = { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v) };
  const store = createCombinedStore({ client: cloud?.client || null, storage: () => storage, delay: 1e6 });
  store.load();
  return { store, disk };
}
const NEW = { athlete_id: A, division_id: 'jm5', meet_name: '測試賽', start_date: '2026-12-20' };
const only = (store) => Object.values(store.getState().rows)[0];

describe('存檔和同步', () => {
  it('關掉再開，填過的都在', () => {
    const { store, disk } = device(null);
    const s = store.create(NEW);
    store.setMark(s.id, 'jm_sp', { raw: '11.80' });
    expect(device(null, disk).store.getState().rows[s.id].marks.jm_sp.raw).toBe('11.80');
    expect(disk.has(STORE_KEY)).toBe(true);
  });
  it('斷網時留在裝置，連上後補傳', async () => {
    const cloud = fakeCloud();
    cloud.down = true;
    const { store, disk } = device(cloud);
    const s = store.create(NEW);
    store.setMark(s.id, 'jm_sp', { raw: '11.80' });
    await store.flush();
    expect(store.getState().sync).toBe('offline');
    cloud.down = false;
    const again = device(cloud, disk).store;
    await again.refresh();
    expect(cloud.table.get(s.id).marks.jm_sp.raw).toBe('11.80');
    expect(again.getState().dirty).toEqual({});
  });
  it('資料表還沒建時不會弄丟，建好後補傳', async () => {
    const cloud = fakeCloud();
    cloud.missing = true;
    const { store } = device(cloud);
    const s = store.create(NEW);
    await store.refresh();
    expect(store.getState().sync).toBe('missing');
    expect(store.getState().rows[s.id]).toBeTruthy();
    cloud.missing = false;
    await store.refresh();
    expect(cloud.table.size).toBe(1);
  });
  it('兩台填不同項目，兩邊都留', async () => {
    const cloud = fakeCloud();
    const a = device(cloud).store;
    const b = device(cloud).store;
    const s = a.create(NEW);
    await a.flush();
    await b.refresh();
    a.setMark(s.id, 'jm_110h', { raw: '16.42' });
    b.setMark(s.id, 'jm_sp', { raw: '11.80' });
    await a.flush();
    await b.flush();
    const saved = cloud.table.get(s.id).marks;
    expect([saved.jm_110h.raw, saved.jm_sp.raw]).toEqual(['16.42', '11.80']);
    expect(b.getState().conflicts).toEqual({});
  });
  it('同一項填得不一樣就停下來問，選了才傳', async () => {
    const cloud = fakeCloud();
    const a = device(cloud).store;
    const b = device(cloud).store;
    const s = a.create(NEW);
    await a.flush();
    await b.refresh();
    a.setMark(s.id, 'jm_sp', { raw: '11.80' });
    b.setMark(s.id, 'jm_sp', { raw: '11.30' });
    await a.flush();
    await b.flush();
    expect(b.getState().conflicts[s.id]).toHaveLength(1);
    expect(cloud.table.get(s.id).marks.jm_sp.raw).toBe('11.80');
    b.resolveConflict(s.id, 'jm_sp', 'mine');
    await b.flush();
    expect(cloud.table.get(s.id).marks.jm_sp.raw).toBe('11.30');
    await a.refresh();
    expect(only(a).marks.jm_sp.raw).toBe('11.30');
  });
  it('兩台各自開同一場，併成一列', async () => {
    const cloud = fakeCloud();
    const a = device(cloud).store;
    const b = device(cloud).store;
    const s = a.create(NEW);
    a.setMark(s.id, 'jm_110h', { raw: '16.42' });
    await a.flush();
    const t = b.create(NEW);
    b.setMark(t.id, 'jm_sp', { raw: '11.80' });
    await b.flush();
    expect(cloud.table.size).toBe(1);
    expect(Object.keys(b.getState().rows)).toEqual([s.id]);
    expect(Object.keys(only(b).marks).sort()).toEqual(['jm_110h', 'jm_sp']);
  });
  it('傳到一半又改，最後傳的是新的', async () => {
    const cloud = fakeCloud();
    const { store } = device(cloud);
    const s = store.create(NEW);
    const first = store.flush();
    store.setMark(s.id, 'jm_sp', { raw: '11.80' });
    await first;
    await store.flush();
    expect(cloud.table.get(s.id).marks.jm_sp.raw).toBe('11.80');
    expect(store.getState().dirty).toEqual({});
  });
  it('兩台各開一次時，已經比完的不會被改回比賽中', () => {
    const { merged } = mergeSessions(undefined, { ...NEW, marks: {}, status: 'live' }, { ...NEW, marks: {}, status: 'finished' });
    expect(merged.status).toBe('finished');
  });
});
