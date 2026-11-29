-- Indexes for the hot paths when thousands of users are active (all additive, safe to re-run).
-- usage_ledger: per-user balance for the current period  (WHERE user_id=? AND created_at>=?)
CREATE INDEX IF NOT EXISTS ix_ledger_user_created ON usage_ledger (user_id, created_at);
-- call_sessions: orphan settlement  (WHERE status='active' AND started_at < ...)
CREATE INDEX IF NOT EXISTS ix_calls_status_started ON call_sessions (status, started_at);
-- sessions: idle cleanup  (WHERE last_activity < ?)
CREATE INDEX IF NOT EXISTS ix_sessions_last_activity ON sessions (last_activity);
-- rate_limits: periodic purge of old buckets  (WHERE window_start < ?)
CREATE INDEX IF NOT EXISTS ix_rate_window ON rate_limits (window_start);
