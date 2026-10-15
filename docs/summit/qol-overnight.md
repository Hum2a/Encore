# Summit QoL overnight status

Live board for the overnight manager run on branch `summit/qol-overnight`.
Claim details live in [qol-backlog.md](qol-backlog.md).

## Parked

| Id  | Reason                                              |
| --- | --------------------------------------------------- |
| S01 | Volume/mute hook only; no bundled track asset       |
| S07 | Badge UI may land gated; verify stays owner-enabled |
| M08 | Automated notes only; real-device pass is owner      |
| Z05 | Needs seasonal design                               |
| D05 | Stretch                                             |
| X05 | Stretch                                             |

## Waves

| Wave | Status      | Notes                                      |
| ---- | ----------- | ------------------------------------------ |
| 0    | DONE        | Prefs schema committed `42afdb4`           |
| 1    | DONE        | All four streams merged                    |
| 2    | DONE        | BattleDeep / Practice / Meta / SettingsSys |
| 3    | IN PROGRESS | GauntletReplay / A11y / Rules / Delight    |
| 4    | TODO        | Integrate, tests, Whats new, morning brief |

## Stream log

- 2026-10-15 (manager): Wave 0 started. Branch `summit/qol-overnight`. Prefs keys for B04, B06, S02, S03, S04, S08, Z01.
- 2026-10-15 (manager): Wave 0 committed `42afdb4`. Launched Wave 1 worktree agents: Battle, Hub, Results, Draft/Pre.
- Wave 1 agent ids: Battle `2f83b7b5-7a75-45ae-9dac-6621350ac6d8`, Hub `1ab1191b-cb75-4c34-8563-18a204b468ef`, Results `cac0a9e9-634d-4534-9800-96d79b3dbfdb`, Draft `59491393-8ceb-44e1-9cb0-65a2fd9a9bdd`.
- 2026-10-15 (manager): Results stream merged (`915eebb` -> `d2b7aaa`). R01, R02, R06, R07, Z04 DONE. Note: e2e may need More click for Share image / Battle report.
- 2026-10-15 (manager): Hub stream merged (`d30745c` -> `007f4a5`). H01-H03, H05-H08 DONE.
- 2026-10-15 (manager): Draft stream merged (`c6fb7bf` -> `844cf66`) after hub conflict resolve (kept dashboard + idle prefetch). P03 P04 P06 P08 P09 DONE.
- 2026-10-15 (manager): Battle stream merged (`e1acac2` -> `328665d`). B01 B02 B07 B09 B15 DONE. Wave 1 complete; launching Wave 2.
- Wave 2 agent ids: BattleDeep `da544563-8321-4a4c-93a9-d0732715a12f`, Practice `721d8c37-779f-40ab-81e2-81cc0a52191b`, Meta `564c7373-bf00-4057-b2c6-53df594cef03`, Settings `83380031-2023-4bfb-b7b2-ca07dce73bc4`.
- 2026-10-16 (manager): Meta stream merged (`becba15` -> `a96a664`). D01-D04 D06 DONE.
- 2026-10-16 (manager): Practice stream merged (`8d41fdb` -> `752b2f6`). X01-X04 X07 DONE.
- 2026-10-16 (manager): BattleDeep merged (`0119744` -> `1cbc814`). B05 B08 B11-B14 (+ B06 panel wire) DONE.
- 2026-10-16 (manager): Settings merged (`2f67fc3` -> `e0e605d`) after result-sheet conflict resolve. B03 B04 S02-S06 S08 M05 DONE. Wave 2 focused Vitest 16/16 green.
- 2026-10-16 (manager): Launching Wave 3: GauntletReplay, A11yLayout, Rules, DelightRemain.
- Wave 3 agent ids: GauntletReplay `98ab07a1-7c8f-4438-bdc8-93e74438d73d`, A11yLayout `f4e8f13d-67ef-4152-9c21-9f24a65d82b0`, Rules `7f382daf-a5f7-4121-84fd-d1a567b2cef0`, DelightRemain `a7513f7e-d56a-473f-a19b-ca38352022ae`.
- 2026-10-16 (manager): DelightRemain merged (`abd1ffc` -> `bbe5783`). Z01-Z03 B10 R03-R05 R08 X06 S07(gated) DONE. Awaiting Gauntlet / A11y / Rules.
