import { useOptionalConfig } from '../../contexts/ConfigContext';
import { normalizeTrackLength } from '../../engine/core/trackLaps';

/** 學校操場一圈幾公尺（設定頁可改）。每個顯示每圈秒數的地方都從這裡拿，不要各自寫死 200 */
export const useTrackLength = () => normalizeTrackLength(useOptionalConfig()?.appConfig?.track_length_m);
