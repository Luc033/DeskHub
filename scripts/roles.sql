\set ON_ERROR_STOP on
\getenv app APP_DB_PASSWORD
\getenv migrate MIGRATION_DB_PASSWORD
\getenv backup BACKUP_DB_PASSWORD
BEGIN;
SET LOCAL password_encryption='scram-sha-256';
CREATE ROLE deskhub_migrator LOGIN PASSWORD :'migrate';
CREATE ROLE deskhub_app LOGIN PASSWORD :'app';
CREATE ROLE deskhub_backup LOGIN PASSWORD :'backup';
REVOKE ALL ON DATABASE :"DBNAME" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"DBNAME" TO deskhub_app,deskhub_backup,deskhub_migrator;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO deskhub_app,deskhub_backup;
GRANT USAGE,CREATE ON SCHEMA public TO deskhub_migrator;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
DO $$
DECLARE obj record;
BEGIN
 IF EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND
   (relrowsecurity OR relname NOT IN ('DescriptionShortcut','Message','Shortcut','Link','quicklinks','EmojiVisual','Emoji','Attendance','notes','alerts','categories','DailyKpi','UserKpiSetting','CnpjSnapshot','CnpjMiss','dh_search','users','AuthSession','SystemSetting','AiSetting','CnpjGovernor','AutomationStudio','SecurityEvent','_prisma_migrations'))) THEN
    RAISE EXCEPTION 'Revisar inventário ou RLS antes de continuar';
 END IF;
 FOR obj IN SELECT oid::regclass AS name FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'
 LOOP
    EXECUTE format('ALTER TABLE %s OWNER TO deskhub_migrator', obj.name);
 END LOOP;
 FOR obj IN SELECT oid::regprocedure AS name FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('dh_fold','dh_document','dh_sync','dh_snapshot_immutable')
 LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO deskhub_migrator',obj.name);
 END LOOP;
END $$;
ALTER DEFAULT PRIVILEGES FOR ROLE deskhub_migrator IN SCHEMA public GRANT SELECT ON TABLES TO deskhub_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE deskhub_migrator IN SCHEMA public GRANT SELECT ON SEQUENCES TO deskhub_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE deskhub_migrator REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
COMMIT;
