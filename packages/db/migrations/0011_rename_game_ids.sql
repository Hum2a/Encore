-- Rename game ids: zip→stitch, patches→quilt, wend→weave (Option A seed continuity).
-- Down: see 0011_rename_game_ids.down.sql

UPDATE plays SET game_id = 'stitch' WHERE game_id = 'zip';--> statement-breakpoint
UPDATE plays SET game_id = 'quilt' WHERE game_id = 'patches';--> statement-breakpoint
UPDATE plays SET game_id = 'weave' WHERE game_id = 'wend';--> statement-breakpoint

UPDATE streaks SET game_id = 'stitch' WHERE game_id = 'zip';--> statement-breakpoint
UPDATE streaks SET game_id = 'quilt' WHERE game_id = 'patches';--> statement-breakpoint
UPDATE streaks SET game_id = 'weave' WHERE game_id = 'wend';--> statement-breakpoint

UPDATE puzzle_pool SET game_id = 'stitch' WHERE game_id = 'zip';--> statement-breakpoint
UPDATE puzzle_pool SET game_id = 'quilt' WHERE game_id = 'patches';--> statement-breakpoint
UPDATE puzzle_pool SET game_id = 'weave' WHERE game_id = 'wend';--> statement-breakpoint

UPDATE daily_index SET game_id = 'stitch' WHERE game_id = 'zip';--> statement-breakpoint
UPDATE daily_index SET game_id = 'quilt' WHERE game_id = 'patches';--> statement-breakpoint
UPDATE daily_index SET game_id = 'weave' WHERE game_id = 'wend';--> statement-breakpoint

UPDATE leaderboard_daily SET game_id = 'stitch' WHERE game_id = 'zip';--> statement-breakpoint
UPDATE leaderboard_daily SET game_id = 'quilt' WHERE game_id = 'patches';--> statement-breakpoint
UPDATE leaderboard_daily SET game_id = 'weave' WHERE game_id = 'wend';--> statement-breakpoint

UPDATE leaderboard_streaks SET game_id = 'stitch' WHERE game_id = 'zip';--> statement-breakpoint
UPDATE leaderboard_streaks SET game_id = 'quilt' WHERE game_id = 'patches';--> statement-breakpoint
UPDATE leaderboard_streaks SET game_id = 'weave' WHERE game_id = 'wend';--> statement-breakpoint

-- Catalogue boards: rewrite game_id, catalog_version, and token prefixes together.
UPDATE leaderboard_catalogue SET
  game_id = 'stitch',
  catalog_version = 'stitch-v2',
  token = replace(token, 'zip-cat-v2-', 'stitch-cat-v2-')
WHERE game_id = 'zip';--> statement-breakpoint
UPDATE leaderboard_catalogue SET
  game_id = 'quilt',
  catalog_version = 'quilt-v1',
  token = replace(token, 'patches-cat-v1-', 'quilt-cat-v1-')
WHERE game_id = 'patches';--> statement-breakpoint
UPDATE leaderboard_catalogue SET
  game_id = 'weave',
  catalog_version = 'weave-v1',
  token = replace(token, 'wend-cat-v1-', 'weave-cat-v1-')
WHERE game_id = 'wend';--> statement-breakpoint

UPDATE leaderboard_catalogue_stats SET
  game_id = 'stitch',
  catalog_version = CASE WHEN catalog_version = 'zip-v2' THEN 'stitch-v2' ELSE catalog_version END
WHERE game_id = 'zip';--> statement-breakpoint
UPDATE leaderboard_catalogue_stats SET
  game_id = 'quilt',
  catalog_version = CASE WHEN catalog_version = 'patches-v1' THEN 'quilt-v1' ELSE catalog_version END
WHERE game_id = 'patches';--> statement-breakpoint
UPDATE leaderboard_catalogue_stats SET
  game_id = 'weave',
  catalog_version = CASE WHEN catalog_version = 'wend-v1' THEN 'weave-v1' ELSE catalog_version END
WHERE game_id = 'wend';
