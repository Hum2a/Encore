-- Reverse of 0011_rename_game_ids.sql (manual apply if needed).

UPDATE plays SET game_id = 'zip' WHERE game_id = 'stitch';
UPDATE plays SET game_id = 'patches' WHERE game_id = 'quilt';
UPDATE plays SET game_id = 'wend' WHERE game_id = 'weave';

UPDATE streaks SET game_id = 'zip' WHERE game_id = 'stitch';
UPDATE streaks SET game_id = 'patches' WHERE game_id = 'quilt';
UPDATE streaks SET game_id = 'wend' WHERE game_id = 'weave';

UPDATE puzzle_pool SET game_id = 'zip' WHERE game_id = 'stitch';
UPDATE puzzle_pool SET game_id = 'patches' WHERE game_id = 'quilt';
UPDATE puzzle_pool SET game_id = 'wend' WHERE game_id = 'weave';

UPDATE daily_index SET game_id = 'zip' WHERE game_id = 'stitch';
UPDATE daily_index SET game_id = 'patches' WHERE game_id = 'quilt';
UPDATE daily_index SET game_id = 'wend' WHERE game_id = 'weave';

UPDATE leaderboard_daily SET game_id = 'zip' WHERE game_id = 'stitch';
UPDATE leaderboard_daily SET game_id = 'patches' WHERE game_id = 'quilt';
UPDATE leaderboard_daily SET game_id = 'wend' WHERE game_id = 'weave';

UPDATE leaderboard_streaks SET game_id = 'zip' WHERE game_id = 'stitch';
UPDATE leaderboard_streaks SET game_id = 'patches' WHERE game_id = 'quilt';
UPDATE leaderboard_streaks SET game_id = 'wend' WHERE game_id = 'weave';

UPDATE leaderboard_catalogue SET
  game_id = 'zip',
  catalog_version = 'zip-v2',
  token = replace(token, 'stitch-cat-v2-', 'zip-cat-v2-')
WHERE game_id = 'stitch';
UPDATE leaderboard_catalogue SET
  game_id = 'patches',
  catalog_version = 'patches-v1',
  token = replace(token, 'quilt-cat-v1-', 'patches-cat-v1-')
WHERE game_id = 'quilt';
UPDATE leaderboard_catalogue SET
  game_id = 'wend',
  catalog_version = 'wend-v1',
  token = replace(token, 'weave-cat-v1-', 'wend-cat-v1-')
WHERE game_id = 'weave';

UPDATE leaderboard_catalogue_stats SET
  game_id = 'zip',
  catalog_version = CASE WHEN catalog_version = 'stitch-v2' THEN 'zip-v2' ELSE catalog_version END
WHERE game_id = 'stitch';
UPDATE leaderboard_catalogue_stats SET
  game_id = 'patches',
  catalog_version = CASE WHEN catalog_version = 'quilt-v1' THEN 'patches-v1' ELSE catalog_version END
WHERE game_id = 'quilt';
UPDATE leaderboard_catalogue_stats SET
  game_id = 'wend',
  catalog_version = CASE WHEN catalog_version = 'weave-v1' THEN 'wend-v1' ELSE catalog_version END
WHERE game_id = 'weave';
