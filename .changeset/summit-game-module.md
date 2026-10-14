---
'@encore/game-summit': minor
'@encore/web': patch
---

Add the Summit GameModule (no simulator import): deterministic generation with static fair-day checks and retry fallback, strict `S1|...` encoding, a phase-checked reducer over worker turn records, journals with the section 11 merge rule, Battle Score v1 with shared bounds checks, spoiler-free share text and stats helpers. Registers `summit` in the generate worker and adds the `summit:catalogue` practice catalogue (100 trials).
