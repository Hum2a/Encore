-- Summit v2 (S13). RLS (ENABLE + FORCE) and grants live in sql/rls/policies.sql.
--
-- Difficulty tiers: every battle table carries the play's difficulty, and the
-- boards and day stats are keyed by it, so easy, medium and hard keep separate
-- leaderboards, seasons and Today's stats. Existing rows are medium.

ALTER TABLE "battle_results" ADD COLUMN IF NOT EXISTS "difficulty" text DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_difficulty_check" CHECK ("difficulty" IN ('easy', 'medium', 'hard'));--> statement-breakpoint
ALTER TABLE "leaderboard_battle_daily" ADD COLUMN IF NOT EXISTS "difficulty" text DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "leaderboard_battle_daily" ADD CONSTRAINT "leaderboard_battle_daily_difficulty_check" CHECK ("difficulty" IN ('easy', 'medium', 'hard'));--> statement-breakpoint
ALTER TABLE "leaderboard_battle_daily" DROP CONSTRAINT "leaderboard_battle_daily_game_id_date_user_id_pk";--> statement-breakpoint
ALTER TABLE "leaderboard_battle_daily" ADD CONSTRAINT "leaderboard_battle_daily_game_id_date_difficulty_user_id_pk" PRIMARY KEY("game_id","date","difficulty","user_id");--> statement-breakpoint
DROP INDEX IF EXISTS "leaderboard_battle_daily_rank_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_battle_daily_rank_idx" ON "leaderboard_battle_daily" USING btree ("game_id","date","difficulty","score" DESC,"turns","completed_at");--> statement-breakpoint
ALTER TABLE "leaderboard_battle_season" ADD COLUMN IF NOT EXISTS "difficulty" text DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "leaderboard_battle_season" ADD CONSTRAINT "leaderboard_battle_season_difficulty_check" CHECK ("difficulty" IN ('easy', 'medium', 'hard'));--> statement-breakpoint
ALTER TABLE "leaderboard_battle_season" DROP CONSTRAINT "leaderboard_battle_season_game_id_month_user_id_pk";--> statement-breakpoint
ALTER TABLE "leaderboard_battle_season" ADD CONSTRAINT "leaderboard_battle_season_game_id_difficulty_month_user_id_pk" PRIMARY KEY("game_id","difficulty","month","user_id");--> statement-breakpoint
DROP INDEX IF EXISTS "leaderboard_battle_season_points_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leaderboard_battle_season_points_idx" ON "leaderboard_battle_season" USING btree ("game_id","difficulty","month","points" DESC);--> statement-breakpoint
ALTER TABLE "battle_daily_stats" ADD COLUMN IF NOT EXISTS "difficulty" text DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "battle_daily_stats" ADD CONSTRAINT "battle_daily_stats_difficulty_check" CHECK ("difficulty" IN ('easy', 'medium', 'hard'));--> statement-breakpoint
ALTER TABLE "battle_daily_stats" DROP CONSTRAINT "battle_daily_stats_game_id_date_pk";--> statement-breakpoint
ALTER TABLE "battle_daily_stats" ADD CONSTRAINT "battle_daily_stats_game_id_date_difficulty_pk" PRIMARY KEY("game_id","date","difficulty");--> statement-breakpoint
-- Same contract as 0017's function, now counting into the play's difficulty.
CREATE OR REPLACE FUNCTION "record_battle_daily_stats"(p_play_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
	r battle_results%ROWTYPE;
	bucket integer;
	won integer;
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
	won := CASE WHEN r.outcome = 'won' THEN 1 ELSE 0 END;
	INSERT INTO battle_daily_stats (game_id, date, difficulty) VALUES (r.game_id, r.date, r.difficulty)
	ON CONFLICT (game_id, date, difficulty) DO NOTHING;
	UPDATE battle_daily_stats SET
		plays = plays + 1,
		wins = wins + won,
		turns_total = turns_total + r.turns,
		score_buckets = jsonb_set(
			score_buckets, ARRAY[bucket::text], to_jsonb((score_buckets->>bucket)::int + 1)
		),
		lead_histogram = jsonb_set(
			lead_histogram, ARRAY[r.lead_set_id],
			to_jsonb(COALESCE((lead_histogram->>r.lead_set_id)::int, 0) + 1)
		),
		lead_wins = jsonb_set(
			lead_wins, ARRAY[r.lead_set_id],
			to_jsonb(COALESCE((lead_wins->>r.lead_set_id)::int, 0) + won)
		),
		updated_at = now()
	WHERE game_id = r.game_id AND date = r.date AND difficulty = r.difficulty;
	UPDATE battle_results SET counted_in_stats = true WHERE play_id = p_play_id;
END
$$;
--> statement-breakpoint
-- Gauntlets: a run knocks out every trainer Pokémon across up to seven
-- battles, so red_kos is bounded by the largest gauntlet (7 x 6), not six.
ALTER TABLE "battle_results" DROP CONSTRAINT "battle_results_bounds_check";--> statement-breakpoint
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_bounds_check" CHECK (
	"mons_left" BETWEEN 0 AND 6 AND "hp_permille" BETWEEN 0 AND 1000 AND "red_kos" BETWEEN 0 AND 42
	AND "score" BETWEEN 0 AND 1000 AND "turns" >= 0
);--> statement-breakpoint
-- Optional server verification (D10): a staff-side job re-simulates ranked
-- journals and records the verdict. Mismatches go to moderation; nothing is
-- removed automatically. Written on the owner pool only (the play role
-- cannot UPDATE battle_results).
ALTER TABLE "battle_results" ADD COLUMN IF NOT EXISTS "verify_status" text;--> statement-breakpoint
ALTER TABLE "battle_results" ADD COLUMN IF NOT EXISTS "verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "battle_results" ADD COLUMN IF NOT EXISTS "verify_note" text;--> statement-breakpoint
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_verify_status_check" CHECK ("verify_status" IS NULL OR "verify_status" IN ('ok', 'mismatch', 'error'));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "battle_results_verify_idx" ON "battle_results" USING btree ("verify_status","date");
