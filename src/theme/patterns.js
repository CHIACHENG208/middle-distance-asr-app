// 週期圖樣的記號 class（樣式在 src/look.css，外觀選項「週期和行事曆用圖樣」）。
// 空白：打基礎、恢復　斜線：練專項、停練　橫線：減量、段考　實心：比賽期、測驗　搭配色加粗底線：比賽
const BY_PHASE = {
  GPP: 'pt-blank',
  SPP: 'pt-slash',
  COMP: 'pt-solid',
  TAPER: 'pt-line',
  TAPER_2: 'pt-line',
  TAPER_1: 'pt-race',
  TRANS: 'pt-blank',
  REC: 'pt-blank',
};

/** 那一週用哪一種圖樣。有比賽的那週一律用比賽的 */
export function phasePattern(code, hasMeet = false) {
  return hasMeet ? 'pt-race' : BY_PHASE[code] || 'pt-blank';
}
