-- Staff Glyph daily overrides (answers + encoded). Play path reads; admin writes.

CREATE TABLE IF NOT EXISTS "glyph_daily_overrides" (
	"game_id" text NOT NULL,
	"play_date" date NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"answers" text[] NOT NULL,
	"encoded" text NOT NULL,
	"note" text,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "glyph_daily_overrides_game_id_play_date_difficulty_pk" PRIMARY KEY("game_id","play_date","difficulty")
);--> statement-breakpoint
ALTER TABLE "glyph_daily_overrides" ADD CONSTRAINT "glyph_daily_overrides_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
