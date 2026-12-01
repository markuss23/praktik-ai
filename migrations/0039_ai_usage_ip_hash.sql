-- Migration: 0039 - HMAC IP adresy v ai_usage
-- Description: Sloupec ip_hash pro limit dotazů nepřihlášených návštěvníků ve veřejném wiki chatu.
-- Requires existing tables: ai_usage
-- Idempotentní — lze spustit opakovaně, každý krok hlásí RAISE NOTICE.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_usage' AND column_name = 'ip_hash'
  ) THEN
    ALTER TABLE ai_usage ADD COLUMN ip_hash VARCHAR(64);
    RAISE NOTICE '[0039] Sloupec ai_usage.ip_hash přidán';
  ELSE
    RAISE NOTICE '[0039] Sloupec ai_usage.ip_hash už existuje — přeskočeno';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'ix_ai_usage_ip_hash_created'
  ) THEN
    CREATE INDEX ix_ai_usage_ip_hash_created
      ON ai_usage (ip_hash, created_at)
      WHERE ip_hash IS NOT NULL;
    RAISE NOTICE '[0039] Index ix_ai_usage_ip_hash_created vytvořen';
  ELSE
    RAISE NOTICE '[0039] Index ix_ai_usage_ip_hash_created už existuje — přeskočeno';
  END IF;
END $$;
