-- Server-backed catalogue + in-progress play boards for signed-in users.

CREATE TABLE IF NOT EXISTS "user_catalogue_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"game_id" text NOT NULL,
	"catalog_version" text NOT NULL,
	"progress" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "user_catalogue_progress" ADD CONSTRAINT "user_catalogue_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_catalogue_progress_uidx" ON "user_catalogue_progress" USING btree ("user_id","game_id","catalog_version");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_catalogue_progress_user_idx" ON "user_catalogue_progress" USING btree ("user_id");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "user_play_states" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"payload" jsonb NOT NULL,
	"progress_score" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "user_play_states" ADD CONSTRAINT "user_play_states_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_play_states_uidx" ON "user_play_states" USING btree ("user_id","storage_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_play_states_user_idx" ON "user_play_states" USING btree ("user_id");
