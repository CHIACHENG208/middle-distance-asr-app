// 回報表單共用的小元件：區塊標題與欄位錯誤訊息。

export function SectionHead({ step, title, required = false, hint }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 border-b border-line pb-1.5">
        <h2 className="text-base font-bold text-ink">
          <span className="mr-1.5 font-mono text-[11px] text-muted">{step}</span>
          {title}
        </h2>
        <span className={`shrink-0 text-[11px] font-bold ${required ? 'text-track' : 'text-muted'}`}>
          {required ? '必填' : '選填'}
        </span>
      </div>
      {hint && <p className="text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

export function FieldError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-[12px] font-bold text-track">
      {message}
    </p>
  );
}
