-- Restaurar o nome utilizado pelo modelo Prisma após a migration legada.
DO $$
BEGIN
  IF to_regclass('"SystemSetting"') IS NULL AND to_regclass('system_settings') IS NOT NULL
     AND EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = current_schema() AND table_name = 'system_settings'
                   AND column_name = 'defaultTratativaTicket') THEN
    ALTER TABLE system_settings RENAME TO "SystemSetting";
  END IF;
END $$;
