# @encore/engine-core

Framework-free puzzle engine: seeded PRNG, grid model, `GameModule` contract, uniqueness harness, difficulty grading, and test kit.

**Zero runtime dependencies.** No `Math.random` or `Date.now` — lint-enforced.

## Key exports

| Export                                 | Purpose                                        |
| -------------------------------------- | ---------------------------------------------- |
| `makeRng`                              | Seeded PRNG (`next`, `int`, `pick`, `shuffle`) |
| `dailySeed` / `practiceSeed`           | Canonical seed strings                         |
| `createGrid` / `serializeGrid`         | Immutable grid model                           |
| `GameModule`                           | Game contract interface                        |
| `registerGame` / `getGame`             | Game registry                                  |
| `makeUnique`                           | Uniqueness harness                             |
| `gradeFromSolveTrace`                  | Difficulty scoring                             |
| `assertUnique` / `assertDeterministic` | Test kit                                       |

`stubGameModule` is exported for tests and harness validation only.
