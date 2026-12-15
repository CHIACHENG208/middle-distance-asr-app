import { NAV_COPY } from './nav';
import { COMMON_COPY } from './common';
import { ATHLETE_COPY } from './athlete';

// 同意書與法規條文嚴禁放進此表（由 copyModel.test.js 守門）
export const COPY_REGISTRY = {
  ...NAV_COPY,
  ...COMMON_COPY,
  ...ATHLETE_COPY,
};
