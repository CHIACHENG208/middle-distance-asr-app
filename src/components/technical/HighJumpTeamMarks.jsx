import React from 'react';
import { markPolar, presetApproach, presetFormOf } from '../../engine/highJumpPreset';

const isHighJumper = (a) => /跳高/.test(a.mainEvent || '') || Boolean(a.specialtyMetrics?.techMarks?.highJump);

/** 跳高選手的助跑距離和角度一次列出來，不用一個一個打開 */
export default function HighJumpTeamMarks({ athletes = [], currentId, onSelect }) {
  const rows = athletes.filter(isHighJumper).map((a) => {
    const { form } = presetFormOf(a);
    const r = presetApproach(form);
    return { a, form, r, start: r.status === 'ok' ? markPolar(r.startX, r.startY) : null };
  });
  if (rows.length === 0) return null;
  return (
    <section className="field-sheet p-4 space-y-2 text-sm">
      <h3 className="font-bold text-base text-ink">跳高選手一覽</h3>
      <p className="text-xs text-muted">用檔案的身高和性別自動算；沒存過步數的先列 9 步。點名字可以調整。主項是跳高，或存過跳高標記的選手才會列出。</p>
      <table className="w-full num-precision">
        <thead className="text-xs text-muted">
          <tr><th className="py-1 text-left font-medium">選手</th><th className="py-1 text-right font-medium">步數</th><th className="py-1 text-right font-medium">助跑距離</th><th className="py-1 text-right font-medium">角度</th></tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line">
          {rows.map(({ a, form, start }) => (
            <tr key={a.id} className={a.id === currentId ? 'bg-subtle' : ''}>
              <td><button type="button" onClick={() => onSelect?.(a.id)} className="h-11 text-left font-bold text-ink underline underline-offset-2">{a.name}</button></td>
              <td className="text-right">{form.steps}</td>
              {start
                ? <><td className="text-right font-bold">{start.distance.toFixed(1)} m</td><td className="text-right font-bold">{Math.round(start.angleDeg)}°</td></>
                : <td colSpan={2} className="text-right text-xs text-track">{form.heightCm && form.sex ? '資料要確認' : '缺身高或性別'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
