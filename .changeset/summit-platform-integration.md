---
'@encore/web': minor
'@encore/game-summit': minor
'@encore/battle-engine': patch
'@encore/shared': minor
'@encore/analytics': patch
'@encore/api': patch
---

Integrate Summit with the Encore platform. `GameHost` now delegates game-specific behaviour to per-game host adapters (Kinship and Glyph moved over unchanged, Summit added): plays start at Start battle and record wins, losses, draws and give-ups with the battle journal, practice-today and curated trials, a pinned daily date, an archive calendar that excludes today, the Summit journal merge in account sync (saves now keep their date across devices), the daily override read path, stale engine chunk recovery, analytics events, and privacy and credit notices.
