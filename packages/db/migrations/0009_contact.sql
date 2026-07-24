-- Contact Us inbox (staff-only) + notify To lists

CREATE TABLE IF NOT EXISTS "contact_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_number" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"name" text,
	"email" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"user_id" uuid,
	"session_id" uuid,
	"ip_hash" text,
	"user_agent" text,
	"notify_status" text DEFAULT 'skipped' NOT NULL,
	"confirm_status" text DEFAULT 'skipped' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" uuid,
	CONSTRAINT "contact_submissions_kind_check" CHECK ("kind" IN ('enquiry', 'bug')),
	CONSTRAINT "contact_submissions_status_check" CHECK ("status" IN ('new', 'open', 'resolved', 'spam')),
	CONSTRAINT "contact_submissions_notify_status_check" CHECK ("notify_status" IN ('sent', 'logged', 'failed', 'skipped')),
	CONSTRAINT "contact_submissions_confirm_status_check" CHECK ("confirm_status" IN ('sent', 'logged', 'failed', 'skipped'))
);--> statement-breakpoint
ALTER TABLE "contact_submissions" ADD CONSTRAINT "contact_submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_submissions" ADD CONSTRAINT "contact_submissions_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "contact_submissions_ticket_uidx" ON "contact_submissions" USING btree ("ticket_number");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_submissions_kind_status_idx" ON "contact_submissions" USING btree ("kind","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_submissions_created_idx" ON "contact_submissions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_submissions_email_idx" ON "contact_submissions" USING btree ("email");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "contact_notify_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "contact_notify_emails_kind_check" CHECK ("kind" IN ('enquiry', 'bug'))
);--> statement-breakpoint
ALTER TABLE "contact_notify_emails" ADD CONSTRAINT "contact_notify_emails_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "contact_notify_emails_kind_email_uidx" ON "contact_notify_emails" USING btree ("kind", lower("email"));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_notify_emails_kind_idx" ON "contact_notify_emails" USING btree ("kind");--> statement-breakpoint

INSERT INTO "contact_notify_emails" ("kind", "email")
VALUES
  ('enquiry', 'Humzab1711@hotmail.com'),
  ('bug', 'Humzab1711@hotmail.com')
ON CONFLICT DO NOTHING;
