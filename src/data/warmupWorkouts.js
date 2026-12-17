/** 內建熱身與收操。內容整理自原本的熱身文字，量是起始值，教練可以複製去改 */
const ALL = ['distance', 'sprint', 'jumps'];
const m = (name, sets, amount, unit, cue = '', run = false) => ({ name, sets, amount, unit, cue, run });
const jog = (amount) => m('慢跑', 1, amount, 'm', '能聊天的速度', true);
const strides = (sets, amount) => m('漸速跑', sets, amount, 'm', '慢慢加快，不用到全力，走回來', true);

export const WARMUP_SPECS = [
  { id: 'wu-speed', code: 'U01', name: '速度課前熱身', roles: ['warmup'], groupIds: ['sprint', 'jumps'], items: [jog(800), m('前後、左右擺腿', 1, 10, 'per_side'), m('弓步轉體', 1, 5, 'per_side', '膝蓋對準腳尖'), m('A Skip', 2, 20, 'm', '腳踩在身體正下方'), m('高抬腿', 2, 20, 'm'), m('直膝跑', 2, 20, 'm'), strides(3, 60)] },
  { id: 'wu-interval', code: 'U02', name: '間歇課前熱身', roles: ['warmup'], groupIds: ['distance'], items: [jog(1600), m('前後、左右擺腿', 1, 10, 'per_side'), m('弓步走', 1, 8, 'per_side'), m('A Skip', 2, 20, 'm', '腳踩在身體正下方'), strides(4, 80)] },
  { id: 'wu-strength', code: 'U03', name: '重量訓練前熱身', roles: ['warmup'], groupIds: ALL, items: [m('跳繩或慢跑', 1, 3, 'min'), m('髖關節繞環', 1, 8, 'per_side'), m('徒手深蹲', 2, 10, 'reps', '蹲到能站穩的深度'), m('臀橋', 2, 10, 'reps', '頂端停 1 秒'), m('每個主要動作先做輕重量', 2, 8, 'reps', '第二組比第一組重一點')] },
  { id: 'wu-jump', code: 'U04', name: '跳部專項前熱身', roles: ['warmup'], groupIds: ['jumps'], items: [jog(800), m('前後、左右擺腿', 1, 10, 'per_side'), m('腳踝繞環', 1, 10, 'per_side'), m('A Skip', 2, 20, 'm', '腳踩在身體正下方'), m('腳踝彈跳', 2, 10, 'reps', '輕輕彈，膝蓋少彎'), strides(3, 40)] },
  { id: 'wu-morning', code: 'U05', name: '晨練短版熱身', roles: ['warmup'], groupIds: ALL, items: [jog(1200), m('前後、左右擺腿', 1, 10, 'per_side'), m('高抬腿', 1, 20, 'm'), strides(2, 60)] },
  { id: 'cd-easy', code: 'U06', name: '緩和跑＋伸展', roles: ['cooldown'], groupIds: ALL, items: [m('緩和跑', 1, 800, 'm', '越跑越慢', true), m('走路', 1, 3, 'min'), m('腿後伸展', 1, 30, 'seconds', '左右都做'), m('大腿前側伸展', 1, 30, 'seconds', '左右都做'), m('小腿伸展', 1, 30, 'seconds', '左右都做')] },
];
