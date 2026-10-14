-- Summit v1.1 (S11): per-lead wins and turn totals for Today's stats, and staff
-- daily overrides. RLS (ENABLE + FORCE) and grants live in sql/rls/policies.sql.

ALTER TABLE "battle_daily_stats" ADD COLUMN IF NOT EXISTS "lead_wins" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "battle_daily_stats" ADD COLUMN IF NOT EXISTS "turns_total" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "summit_daily_overrides" (
	"game_id" text NOT NULL,
	"play_date" date NOT NULL,
	"encoded" text NOT NULL,
	"note" text,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "summit_daily_overrides_game_id_play_date_pk" PRIMARY KEY("game_id","play_date")
);
--> statement-breakpoint
ALTER TABLE "summit_daily_overrides" ADD CONSTRAINT "summit_daily_overrides_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Same contract as 0016's function, now also counting wins per lead and turns.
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
	INSERT INTO battle_daily_stats (game_id, date) VALUES (r.game_id, r.date)
	ON CONFLICT (game_id, date) DO NOTHING;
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
	WHERE game_id = r.game_id AND date = r.date;
	UPDATE battle_results SET counted_in_stats = true WHERE play_id = p_play_id;
END
$$;
