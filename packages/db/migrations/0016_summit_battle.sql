-- Summit battle results, battle leaderboards and day stats (Summit S9).
-- RLS (ENABLE + FORCE) and grants live in sql/rls/policies.sql.

CREATE TABLE IF NOT EXISTS "battle_results" (
	"play_id" uuid PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"user_id" uuid,
	"game_id" text NOT NULL,
	"challenge_version" integer NOT NULL,
	"date" date,
	"mode" text NOT NULL,
	"outcome" text NOT NULL,
	"forfeited" boolean DEFAULT false NOT NULL,
	"mons_left" smallint NOT NULL,
	"hp_permille" smallint NOT NULL,
	"turns" integer NOT NULL,
	"red_kos" smallint NOT NULL,
	"score" integer NOT NULL,
	"score_v" smallint NOT NULL,
	"lead_set_id" text NOT NULL,
	"team_set_ids" text[] NOT NULL,
	"journal" jsonb NOT NULL,
	"engine_version" text NOT NULL,
	"counted_in_stats" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "battle_results_mode_check" CHECK ("mode" IN ('daily', 'practice', 'archive')),
	CONSTRAINT "battle_results_outcome_check" CHECK ("outcome" IN ('won', 'lost', 'draw')),
	CONSTRAINT "battle_results_bounds_check" CHECK (
		"mons_left" BETWEEN 0 AND 6 AND "hp_permille" BETWEEN 0 AND 1000 AND "red_kos" BETWEEN 0 AND 6
		AND "score" BETWEEN 0 AND 1000 AND "turns" >= 0
	)
);
--> statement-breakpoint
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_play_id_plays_id_fk" FOREIGN KEY ("play_id") REFERENCES "public"."plays"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "battle_results_game_date_idx" ON "battle_results" USING btree ("game_id","date","mode");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "battle_results_user_idx" ON "battle_results" USING btree ("user_id","game_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "leaderboard_battle_daily" (
	"game_id" text NOT NULL,
	"date" date NOT NULL,
	"user_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"turns" integer NOT NULL,
	"mons_left" smallint NOT NULL,
	"hp_permille" smallint NOT NULL,
	"red_kos" smallint NOT NULL,
	"outcome" text NOT NULL,
	"play_id" uuid NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "leaderboard_battle_daily_game_id_date_user_id_pk" PRIMARY KEY("game_id","date","user_id"),
	CONSTRAINT "leaderboard_battle_daily_outcome_check" CHECK ("outcome" IN ('won', 'lost', 'draw'))
);
--> statement-breakpoint
ALTER TABLE "leaderboard_battle_daily" ADD CONSTRAINT "leaderboard_battle_daily_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_battle_daily_rank_idx" ON "leaderboard_battle_daily" USING btree ("game_id","date","score" DESC,"turns","completed_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "leaderboard_battle_season" (
	"game_id" text NOT NULL,
	"month" text NOT NULL,
	"user_id" uuid NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"days_played" integer DEFAULT 0 NOT NULL,
	"wins" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leaderboard_battle_season_game_id_month_user_id_pk" PRIMARY KEY("game_id","month","user_id"),
	CONSTRAINT "leaderboard_battle_season_month_check" CHECK ("month" ~ '^[0-9]{4}-[0-9]{2}$')
);
--> statement-breakpoint
ALTER TABLE "leaderboard_battle_season" ADD CONSTRAINT "leaderboard_battle_season_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_battle_season_points_idx" ON "leaderboard_battle_season" USING btree ("game_id","month","points" DESC);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "battle_daily_stats" (
	"game_id" text NOT NULL,
	"date" date NOT NULL,
	"plays" integer DEFAULT 0 NOT NULL,
	"wins" integer DEFAULT 0 NOT NULL,
	"score_buckets" jsonb DEFAULT '[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]'::jsonb NOT NULL,
	"lead_histogram" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "battle_daily_stats_game_id_date_pk" PRIMARY KEY("game_id","date")
);
--> statement-breakpoint
-- Counts one official battle into battle_daily_stats. SECURITY DEFINER so the
-- play role never writes the stats table directly: it can only count its own
-- session's official battle, once (counted_in_stats).
CREATE OR REPLACE FUNCTION "record_battle_daily_stats"(p_play_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
	r battle_results%ROWTYPE;
	bucket integer;
BEGIN
	SELECT * INTO r FROM battle_results
	WHERE play_id = p_play_id
		AND session_id = NULLIF(current_setting('app.current_session', true), '')::uuid
		AND mode = 'daily'
		AND date IS NOT NULL
		AND counted_in_stats = false
	FOR UPDATE;
	IF NOT FOUND THEN
		RETURN;
	END IF;
	bucket := LEAST(r.score / 50, 20);
	INSERT INTO battle_daily_stats (game_id, date) VALUES (r.game_id, r.date)
	ON CONFLICT (game_id, date) DO NOTHING;
	UPDATE battle_daily_stats SET
		plays = plays + 1,
		wins = wins + CASE WHEN r.outcome = 'won' THEN 1 ELSE 0 END,
		score_buckets = jsonb_set(
			score_buckets, ARRAY[bucket::text], to_jsonb((score_buckets->>bucket)::int + 1)
		),
		lead_histogram = jsonb_set(
			lead_histogram, ARRAY[r.lead_set_id],
			to_jsonb(COALESCE((lead_histogram->>r.lead_set_id)::int, 0) + 1)
		),
		updated_at = now()
	WHERE game_id = r.game_id AND date = r.date;
	UPDATE battle_results SET counted_in_stats = true WHERE play_id = p_play_id;
END
$$;
