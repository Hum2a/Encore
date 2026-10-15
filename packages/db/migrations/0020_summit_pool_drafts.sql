CREATE TABLE summit_pool_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id text NOT NULL,
  pool_version integer NOT NULL CHECK (pool_version > 0),
  ruleset text NOT NULL CHECK (ruleset ~ '^gen[1-9]$'),
  set_count integer NOT NULL CHECK (set_count >= 6),
  source text NOT NULL CHECK (length(source) BETWEEN 1 AND 200000),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review')),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  CHECK ((status = 'review') = (submitted_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE summit_pool_drafts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE summit_pool_drafts FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY summit_pool_drafts_service ON summit_pool_drafts FOR ALL
  USING (current_user IS DISTINCT FROM 'encore_app')
  WITH CHECK (current_user IS DISTINCT FROM 'encore_app');
--> statement-breakpoint
REVOKE ALL ON summit_pool_drafts FROM PUBLIC;
