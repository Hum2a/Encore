ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "visit_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "page_view_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "event_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "total_active_ms" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "last_device_class" text;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "last_os" text;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "last_browser" text;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "last_language" text;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "last_screen" text;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "last_geo_country" text;--> statement-breakpoint
ALTER TABLE "analytics_visitors" ADD COLUMN IF NOT EXISTS "last_ip_hash" text;--> statement-breakpoint
UPDATE analytics_visitors v SET
  event_count = COALESCE((SELECT COUNT(*)::int FROM analytics_events e WHERE e.visitor_id = v.id), 0),
  page_view_count = COALESCE((SELECT COUNT(*)::int FROM analytics_events e WHERE e.visitor_id = v.id AND e.name = 'page.view'), 0),
  last_device_class = COALESCE(v.last_device_class, (
    SELECT e.device_class FROM analytics_events e WHERE e.visitor_id = v.id AND e.device_class IS NOT NULL
    ORDER BY e.ts DESC LIMIT 1
  )),
  last_geo_country = COALESCE(v.last_geo_country, (
    SELECT e.geo_country FROM analytics_events e WHERE e.visitor_id = v.id AND e.geo_country IS NOT NULL
    ORDER BY e.ts DESC LIMIT 1
  )),
  last_ip_hash = COALESCE(v.last_ip_hash, (
    SELECT e.ip_hash FROM analytics_events e WHERE e.visitor_id = v.id AND e.ip_hash IS NOT NULL
    ORDER BY e.ts DESC LIMIT 1
  ));
