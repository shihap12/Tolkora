SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'idempotency_keys'
      AND column_name = 'response_body'
);
SET @alter_sql = IF(
    @column_exists = 0,
    'ALTER TABLE idempotency_keys ADD COLUMN response_body TEXT NULL',
    'SELECT 1'
);
PREPARE alter_statement FROM @alter_sql;
EXECUTE alter_statement;
DEALLOCATE PREPARE alter_statement;
