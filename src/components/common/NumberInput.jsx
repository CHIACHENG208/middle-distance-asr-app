import { useState } from 'react';

/**
 * 數字欄位。編輯時顯示使用者打的字，離開才換回整理過的值：
 * 清空後可以直接重打，前面不會卡一個 0；點進去會全選，直接打就能取代。
 * 用法和一般 input 相同。
 */
export default function NumberInput({ value, onChange, onFocus, onBlur, ...rest }) {
  const [text, setText] = useState(null);
  return (
    <input
      inputMode="decimal"
      {...rest}
      type="number"
      value={text ?? value ?? ''}
      onFocus={(e) => {
        e.target.select();
        onFocus?.(e);
      }}
      onChange={(e) => {
        const clean = e.target.value.replace(/^(-?)0+(?=\d)/, '$1');
        if (clean !== e.target.value) e.target.value = clean;
        setText(clean);
        onChange?.(e);
      }}
      onBlur={(e) => {
        setText(null);
        onBlur?.(e);
      }}
    />
  );
}
