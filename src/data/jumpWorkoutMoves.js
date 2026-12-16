/**
 * J01–J16 拆成獨立動作。原課表把好幾個動作寫成一行文字，無法單獨選用；這裡逐項列出，組數次數照原課表。
 * 寫法：動作 id:組x次@%1RM。一份課表有多個版本時取主要版本，其餘動作仍在動作庫可以選。
 */
export const JUMP_WORKOUT_MOVES = {
  j01: ['power-clean:3x5@80', 'rdl:3x5@80', 'push-press:3x5@80', 'hip-rotation:3x12', 'kb-abduction:3x8', 'triceps:3x5', 'row:3x8', 'lateral-raise:3x8'],
  j02: ['quarter-squat:3x8@80', 'row:3x8', 'hip-rotation:3x8', 'split-push-press:3x8', 'kb-swing:3x8', 'medball-slam:3x8 下', 'back-ext:3x12'],
  j03: ['half-squat:4x8@67', 'split-jump:4x12', 'trap-deadlift:4x8@67', 'double-broad:2x6', 'foot-press:4x12', 'nordic:4x10', 'hang-kick:3x6', 'single-bench:4x6', 'fly:4x12'],
  j04: ['disc-run:8x60', 'high-pull:3x5@65', 'trap-deadlift:3x5@65', 'iso-kbox:3x5', 'step-up:3x5', 'calf-raise:3x6', 'single-bench:3x8', 'row:3x6'],
  j05: ['full-squat:3x6', 'high-pull:3x5', 'back-ext:3x12', 'medball-slam:1x20 下', 'roman-iso:3x30', 'split-squat:3x6', 'drop-jump:4x3', 'hurdle-hop:4x6', 'bound:4x8'],
  j06: ['medball-side:3x6/邊', 'medball-back:4x6 下', 'kbox-squat:4x8', 'bench:4x6', 'push-press:5x6', 'nordic:4x8'],
  j07: ['split-deadlift:4x8', 'bench:4x12@67', 'landmine-rdl:4x6', 'slow-curl:4x4', 'hip-thrust:4x8', 'push-press:4x8', 'kneeling-snatch:3x6'],
  j08: ['power-clean:4x8@70', 'bench:4x8@67', 'split-squat:4x8', 'iso-calf:4x8', 'row:4x8', 'shoulder-press:3x8', 'lateral-raise:3x8'],
  j10: ['plank', 'side-plank', 'copenhagen', 'deadbug', 'anti-rotation', 'v-up', 'kneel-hip', 'saw-plank', 'reverse-crunch'],
  j12: ['toe-walk:3x15', 'wall-iso:4x20', 'pogo:4x10', 'single-hurdle:3x8'],
  j13: ['hurdle-walk:5x8', 'hurdle-under:5x8', 'hurdle-side:4x8', 'hurdle-hop:6x6', 'disc-run:6x60', 'back-ext:3x20'],
};
