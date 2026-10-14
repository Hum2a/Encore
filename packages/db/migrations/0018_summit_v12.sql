-- Summit v1.2 (S12): coached results are marked, and badges for signed-in
-- players. RLS (ENABLE + FORCE) and grants live in sql/rls/policies.sql.

ALTER TABLE "battle_results" ADD COLUMN IF NOT EXISTS "coached" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "leaderboard_battle_daily" ADD COLUMN IF NOT EXISTS "coached" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_badges" (
	"user_id" uuid NOT NULL,
	"badge_id" text NOT NULL,
	"game_id" text NOT NULL,
	"play_id" uuid,
	"earned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_badges_user_id_badge_id_pk" PRIMARY KEY("user_id","badge_id")
);
--> statement-breakpoint
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
