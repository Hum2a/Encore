-- Row Level Security policies for Encore (Phase 4).
-- Applied by `npm run db:force-rls` after migrations.

-- Application role (non-superuser) — RLS applies when API uses SET LOCAL ROLE encore_app.
DO $$ BEGIN
  CREATE ROLE encore_app NOLOGIN NOINHERIT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

GRANT USAGE ON SCHEMA public TO encore_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO encore_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO encore_app;
GRANT encore_app TO CURRENT_USER;

-- Sessions: anyone can insert (bootstrap); reads/updates scoped to caller.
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

-- Users: insert on sign-up; reads/updates scoped to caller.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS users_insert ON users;
DROP POLICY IF EXISTS users_self ON users;
CREATE POLICY users_insert ON users FOR INSERT WITH CHECK (true);
CREATE POLICY users_self ON users FOR SELECT USING (
  id = NULLIF(current_setting('app.current_user', true), '')::uuid
);

-- Plays: session or linked user.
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
  OR (
    user_id IS NOT NULL
    AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
  )
);

-- Streaks: session or linked user.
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
  OR (
    user_id IS NOT NULL
    AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
  )
);

-- Reference data: read-only when a session identity is set.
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

-- Auth tokens: bootstrap insert + service bypass for verify/delete.
ALTER TABLE auth_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_tokens FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS auth_tokens_insert ON auth_tokens;
DROP POLICY IF EXISTS auth_tokens_deny ON auth_tokens;
DROP POLICY IF EXISTS auth_tokens_service ON auth_tokens;
CREATE POLICY auth_tokens_insert ON auth_tokens FOR INSERT WITH CHECK (true);
CREATE POLICY auth_tokens_service ON auth_tokens FOR ALL USING (
  current_setting('app.bypass_rls', true) = 'on'
) WITH CHECK (current_setting('app.bypass_rls', true) = 'on');
