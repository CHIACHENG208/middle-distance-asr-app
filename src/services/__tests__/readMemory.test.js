import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ tell: null }));
vi.mock('../supabaseClient', () => ({ supabase: { auth: { onAuthStateChange: (f) => { auth.tell = f; } } } }));
const { clearReadMemory, forgetRead, readAndKeep, recall } = await import('../readMemory');

const later = () => {
  let done;
  const promise = new Promise((ok) => { done = ok; });
  return { promise, done };
};
beforeEach(clearReadMemory);

describe('剛讀過的資料', () => {
  it('內容一樣回傳同一個物件，不一樣就換成新的', async () => {
    const first = await readAndKeep('a', async () => ({ rows: [1] }));
    expect(await readAndKeep('a', async () => ({ rows: [1] }))).toBe(first);
    await readAndKeep('a', async () => ({ rows: [2] }));
    expect(recall('a')).toEqual({ rows: [2] });
  });

  it('讀失敗會丟出錯誤，不會把舊的當成新讀到的', async () => {
    await readAndKeep('a', async () => 1);
    await expect(readAndKeep('a', async () => { throw new Error('斷線'); })).rejects.toThrow('斷線');
  });

  it('登出、換帳號就清空，還在路上的回應也不留；同一個人換新憑證不清', async () => {
    auth.tell('SIGNED_IN', { user: { id: '甲' } });
    await readAndKeep('a', async () => 1);
    auth.tell('TOKEN_REFRESHED', { user: { id: '甲' } });
    expect(recall('a')).toBe(1);
    const slow = later();
    const reading = readAndKeep('b', () => slow.promise);
    auth.tell('SIGNED_IN', { user: { id: '乙' } });
    slow.done(2);
    await reading;
    expect([recall('a'), recall('b')]).toEqual([undefined, undefined]);
    await readAndKeep('a', async () => 1);
    auth.tell('SIGNED_OUT', null);
    expect(recall('a')).toBeUndefined();
  });

  it('先送出的比較晚回來，不會蓋掉後面那次；改過的資料可以丟掉', async () => {
    const slow = later();
    const old = readAndKeep('a', () => slow.promise);
    await readAndKeep('a', async () => '新');
    slow.done('舊');
    await old;
    expect(recall('a')).toBe('新');
    forgetRead('a');
    expect(recall('a')).toBeUndefined();
  });
});
