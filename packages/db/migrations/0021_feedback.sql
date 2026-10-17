ALTER TABLE contact_submissions ADD COLUMN diagnostics jsonb;--> statement-breakpoint
ALTER TABLE contact_submissions DROP CONSTRAINT contact_submissions_kind_check;--> statement-breakpoint
ALTER TABLE contact_submissions ADD CONSTRAINT contact_submissions_kind_check CHECK (kind IN ('enquiry', 'bug', 'feature'));--> statement-breakpoint
-- Retain the existing staff-only owner policies for diagnostic data.
ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE contact_submissions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
