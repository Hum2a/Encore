-- Beta tester membership (not a staff role). Changes require
-- set_config('app.allow_beta_change', 'on', true) in-transaction.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_beta_tester" boolean DEFAULT false NOT NULL;--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "users_beta_tester_idx" ON "users" ("is_beta_tester")
  WHERE "is_beta_tester" = true;--> statement-breakpoint

CREATE OR REPLACE FUNCTION encore_guard_user_beta()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_beta_tester IS DISTINCT FROM false
       AND current_setting('app.allow_beta_change', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'users.is_beta_tester insert must be false unless app.allow_beta_change=on';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.is_beta_tester IS DISTINCT FROM OLD.is_beta_tester
     AND current_setting('app.allow_beta_change', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'users.is_beta_tester changes require app.allow_beta_change=on';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

DROP TRIGGER IF EXISTS users_guard_beta ON "users";--> statement-breakpoint
CREATE TRIGGER users_guard_beta
  BEFORE INSERT OR UPDATE ON "users"
  FOR EACH ROW
  EXECUTE PROCEDURE encore_guard_user_beta();
