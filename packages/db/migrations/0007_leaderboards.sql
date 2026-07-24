-- Leaderboards: profiles, daily ranks, streaks mirror, friendships; plays.hints_used

ALTER TABLE "plays" ADD COLUMN IF NOT EXISTS "hints_used" integer;--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "public"."friendship_status" AS ENUM('pending', 'accepted', 'blocked');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "leaderboard_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"opt_in" boolean DEFAULT false NOT NULL,
	"opted_at" timestamp with time zone,
	"hidden" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "leaderboard_profiles" ADD CONSTRAINT "leaderboard_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "leaderboard_daily" (
	"game_id" text NOT NULL,
	"date" date NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"user_id" uuid NOT NULL,
	"elapsed_ms" integer NOT NULL,
	"hints_used" integer DEFAULT 0 NOT NULL,
	"play_id" uuid,
	"completed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "leaderboard_daily_pkey" PRIMARY KEY("game_id","date","difficulty","user_id")
);--> statement-breakpoint
ALTER TABLE "leaderboard_daily" ADD CONSTRAINT "leaderboard_daily_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_daily_rank_idx" ON "leaderboard_daily" USING btree ("game_id","date","difficulty","elapsed_ms","hints_used","completed_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "leaderboard_streaks" (
	"game_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"current_streak" integer DEFAULT 0 NOT NULL,
	"max_streak" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leaderboard_streaks_pkey" PRIMARY KEY("game_id","user_id")
);--> statement-breakpoint
ALTER TABLE "leaderboard_streaks" ADD CONSTRAINT "leaderboard_streaks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_streaks_current_idx" ON "leaderboard_streaks" USING btree ("game_id","current_streak");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_streaks_max_idx" ON "leaderboard_streaks" USING btree ("game_id","max_streak");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "friendships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requester_id" uuid NOT NULL,
	"addressee_id" uuid NOT NULL,
	"status" "friendship_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "friendships_no_self" CHECK ("requester_id" <> "addressee_id")
);--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_requester_id_users_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_addressee_id_users_id_fk" FOREIGN KEY ("addressee_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "friendships_pair_uidx" ON "friendships" USING btree ("requester_id","addressee_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "friendships_addressee_idx" ON "friendships" USING btree ("addressee_id","status");
