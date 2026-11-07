-- Prevent duplicate welcome messages when the same user logs in concurrently.
SET @index_exists = (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'mail_queue'
      AND index_name = 'uq_mail_queue_user_kind'
);
SET @alter_sql = IF(
    @index_exists = 0,
    'ALTER TABLE mail_queue ADD UNIQUE KEY uq_mail_queue_user_kind (user_id, kind)',
    'SELECT 1'
);
PREPARE alter_statement FROM @alter_sql;
EXECUTE alter_statement;
DEALLOCATE PREPARE alter_statement;
