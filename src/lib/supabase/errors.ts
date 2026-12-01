// SQLSTATE the workspace bid and quote functions raise when the caller's
// version is stale. PostgREST answers it with HTTP 409 and does not retry it
// (unlike 40001, which it retries without limit).
// See supabase/migrations/20261201170000_stop_conflict_retry_loop.sql.
export const VERSION_CONFLICT = "PT409"
