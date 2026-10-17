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
GRANT SELECT ON TABLE glyph_daily_overrides TO encore_app;

REVOKE ALL PRIVILEGES ON TABLE auth_session, auth_account, auth_verification FROM encore_app;
REVOKE ALL PRIVILEGES ON TABLE admin_audit, email_events, auth_login_attempts, two_factor, passkey FROM encore_app;
REVOKE ALL PRIVILEGES ON TABLE contact_submissions, contact_notify_emails FROM encore_app;
REVOKE ALL PRIVILEGES ON TABLE stripe_webhook_events FROM encore_app;
REVOKE ALL PRIVILEGES ON TABLE
  analytics_visitors, analytics_devices, analytics_events, analytics_play_paths,
  analytics_daily_rollups, analytics_bot_rejects, analytics_alert_state
FROM encore_app;

-- Analytics ingest uses verified session + owner/service pool (withAdminDb).
-- encore_app must not read raw IPs or mutate analytics tables directly.
GRANT INSERT, SELECT, UPDATE ON TABLE analytics_visitors, analytics_devices TO encore_app;
GRANT INSERT ON TABLE analytics_events, analytics_play_paths TO encore_app;
-- Column lock: raw IP never readable by encore_app.
REVOKE SELECT (ip_raw) ON TABLE analytics_events FROM encore_app;
REVOKE UPDATE (ip_raw) ON TABLE analytics_events FROM encore_app;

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

ALTER TABLE glyph_daily_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE glyph_daily_overrides FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS glyph_daily_overrides_read ON glyph_daily_overrides;
DROP POLICY IF EXISTS glyph_daily_overrides_service ON glyph_daily_overrides;
CREATE POLICY glyph_daily_overrides_read ON glyph_daily_overrides FOR SELECT TO encore_app USING (
  NULLIF(current_setting('app.current_session', true), '') IS NOT NULL
);
CREATE POLICY glyph_daily_overrides_service ON glyph_daily_overrides FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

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

-- Feedback diagnostics inherit staff-only contact access; no play-role grants.
ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_submissions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS contact_submissions_service ON contact_submissions;
DROP POLICY IF EXISTS contact_submissions_deny_app ON contact_submissions;
CREATE POLICY contact_submissions_service ON contact_submissions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY contact_submissions_deny_app ON contact_submissions AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE contact_notify_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_notify_emails FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS contact_notify_emails_service ON contact_notify_emails;
DROP POLICY IF EXISTS contact_notify_emails_deny_app ON contact_notify_emails;
CREATE POLICY contact_notify_emails_service ON contact_notify_emails FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY contact_notify_emails_deny_app ON contact_notify_emails AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE auth_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_login_attempts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS auth_login_attempts_service ON auth_login_attempts;
DROP POLICY IF EXISTS auth_login_attempts_deny_app ON auth_login_attempts;
CREATE POLICY auth_login_attempts_service ON auth_login_attempts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY auth_login_attempts_deny_app ON auth_login_attempts AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE two_factor ENABLE ROW LEVEL SECURITY;
ALTER TABLE two_factor FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS two_factor_service ON two_factor;
DROP POLICY IF EXISTS two_factor_deny_app ON two_factor;
CREATE POLICY two_factor_service ON two_factor FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY two_factor_deny_app ON two_factor AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE passkey ENABLE ROW LEVEL SECURITY;
ALTER TABLE passkey FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS passkey_service ON passkey;
DROP POLICY IF EXISTS passkey_deny_app ON passkey;
CREATE POLICY passkey_service ON passkey FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY passkey_deny_app ON passkey AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

-- ── Analytics (visitor-scoped writes for encore_app; service reads for admin) ─
ALTER TABLE analytics_visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_visitors FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS analytics_visitors_tenant ON analytics_visitors;
DROP POLICY IF EXISTS analytics_visitors_insert ON analytics_visitors;
DROP POLICY IF EXISTS analytics_visitors_service ON analytics_visitors;
CREATE POLICY analytics_visitors_insert ON analytics_visitors FOR INSERT TO encore_app
  WITH CHECK (true);
CREATE POLICY analytics_visitors_tenant ON analytics_visitors FOR ALL TO encore_app
  USING (
    id = NULLIF(current_setting('app.current_visitor', true), '')::uuid
    OR (
      user_id IS NOT NULL
      AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
    )
  )
  WITH CHECK (
    id = NULLIF(current_setting('app.current_visitor', true), '')::uuid
  );
CREATE POLICY analytics_visitors_service ON analytics_visitors FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

ALTER TABLE analytics_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_devices FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS analytics_devices_tenant ON analytics_devices;
DROP POLICY IF EXISTS analytics_devices_service ON analytics_devices;
CREATE POLICY analytics_devices_tenant ON analytics_devices FOR ALL TO encore_app
  USING (visitor_id = NULLIF(current_setting('app.current_visitor', true), '')::uuid)
  WITH CHECK (visitor_id = NULLIF(current_setting('app.current_visitor', true), '')::uuid);
CREATE POLICY analytics_devices_service ON analytics_devices FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS analytics_events_insert ON analytics_events;
DROP POLICY IF EXISTS analytics_events_service ON analytics_events;
CREATE POLICY analytics_events_insert ON analytics_events FOR INSERT TO encore_app
  WITH CHECK (
    visitor_id = NULLIF(current_setting('app.current_visitor', true), '')::uuid
    AND (
      session_id IS NULL
      OR session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
    )
  );
CREATE POLICY analytics_events_service ON analytics_events FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

ALTER TABLE analytics_play_paths ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_play_paths FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS analytics_play_paths_insert ON analytics_play_paths;
DROP POLICY IF EXISTS analytics_play_paths_service ON analytics_play_paths;
CREATE POLICY analytics_play_paths_insert ON analytics_play_paths FOR INSERT TO encore_app
  WITH CHECK (visitor_id = NULLIF(current_setting('app.current_visitor', true), '')::uuid);
CREATE POLICY analytics_play_paths_service ON analytics_play_paths FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

ALTER TABLE analytics_daily_rollups ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_daily_rollups FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS analytics_daily_rollups_service ON analytics_daily_rollups;
DROP POLICY IF EXISTS analytics_daily_rollups_deny_app ON analytics_daily_rollups;
CREATE POLICY analytics_daily_rollups_service ON analytics_daily_rollups FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY analytics_daily_rollups_deny_app ON analytics_daily_rollups AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE analytics_bot_rejects ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_bot_rejects FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS analytics_bot_rejects_service ON analytics_bot_rejects;
DROP POLICY IF EXISTS analytics_bot_rejects_deny_app ON analytics_bot_rejects;
CREATE POLICY analytics_bot_rejects_service ON analytics_bot_rejects FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY analytics_bot_rejects_deny_app ON analytics_bot_rejects AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

ALTER TABLE analytics_alert_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_alert_state FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS analytics_alert_state_service ON analytics_alert_state;
DROP POLICY IF EXISTS analytics_alert_state_deny_app ON analytics_alert_state;
CREATE POLICY analytics_alert_state_service ON analytics_alert_state FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY analytics_alert_state_deny_app ON analytics_alert_state AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

-- Leaderboards (also in 0007_leaderboards.sql; reapplied on migrate for FORCE RLS hygiene)
ALTER TABLE leaderboard_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_profiles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leaderboard_profiles_select ON leaderboard_profiles;
CREATE POLICY leaderboard_profiles_select ON leaderboard_profiles FOR SELECT TO encore_app USING (
  (opt_in = true AND hidden = false)
  OR user_id::text = current_setting('app.current_user', true)
);
DROP POLICY IF EXISTS leaderboard_profiles_write ON leaderboard_profiles;
CREATE POLICY leaderboard_profiles_write ON leaderboard_profiles FOR ALL TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  user_id::text = current_setting('app.current_user', true)
);

ALTER TABLE leaderboard_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_daily FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leaderboard_daily_select ON leaderboard_daily;
CREATE POLICY leaderboard_daily_select ON leaderboard_daily FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
  OR EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_daily.user_id AND p.opt_in = true AND p.hidden = false
  )
);
DROP POLICY IF EXISTS leaderboard_daily_write ON leaderboard_daily;
CREATE POLICY leaderboard_daily_write ON leaderboard_daily FOR ALL TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  user_id::text = current_setting('app.current_user', true)
  AND EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_daily.user_id AND p.opt_in = true AND p.hidden = false
  )
);

ALTER TABLE leaderboard_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_streaks FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leaderboard_streaks_select ON leaderboard_streaks;
CREATE POLICY leaderboard_streaks_select ON leaderboard_streaks FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
  OR EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_streaks.user_id AND p.opt_in = true AND p.hidden = false
  )
);
DROP POLICY IF EXISTS leaderboard_streaks_write ON leaderboard_streaks;
CREATE POLICY leaderboard_streaks_write ON leaderboard_streaks FOR ALL TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  user_id::text = current_setting('app.current_user', true)
  AND EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_streaks.user_id AND p.opt_in = true AND p.hidden = false
  )
);

ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS friendships_tenant ON friendships;
CREATE POLICY friendships_tenant ON friendships FOR ALL TO encore_app USING (
  requester_id::text = current_setting('app.current_user', true)
  OR addressee_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  requester_id::text = current_setting('app.current_user', true)
  OR addressee_id::text = current_setting('app.current_user', true)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON leaderboard_profiles TO encore_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON leaderboard_daily TO encore_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON leaderboard_streaks TO encore_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON friendships TO encore_app;

ALTER TABLE leaderboard_catalogue ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_catalogue FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leaderboard_catalogue_select ON leaderboard_catalogue;
CREATE POLICY leaderboard_catalogue_select ON leaderboard_catalogue FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
  OR EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_catalogue.user_id AND p.opt_in = true AND p.hidden = false
  )
);
DROP POLICY IF EXISTS leaderboard_catalogue_write ON leaderboard_catalogue;
CREATE POLICY leaderboard_catalogue_write ON leaderboard_catalogue FOR ALL TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  user_id::text = current_setting('app.current_user', true)
  AND EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_catalogue.user_id AND p.opt_in = true AND p.hidden = false
  )
);

ALTER TABLE leaderboard_catalogue_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_catalogue_stats FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leaderboard_catalogue_stats_select ON leaderboard_catalogue_stats;
CREATE POLICY leaderboard_catalogue_stats_select ON leaderboard_catalogue_stats FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
  OR EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_catalogue_stats.user_id AND p.opt_in = true AND p.hidden = false
  )
);
DROP POLICY IF EXISTS leaderboard_catalogue_stats_write ON leaderboard_catalogue_stats;
CREATE POLICY leaderboard_catalogue_stats_write ON leaderboard_catalogue_stats FOR ALL TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  user_id::text = current_setting('app.current_user', true)
  AND EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_catalogue_stats.user_id AND p.opt_in = true AND p.hidden = false
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON leaderboard_catalogue TO encore_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON leaderboard_catalogue_stats TO encore_app;

-- ── Billing (Encore Premium): users SELECT own; writes via owner/webhook ─────
ALTER TABLE billing_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_customers FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS billing_customers_select ON billing_customers;
DROP POLICY IF EXISTS billing_customers_service ON billing_customers;
DROP POLICY IF EXISTS billing_customers_deny_write_app ON billing_customers;
CREATE POLICY billing_customers_service ON billing_customers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY billing_customers_select ON billing_customers FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
);
CREATE POLICY billing_customers_deny_write_app ON billing_customers AS RESTRICTIVE FOR INSERT TO encore_app
  WITH CHECK (false);
-- Restrictive UPDATE/DELETE for encore_app
DROP POLICY IF EXISTS billing_customers_deny_update_app ON billing_customers;
DROP POLICY IF EXISTS billing_customers_deny_delete_app ON billing_customers;
CREATE POLICY billing_customers_deny_update_app ON billing_customers AS RESTRICTIVE FOR UPDATE TO encore_app
  USING (false);
CREATE POLICY billing_customers_deny_delete_app ON billing_customers AS RESTRICTIVE FOR DELETE TO encore_app
  USING (false);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS subscriptions_select ON subscriptions;
DROP POLICY IF EXISTS subscriptions_service ON subscriptions;
DROP POLICY IF EXISTS subscriptions_deny_insert_app ON subscriptions;
DROP POLICY IF EXISTS subscriptions_deny_update_app ON subscriptions;
DROP POLICY IF EXISTS subscriptions_deny_delete_app ON subscriptions;
CREATE POLICY subscriptions_service ON subscriptions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY subscriptions_select ON subscriptions FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
);
CREATE POLICY subscriptions_deny_insert_app ON subscriptions AS RESTRICTIVE FOR INSERT TO encore_app
  WITH CHECK (false);
CREATE POLICY subscriptions_deny_update_app ON subscriptions AS RESTRICTIVE FOR UPDATE TO encore_app
  USING (false);
CREATE POLICY subscriptions_deny_delete_app ON subscriptions AS RESTRICTIVE FOR DELETE TO encore_app
  USING (false);

ALTER TABLE stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_webhook_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stripe_webhook_events_service ON stripe_webhook_events;
DROP POLICY IF EXISTS stripe_webhook_events_deny_app ON stripe_webhook_events;
CREATE POLICY stripe_webhook_events_service ON stripe_webhook_events FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY stripe_webhook_events_deny_app ON stripe_webhook_events AS RESTRICTIVE FOR ALL TO encore_app
  USING (false) WITH CHECK (false);

GRANT SELECT ON billing_customers, subscriptions TO encore_app;

-- ── user progress (catalogue + in-progress boards) ─────────────────────────
ALTER TABLE user_catalogue_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_catalogue_progress FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_catalogue_progress_self ON user_catalogue_progress;
DROP POLICY IF EXISTS user_catalogue_progress_service ON user_catalogue_progress;
CREATE POLICY user_catalogue_progress_self ON user_catalogue_progress FOR ALL TO encore_app
  USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY user_catalogue_progress_service ON user_catalogue_progress FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

ALTER TABLE user_play_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_play_states FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_play_states_self ON user_play_states;
DROP POLICY IF EXISTS user_play_states_service ON user_play_states;
CREATE POLICY user_play_states_self ON user_play_states FOR ALL TO encore_app
  USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY user_play_states_service ON user_play_states FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_catalogue_progress, user_play_states TO encore_app;


-- ── Summit battles (0016_summit_battle.sql) ─────────────────────────────────
-- battle_results: own session/user rows; inserts only for the current session.
-- No UPDATE/DELETE for the play role (results are final).
ALTER TABLE battle_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE battle_results FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS battle_results_select ON battle_results;
DROP POLICY IF EXISTS battle_results_insert ON battle_results;
DROP POLICY IF EXISTS battle_results_service ON battle_results;
CREATE POLICY battle_results_select ON battle_results FOR SELECT TO encore_app USING (
  session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
  OR (
    user_id IS NOT NULL
    AND user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
  )
);
CREATE POLICY battle_results_insert ON battle_results FOR INSERT TO encore_app WITH CHECK (
  session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
  AND (
    user_id IS NULL
    OR user_id = NULLIF(current_setting('app.current_user', true), '')::uuid
  )
);
CREATE POLICY battle_results_service ON battle_results FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

-- leaderboard_battle_daily / _season mirror leaderboard_daily: public select of
-- opted-in, non-hidden profiles (and non-hidden entries); writes for self only.
ALTER TABLE leaderboard_battle_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_battle_daily FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leaderboard_battle_daily_select ON leaderboard_battle_daily;
DROP POLICY IF EXISTS leaderboard_battle_daily_write ON leaderboard_battle_daily;
DROP POLICY IF EXISTS leaderboard_battle_daily_service ON leaderboard_battle_daily;
CREATE POLICY leaderboard_battle_daily_select ON leaderboard_battle_daily FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
  OR (
    hidden = false
    AND EXISTS (
      SELECT 1 FROM leaderboard_profiles p
      WHERE p.user_id = leaderboard_battle_daily.user_id AND p.opt_in = true AND p.hidden = false
    )
  )
);
CREATE POLICY leaderboard_battle_daily_write ON leaderboard_battle_daily FOR ALL TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  user_id::text = current_setting('app.current_user', true)
  AND hidden = false
  AND EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_battle_daily.user_id AND p.opt_in = true AND p.hidden = false
  )
);
CREATE POLICY leaderboard_battle_daily_service ON leaderboard_battle_daily FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

ALTER TABLE leaderboard_battle_season ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_battle_season FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leaderboard_battle_season_select ON leaderboard_battle_season;
DROP POLICY IF EXISTS leaderboard_battle_season_write ON leaderboard_battle_season;
DROP POLICY IF EXISTS leaderboard_battle_season_service ON leaderboard_battle_season;
CREATE POLICY leaderboard_battle_season_select ON leaderboard_battle_season FOR SELECT TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
  OR EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_battle_season.user_id AND p.opt_in = true AND p.hidden = false
  )
);
CREATE POLICY leaderboard_battle_season_write ON leaderboard_battle_season FOR ALL TO encore_app USING (
  user_id::text = current_setting('app.current_user', true)
) WITH CHECK (
  user_id::text = current_setting('app.current_user', true)
  AND EXISTS (
    SELECT 1 FROM leaderboard_profiles p
    WHERE p.user_id = leaderboard_battle_season.user_id AND p.opt_in = true AND p.hidden = false
  )
);
CREATE POLICY leaderboard_battle_season_service ON leaderboard_battle_season FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

-- battle_daily_stats: aggregates with no user data. Public read; the play role
-- cannot write it, only count its own official battle through the function.
ALTER TABLE battle_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE battle_daily_stats FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS battle_daily_stats_read ON battle_daily_stats;
DROP POLICY IF EXISTS battle_daily_stats_service ON battle_daily_stats;
CREATE POLICY battle_daily_stats_read ON battle_daily_stats FOR SELECT TO encore_app USING (true);
CREATE POLICY battle_daily_stats_service ON battle_daily_stats FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');

GRANT SELECT, INSERT ON battle_results TO encore_app;
REVOKE UPDATE, DELETE ON battle_results FROM encore_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON leaderboard_battle_daily, leaderboard_battle_season TO encore_app;
GRANT SELECT ON battle_daily_stats TO encore_app;
REVOKE INSERT, UPDATE, DELETE ON battle_daily_stats FROM encore_app;
REVOKE ALL ON FUNCTION record_battle_daily_stats(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_battle_daily_stats(uuid) TO encore_app;

-- summit_daily_overrides (0017): staff-authored Summit dailies. The play path
-- reads (GET /v1/puzzles/:game); writes go through the owner pool (admin, audited).
ALTER TABLE summit_daily_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE summit_daily_overrides FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS summit_daily_overrides_read ON summit_daily_overrides;
DROP POLICY IF EXISTS summit_daily_overrides_service ON summit_daily_overrides;
CREATE POLICY summit_daily_overrides_read ON summit_daily_overrides FOR SELECT TO encore_app USING (
  NULLIF(current_setting('app.current_session', true), '') IS NOT NULL
);
CREATE POLICY summit_daily_overrides_service ON summit_daily_overrides FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');
GRANT SELECT ON summit_daily_overrides TO encore_app;
REVOKE INSERT, UPDATE, DELETE ON summit_daily_overrides FROM encore_app;

-- user_badges (0018): a signed-in player's own badges. The play path reads and
-- inserts its own rows (awarded server-side from verified results); no UPDATE
-- or DELETE (account purge cascades through users).
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_badges_select ON user_badges;
DROP POLICY IF EXISTS user_badges_insert ON user_badges;
DROP POLICY IF EXISTS user_badges_service ON user_badges;
CREATE POLICY user_badges_select ON user_badges FOR SELECT TO encore_app
  USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY user_badges_insert ON user_badges FOR INSERT TO encore_app
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY user_badges_service ON user_badges FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');
GRANT SELECT, INSERT ON user_badges TO encore_app;
REVOKE UPDATE, DELETE ON user_badges FROM encore_app;

-- Staff sources never enter the play role or alter frozen battle snapshots.
ALTER TABLE summit_pool_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE summit_pool_drafts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS summit_pool_drafts_service ON summit_pool_drafts;
CREATE POLICY summit_pool_drafts_service ON summit_pool_drafts FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');
REVOKE ALL ON summit_pool_drafts FROM PUBLIC, encore_app;

