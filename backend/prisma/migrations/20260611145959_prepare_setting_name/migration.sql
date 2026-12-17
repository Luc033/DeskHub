-- A migration de 15:00 usa system_settings. Não renomear instalações já atualizadas.
DO $$
BEGIN
  IF to_regclass('"SystemSetting"') IS NOT NULL AND to_regclass('system_settings') IS NULL
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = current_schema() AND table_name = 'SystemSetting'
                       AND column_name IN ('defaultTratativaPhone','defaultTratativaTicket')) THEN
    ALTER TABLE "SystemSetting" RENAME TO system_settings;
  END IF;
END $$;
