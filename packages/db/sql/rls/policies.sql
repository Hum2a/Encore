-- Row Level Security policies for Encore.
-- Applied by `npm run db:migrate` / `db:force-rls` after migrations.
--
-- Dual path:
--   Play APIs  → SET LOCAL ROLE encore_app + app.current_session / app.current_user
--   Identity   → table owner pool (Better Auth / role ops); never encore_app on auth_*

-- Application role (non-superuser) — RLS applies when API uses SET LOCAL ROLE encore_app.
DO $$ BEGIN
  CREATE ROLE encore_app NOLOGIN NOINHERIT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

GRANT USAGE ON SCHEMA public TO encore_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO encore_app;
GRANT encore_app TO CURRENT_USER;

-- Narrow grants: play + identity user row only. Auth secrets are never granted to encore_app.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  sessions, users, plays, streaks, puzzle_pool, daily_index
TO encore_app;

REVOKE ALL PRIVILEGES ON TABLE auth_session, auth_account, auth_verification FROM encore_app;
REVOKE ALL PRIVILEGES ON TABLE admin_audit, email_events FROM encore_app;

-- ── sessions (play identity) ───────────────────────────────────────────────
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sessions_insert ON sessions;
DROP POLICY IF EXISTS sessions_select ON sessions;
DROP POLICY IF EXISTS sessions_update ON sessions;
CREATE POLICY sessions_insert ON sessions FOR INSERT WITH CHECK (true);
CREATE POLICY sessions_select ON sessions FOR SELECT USING (
  id = NULLIF(current_setting('app.current_session', true), '')::uuid
  OR (
    user_id IS NOT NULL
    AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
  )
);
CREATE POLICY sessions_update ON sessions FOR UPDATE USING (
  id = NULLIF(current_setting('app.current_session', true), '')::uuid
);

-- ── users (identity; role changes also gated by users_guard_role trigger) ─
-- encore_app: self-scoped. Owner/service (Better Auth): full row access via users_service.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS users_insert ON users;
DROP POLICY IF EXISTS users_self ON users;
DROP POLICY IF EXISTS users_update ON users;
DROP POLICY IF EXISTS users_service ON users;
CREATE POLICY users_insert ON users FOR INSERT WITH CHECK (true);
CREATE POLICY users_self ON users FOR SELECT TO encore_app USING (
  id = NULLIF(current_setting('app.current_user', true), '')::uuid
);
CREATE POLICY users_update ON users FOR UPDATE TO encore_app
  USING (id = NULLIF(current_setting('app.current_user', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY users_service ON users FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

-- ── plays ────────────────────────────────────────────────────────────────
ALTER TABLE plays ENABLE ROW LEVEL SECURITY;
ALTER TABLE plays FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS plays_tenant ON plays;
CREATE POLICY plays_tenant ON plays FOR ALL USING (
  session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
  OR (
    user_id IS NOT NULL
    AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
  )
) WITH CHECK (
  session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
);

-- ── streaks ──────────────────────────────────────────────────────────────
ALTER TABLE streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE streaks FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS streaks_tenant ON streaks;
CREATE POLICY streaks_tenant ON streaks FOR ALL USING (
  session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
  OR (
    user_id IS NOT NULL
    AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
  )
) WITH CHECK (
  session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
);

-- ── reference (read-only for encore_app) ─────────────────────────────────
ALTER TABLE puzzle_pool ENABLE ROW LEVEL SECURITY;
ALTER TABLE puzzle_pool FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS puzzle_pool_read ON puzzle_pool;
CREATE POLICY puzzle_pool_read ON puzzle_pool FOR SELECT USING (
  NULLIF(current_setting('app.current_session', true), '') IS NOT NULL
);

ALTER TABLE daily_index ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_index FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS daily_index_read ON daily_index;
CREATE POLICY daily_index_read ON daily_index FOR SELECT USING (
  NULLIF(current_setting('app.current_session', true), '') IS NOT NULL
);

-- ── Better Auth secrets: FORCE RLS + service allow; encore_app has NO GRANT ─
-- Owner/service pool uses these policies under FORCE RLS. encore_app is blocked
-- by REVOKE (permission denied) before RLS — allow policies do not help it.
ALTER TABLE auth_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_session FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS auth_session_all ON auth_session;
DROP POLICY IF EXISTS auth_session_service ON auth_session;
DROP POLICY IF EXISTS auth_session_deny_app ON auth_session;
CREATE POLICY auth_session_service ON auth_session FOR ALL USING (true) WITH CHECK (true);
-- RESTRICTIVE policies AND with permissive ones — blocks encore_app even if service allows.
CREATE POLICY auth_session_deny_app ON auth_session AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE auth_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_account FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS auth_account_all ON auth_account;
DROP POLICY IF EXISTS auth_account_service ON auth_account;
DROP POLICY IF EXISTS auth_account_deny_app ON auth_account;
CREATE POLICY auth_account_service ON auth_account FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY auth_account_deny_app ON auth_account AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE auth_verification ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_verification FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS auth_verification_all ON auth_verification;
DROP POLICY IF EXISTS auth_verification_service ON auth_verification;
DROP POLICY IF EXISTS auth_verification_deny_app ON auth_verification;
CREATE POLICY auth_verification_service ON auth_verification FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY auth_verification_deny_app ON auth_verification AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

-- ── Admin panel tables: owner/service only (encore_app has NO GRANT) ────────
ALTER TABLE admin_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admin_audit_service ON admin_audit;
DROP POLICY IF EXISTS admin_audit_deny_app ON admin_audit;
CREATE POLICY admin_audit_service ON admin_audit FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY admin_audit_deny_app ON admin_audit AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE email_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_events_service ON email_events;
DROP POLICY IF EXISTS email_events_deny_app ON email_events;
CREATE POLICY email_events_service ON email_events FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY email_events_deny_app ON email_events AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);
