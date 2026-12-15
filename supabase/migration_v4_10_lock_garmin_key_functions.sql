-- v4.10 安全修正（已於 2026-12-15 套用至正式庫）：Garmin 金鑰設定／清除函式只允許後端（service_role）呼叫
REVOKE ALL ON FUNCTION public.set_athlete_garmin_key(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clear_athlete_garmin_key(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_athlete_garmin_key(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.clear_athlete_garmin_key(uuid) TO service_role;
