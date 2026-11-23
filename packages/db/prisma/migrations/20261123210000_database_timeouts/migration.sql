-- Statement, lock and idle-in-transaction timeouts on the database itself (decision 1056), so a
-- runaway query, a lock nobody frees or a transaction left open can't hold a pooled connection or
-- an event's pool rows for ever. PgBouncer in transaction mode refuses these as connection
-- parameters, and a role setting would be one more thing to set by hand on every database; set
-- on the database, they reach every new session here, in the test containers and on Neon alike.
--
-- A later migration or backfill that needs longer says so for itself, first thing:
--   SET LOCAL statement_timeout = 0;
DO $$
BEGIN
  EXECUTE format(
    'ALTER DATABASE %I SET statement_timeout = %L',
    current_database(),
    '10s'
  );
  EXECUTE format('ALTER DATABASE %I SET lock_timeout = %L', current_database(), '3s');
  EXECUTE format(
    'ALTER DATABASE %I SET idle_in_transaction_session_timeout = %L',
    current_database(),
    '15s'
  );
END
$$;
