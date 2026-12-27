import { describe, expect, it } from 'vitest';
import { listMoves } from '../listMoves';

const rows = (o) => new Map(Object.entries(o));

describe('名單重排時誰要滑', () => {
  it('第一次出現不動', () => {
    expect(listMoves(new Map(), rows({ a: 0, b: 60 }))).toEqual([]);
  });
  it('兩列對調，各從原本的位置出發', () => {
    expect(listMoves(rows({ a: 0, b: 60 }), rows({ b: 0, a: 60 }))).toEqual([{ id: 'b', from: 60 }, { id: 'a', from: -60 }]);
  });
  it('只是某一列變高，後面的列不滑', () => {
    expect(listMoves(rows({ a: 0, b: 60 }), rows({ a: 0, b: 140 }))).toEqual([]);
  });
  it('刪掉一列，後面的往上補；新的列淡入', () => {
    expect(listMoves(rows({ a: 0, b: 60, c: 120 }), rows({ b: 0, c: 60, d: 120 }))).toEqual([{ id: 'b', from: 60 }, { id: 'c', from: 60 }, { id: 'd', enter: true }]);
  });
  it('滑到一半又重排，從當下的位置接著走', () => {
    expect(listMoves(rows({ a: 60, b: 0 }), rows({ b: 0, c: 60, a: 120 }), (id) => (id === 'a' ? -20 : 0))).toContainEqual({ id: 'a', from: -80 });
  });
});
