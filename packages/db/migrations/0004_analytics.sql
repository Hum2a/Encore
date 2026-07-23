-- First-party product analytics (visitors, events, paths, rollups).

CREATE TABLE IF NOT EXISTS "analytics_visitors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_staff" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD CONSTRAINT "analytics_visitors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_visitors_user_idx" ON "analytics_visitors" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_visitors_last_seen_idx" ON "analytics_visitors" USING btree ("last_seen_at");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "analytics_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visitor_id" uuid NOT NULL,
	"ua_hash" text NOT NULL,
	"device_class" text,
	"os" text,
	"browser" text,
	"language" text,
	"screen" text,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "analytics_devices" ADD CONSTRAINT "analytics_devices_visitor_id_analytics_visitors_id_fk" FOREIGN KEY ("visitor_id") REFERENCES "public"."analytics_visitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_devices_visitor_idx" ON "analytics_devices" USING btree ("visitor_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_devices_visitor_ua_uidx" ON "analytics_devices" USING btree ("visitor_id","ua_hash");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "analytics_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_event_id" uuid NOT NULL,
	"visitor_id" uuid NOT NULL,
	"session_id" uuid,
	"user_id" uuid,
	"device_id" uuid,
	"name" text NOT NULL,
	"ts" timestamp with time zone NOT NULL,
	"path" text,
	"referrer" text,
	"utm_source" text,
	"utm_medium" text,
	"utm_campaign" text,
	"utm_content" text,
	"utm_term" text,
	"via" text,
	"geo_country" text,
	"device_class" text,
	"is_staff" boolean DEFAULT false NOT NULL,
	"ip_hash" text,
	"ip_raw" text,
	"props" jsonb,
	"props_blob" bytea,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_visitor_id_analytics_visitors_id_fk" FOREIGN KEY ("visitor_id") REFERENCES "public"."analytics_visitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_device_id_analytics_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."analytics_devices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_events_client_uidx" ON "analytics_events" USING btree ("visitor_id","client_event_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_events_ts_idx" ON "analytics_events" USING btree ("ts");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_events_name_idx" ON "analytics_events" USING btree ("name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_events_visitor_ts_idx" ON "analytics_events" USING btree ("visitor_id","ts");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_events_user_ts_idx" ON "analytics_events" USING btree ("user_id","ts");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_events_session_ts_idx" ON "analytics_events" USING btree ("session_id","ts");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "analytics_play_paths" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"play_id" uuid NOT NULL,
	"visitor_id" uuid NOT NULL,
	"session_id" uuid,
	"codec_version" integer DEFAULT 1 NOT NULL,
	"move_count" integer DEFAULT 0 NOT NULL,
	"path_blob" bytea NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "analytics_play_paths" ADD CONSTRAINT "analytics_play_paths_play_id_plays_id_fk" FOREIGN KEY ("play_id") REFERENCES "public"."plays"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_play_paths" ADD CONSTRAINT "analytics_play_paths_visitor_id_analytics_visitors_id_fk" FOREIGN KEY ("visitor_id") REFERENCES "public"."analytics_visitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analytics_play_paths" ADD CONSTRAINT "analytics_play_paths_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_play_paths_play_uidx" ON "analytics_play_paths" USING btree ("play_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_play_paths_visitor_idx" ON "analytics_play_paths" USING btree ("visitor_id");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "analytics_daily_rollups" (
	"day" date NOT NULL,
	"name" text NOT NULL,
	"geo_country" text DEFAULT '' NOT NULL,
	"device_class" text DEFAULT '' NOT NULL,
	"is_staff" boolean DEFAULT false NOT NULL,
	"event_count" integer DEFAULT 0 NOT NULL,
	"visitor_count" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_daily_rollups_uidx" ON "analytics_daily_rollups" USING btree ("day","name","geo_country","device_class","is_staff");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analytics_daily_rollups_day_idx" ON "analytics_daily_rollups" USING btree ("day");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "analytics_bot_rejects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"reason" text NOT NULL,
	"count" integer DEFAULT 1 NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_bot_rejects_uidx" ON "analytics_bot_rejects" USING btree ("day","reason");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "analytics_alert_state" (
	"key" text PRIMARY KEY NOT NULL,
	"last_fired_at" timestamp with time zone,
	"meta" jsonb
);
