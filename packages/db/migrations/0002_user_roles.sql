-- Application roles on identity users: user | admin | developer.
-- Privilege changes require set_config('app.allow_role_change', 'on', true) in-transaction.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role" text DEFAULT 'user' NOT NULL;--> statement-breakpoint

UPDATE "users" SET "role" = 'user' WHERE "role" IS NULL OR "role" NOT IN ('user', 'admin', 'developer');--> statement-breakpoint

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_role_check";--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_check" CHECK ("role" IN ('user', 'admin', 'developer'));--> statement-breakpoint

CREATE OR REPLACE FUNCTION encore_guard_user_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.role IS DISTINCT FROM 'user'
       AND current_setting('app.allow_role_change', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'users.role insert must be user unless app.allow_role_change=on';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     AND current_setting('app.allow_role_change', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'users.role changes require app.allow_role_change=on';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

DROP TRIGGER IF EXISTS users_guard_role ON "users";--> statement-breakpoint
CREATE TRIGGER users_guard_role
  BEFORE INSERT OR UPDATE ON "users"
  FOR EACH ROW
  EXECUTE PROCEDURE encore_guard_user_role();
