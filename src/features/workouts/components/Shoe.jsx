/** 鞋印，腳尖朝右（前進方向）；右腳是左腳的鏡像。outline 是虛線外框，用來表示小跳 */
export default function Shoe({ x, y, mirror = false, scale = 1, color, outline = false }) {
  const paint = outline
    ? { fill: color, fillOpacity: 0.12, stroke: color, strokeWidth: 2 / scale, strokeDasharray: `${3.5 / scale} ${2.5 / scale}` }
    : { fill: color };
  return (
    <g transform={`translate(${x} ${y}) scale(${scale} ${mirror ? -scale : scale})`} {...paint}>
      <path d="M-3-5C3-7 13-7 14-1 15 5 6 6-2 4-5 3-5-4-3-5Z" />
      <path d="M-14-4C-9-6-7-5-7-1-7 4-9 5-13 4-17 3-17-3-14-4Z" />
    </g>
  );
}

// 藍＝左腳、橘＝右腳，全站固定；不知道起跳腳時（T 起跳腳、S 擺動腳）用中性色，避免誤認成左右
export const FOOT_COLOR = {
  L: 'rgb(var(--fg-sky))', R: 'rgb(var(--fg-sand))', B: 'rgb(var(--fg-ink))',
  T: 'rgb(var(--fg-ink))', S: 'rgb(var(--fg-muted))',
};
