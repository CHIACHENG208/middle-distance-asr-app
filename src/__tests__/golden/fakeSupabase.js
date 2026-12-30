/**
 * 假的 supabase：不連網路，只記下送出的查詢（表名、方法、參數），再照指定的方式回應。
 *
 * 假的是最外層的套件 @supabase/supabase-js，不是專案裡的檔案，
 * 所以 src/services 底下怎麼拆檔、搬檔，這裡都不用跟著改。
 */
import { linesOf } from './goldenFormat';

export const SCHEMA_ERROR = { code: '42703', message: '虛構：欄位不存在' };
export const DENIED = { code: '42501', message: '虛構：沒有權限' };

let calls = [];
let respond = () => ({ data: null, error: null });

/** 開始一次新的記錄。responder 收到 { target, ops, nth }：nth 是同一張表的第幾次查詢（從 0 起） */
export function startRecording(responder) {
  calls = [];
  respond = responder;
}

function query(target, firstOp) {
  const call = { target, ops: firstOp ? [firstOp] : [], nth: calls.filter((c) => c.target === target).length };
  calls.push(call);
  let answer = null; // 同一個查詢只送一次
  const run = () => (answer ||= Promise.resolve().then(() => respond(call)));
  const proxy = new Proxy({}, {
    get(_t, method) {
      if (method === 'then') return (ok, fail) => run().then(ok, fail);
      return (...args) => {
        call.ops.push([method, JSON.parse(JSON.stringify(args.map((a) => (a === undefined ? '(undefined)' : a))))]);
        return proxy;
      };
    },
  });
  return proxy;
}

export const fakeClient = {
  from: (table) => query(table),
  rpc: (name, args) => query(`rpc:${name}`, ['rpc', args === undefined ? [] : [args]]),
};

export const opOf = (call, name) => call.ops.find(([m]) => m === name)?.[1];

/** 查詢依表名分組排列：不同表同時送出時，誰先誰後不影響結果 */
export function callLines() {
  return calls.toSorted((a, b) => a.target.localeCompare(b.target, 'en') || a.nth - b.nth).flatMap((c) => [
    `查詢 ${c.target}#${c.nth + 1}：${c.ops.map(([m]) => m).join(' → ')}`,
    ...c.ops.flatMap(([m, args], i) => linesOf(args, `    ${c.target}#${c.nth + 1}.${i + 1}.${m}`)),
  ]);
}
export const callCount = () => calls.length;
