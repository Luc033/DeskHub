\set ON_ERROR_STOP on
BEGIN;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC,deskhub_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC,deskhub_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO deskhub_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO deskhub_backup;
GRANT SELECT,INSERT,UPDATE,DELETE ON "DescriptionShortcut","Message","Shortcut","Link",quicklinks,"EmojiVisual","Emoji","Attendance",notes,alerts,categories,"DailyKpi","UserKpiSetting","CnpjSnapshot","CnpjMiss",dh_search,users TO deskhub_app;
GRANT SELECT,INSERT,UPDATE ON "ConsolePreference","BibleTranslation","BibleVerse","BibleHistory","BibleControl","AutomationStudio","AuthSession","SystemSetting","AiSetting","CnpjGovernor" TO deskhub_app;
GRANT SELECT,INSERT ON "SecurityEvent" TO deskhub_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO deskhub_app;
GRANT EXECUTE ON FUNCTION dh_fold(text),dh_document("Attendance"),dh_sync(),dh_snapshot_immutable() TO deskhub_app;
COMMIT;
