-- Catalogue leaderboards: per-token bests + aggregate clears

CREATE TABLE IF NOT EXISTS "leaderboard_catalogue" (
	"game_id" text NOT NULL,
	"catalog_version" text NOT NULL,
	"token" text NOT NULL,
	"user_id" uuid NOT NULL,
	"elapsed_ms" integer NOT NULL,
	"hints_used" integer DEFAULT 0 NOT NULL,
	"play_id" uuid,
	"completed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "leaderboard_catalogue_pkey" PRIMARY KEY("game_id","catalog_version","token","user_id")
);--> statement-breakpoint
ALTER TABLE "leaderboard_catalogue" ADD CONSTRAINT "leaderboard_catalogue_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_catalogue_rank_idx" ON "leaderboard_catalogue" USING btree ("game_id","catalog_version","token","elapsed_ms","hints_used","completed_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "leaderboard_catalogue_stats" (
	"game_id" text NOT NULL,
	"catalog_version" text NOT NULL,
	"user_id" uuid NOT NULL,
	"clears" integer DEFAULT 0 NOT NULL,
	"best_time_sum_ms" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leaderboard_catalogue_stats_pkey" PRIMARY KEY("game_id","catalog_version","user_id")
);--> statement-breakpoint
ALTER TABLE "leaderboard_catalogue_stats" ADD CONSTRAINT "leaderboard_catalogue_stats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_catalogue_stats_clears_idx" ON "leaderboard_catalogue_stats" USING btree ("game_id","catalog_version","clears");
