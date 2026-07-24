# @encore/pool-generator

Offline Weave puzzle pool generation (P7).

```bash
npm run pool:generate -- --easy=20 --medium=20 --hard=10
npm run pool:validate -- --in=reports/weave-pool.json
```

Writes JSON by default. With `DATABASE_URL`, also inserts into `puzzle_pool` and can pin `daily_index` via `--pin-days=N`.
