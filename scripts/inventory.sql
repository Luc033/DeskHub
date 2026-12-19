\set ON_ERROR_STOP on
BEGIN READ ONLY;
SELECT current_database(),current_user;
SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolcanlogin;
SELECT pg_get_userbyid(member) AS member,pg_get_userbyid(roleid) AS inherited FROM pg_auth_members;
SELECT relname,relkind,pg_get_userbyid(relowner),relrowsecurity,relacl FROM pg_class
 WHERE relnamespace='public'::regnamespace AND relkind IN ('r','S','v','m','p','f');
SELECT nspname,nspacl FROM pg_namespace WHERE nspname='public';
SELECT datacl FROM pg_database WHERE datname=current_database();
SELECT extname FROM pg_extension;
SELECT defaclrole::regrole,defaclobjtype,defaclacl FROM pg_default_acl;
SELECT proname,prosecdef,proacl FROM pg_proc WHERE pronamespace='public'::regnamespace AND prosecdef;
COMMIT;
