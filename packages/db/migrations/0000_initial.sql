CREATE TYPE "public"."difficulty" AS ENUM('easy', 'medium', 'hard');--> statement-breakpoint
CREATE TYPE "public"."play_mode" AS ENUM('daily', 'practice', 'archive');--> statement-breakpoint
CREATE TYPE "public"."play_status" AS ENUM('started', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text,
	"name" text,
	"email_verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"user_id" uuid,
	"game_id" text NOT NULL,
	"mode" "play_mode" NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"status" "play_status" DEFAULT 'started' NOT NULL,
	"date" date,
	"seed" text NOT NULL,
	"elapsed_ms" integer,
	"moves" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "streaks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"user_id" uuid,
	"game_id" text NOT NULL,
	"current_streak" integer DEFAULT 0 NOT NULL,
	"max_streak" integer DEFAULT 0 NOT NULL,
	"last_completed_date" date
);
--> statement-breakpoint
CREATE TABLE "puzzle_pool" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" text NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"encoded_puzzle" text NOT NULL,
	"generator_version" integer NOT NULL,
	"quality_score" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_index" (
	"game_id" text NOT NULL,
	"date" date NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"pool_id" uuid,
	"seed" text,
	"user_id" uuid,
	CONSTRAINT "daily_index_game_id_date_difficulty_pk" PRIMARY KEY("game_id","date","difficulty")
);
--> statement-breakpoint
CREATE TABLE "auth_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plays" ADD CONSTRAINT "plays_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plays" ADD CONSTRAINT "plays_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "streaks" ADD CONSTRAINT "streaks_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "streaks" ADD CONSTRAINT "streaks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_index" ADD CONSTRAINT "daily_index_pool_id_puzzle_pool_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."puzzle_pool"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_index" ADD CONSTRAINT "daily_index_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "plays_session_game_idx" ON "plays" USING btree ("session_id","game_id");--> statement-breakpoint
CREATE INDEX "plays_user_game_idx" ON "plays" USING btree ("user_id","game_id");--> statement-breakpoint
CREATE INDEX "plays_game_date_idx" ON "plays" USING btree ("game_id","date");--> statement-breakpoint
CREATE INDEX "streaks_session_game_idx" ON "streaks" USING btree ("session_id","game_id");--> statement-breakpoint
CREATE INDEX "streaks_user_game_idx" ON "streaks" USING btree ("user_id","game_id");--> statement-breakpoint
CREATE INDEX "puzzle_pool_game_difficulty_idx" ON "puzzle_pool" USING btree ("game_id","difficulty");--> statement-breakpoint
CREATE INDEX "daily_index_game_date_difficulty_idx" ON "daily_index" USING btree ("game_id","date","difficulty");--> statement-breakpoint
CREATE INDEX "auth_tokens_email_idx" ON "auth_tokens" USING btree ("email");
