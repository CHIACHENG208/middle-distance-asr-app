import React from 'react';
import { EXERCISE_MAP } from '../../data/exerciseLibrary';
import { APPROACH_PLAN } from '../../data/highJumpApproachPlan';

const Section = ({ title, children }) => (
  <section className="field-sheet p-4 space-y-3 text-sm">
    <h3 className="font-bold text-base text-ink">{title}</h3>
    {children}
  </section>
);

/** 跳高訓練步驟：助跑和起跳共用同一個版面，內容由 plan 帶入 */
export default function HighJumpTrainingPlan({ plan = APPROACH_PLAN }) {
  return (
    <div className="space-y-4">
      <Section title={plan.stagesTitle}>
        <ol className="grid sm:grid-cols-2 gap-3">
          {plan.stages.map((s) => (
            <li key={s.id} className="p-3 rounded-xs bg-paper border border-line space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-bold text-ink">{s.id}. {s.name}</span>
                <span className="text-xs text-muted shrink-0">{s.weeks}</span>
              </div>
              <p className="text-ink">{s.train}</p>
              <p className="text-xs text-muted"><strong className="text-turf">過關：</strong>{s.pass}</p>
              {s.note && <p className="text-xs text-muted">{s.note}</p>}
            </li>
          ))}
        </ol>
        <ul className="list-disc pl-5 space-y-1 text-xs text-muted leading-relaxed">
          {plan.rules.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </Section>

      <Section title={plan.keysTitle}>
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
          {plan.keys.map((k) => (
            <li key={k.title} className="border-t border-line pt-2">
              <div className="font-bold text-ink">{k.title}</div>
              <p className="mt-0.5 text-muted leading-relaxed">{k.text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={plan.workoutsTitle}>
        <div className="grid sm:grid-cols-3 gap-3">
          {plan.workouts.map((w) => (
            <div key={w.id} className="p-3 rounded-xs bg-paper border border-line">
              <div className="font-bold text-ink">{w.id.toUpperCase()} {w.name}</div>
              <ol className="list-decimal pl-5 mt-1.5 space-y-0.5 text-ink">{w.plan.map((p) => <li key={p}>{p}</li>)}</ol>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted leading-relaxed">{plan.workoutNote} 三堂都在課表庫，動作也可以從動作庫單獨加進課表。</p>
      </Section>

      <Section title="不同時期怎麼排">
        <ul className="divide-y divide-line border-y border-line">
          {plan.seasons.map((x) => (
            <li key={x.name} className="py-2.5 sm:grid sm:grid-cols-[5rem_1fr_2fr] sm:gap-3">
              <div className="font-bold text-ink">{x.name}</div>
              <div className="text-muted">{x.focus}</div>
              <div className="text-ink leading-relaxed">{x.plan}</div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{plan.seasonNote}</p>
      </Section>

      <Section title="動作怎麼做">
        <div className="divide-y divide-line border-y border-line">
          {plan.moves.map((m) => (
            <details key={m.id} className="py-2.5">
              <summary className="cursor-pointer font-bold text-ink min-h-[1.75rem]">
                {EXERCISE_MAP.get(m.id).name}
                <span className="ml-2 text-xs font-medium text-muted">{m.dose}</span>
              </summary>
              <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1 text-ink leading-relaxed">
                <dt className="text-muted">做法</dt><dd>{m.how}</dd>
                <dt className="text-muted">口令</dt><dd>「{m.cue}」</dd>
                <dt className="text-muted">常見錯誤</dt><dd>{m.mistake}</dd>
                <dt className="text-muted">太難時</dt><dd>{m.easier}</dd>
              </dl>
            </details>
          ))}
        </div>
      </Section>

      <Section title="看到什麼，先改什麼">
        <p className="text-xs text-muted">一次只改一項。</p>
        <ul className="divide-y divide-line border-y border-line">
          {plan.faults.map((f) => (
            <li key={f.see} className="py-2.5 sm:grid sm:grid-cols-3 sm:gap-3">
              <div className="font-bold text-ink">{f.see}</div>
              <div className="text-muted">多半是{f.why}</div>
              <div className="text-ink">先練：{f.fix}</div>
            </li>
          ))}
        </ul>
      </Section>

      {plan.test && (
        <Section title={plan.test.title}>
          <ol className="list-decimal pl-5 space-y-1 text-ink leading-relaxed">{plan.test.items.map((x) => <li key={x}>{x}</li>)}</ol>
          <p className="text-xs text-muted leading-relaxed">{plan.test.note}</p>
        </Section>
      )}

      <details className="field-sheet p-4 text-sm">
        <summary className="cursor-pointer font-bold text-ink">參考資料與可信程度</summary>
        <ul className="mt-3 space-y-2 text-xs text-muted leading-relaxed">
          {plan.evidence.map((e) => (
            <li key={e.label}>
              <a href={e.url} target="_blank" rel="noreferrer" className="font-bold text-track underline underline-offset-2">{e.label}</a>：{e.text}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
