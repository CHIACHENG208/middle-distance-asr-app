import { Navigate } from 'react-router-dom';

// v6.0 問卷已合併為每日一次回報，舊版 /athlete/precheck 連結自動導向 /athlete/checkin
export default function AthletePreCheckPage() {
  return <Navigate to="/athlete/checkin" replace />;
}
