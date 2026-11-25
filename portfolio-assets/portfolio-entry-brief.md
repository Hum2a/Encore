# Encore Portfolio Entry Brief

## 1. Project identity

- **Working title** — Encore
- **`id`** — `encore`
- **One-line description** — A daily puzzle arcade for players who want more than one round, with endless practice, curated catalogues, and past boards to replay.
- **Categories** — `website`, `game`
- **Suggested `dateAdded`** — `2026-07-24`, the date of the first public release note and the `v0.1.0` tag. The existing portfolio entry uses `2026-07-25`.
- **Suggested `dateUpdated`** — `2026-10-17`, the latest dated entry in the production changelog. The source checkout includes later work, and the exact production revision is unknown. [Encore What's New](https://encore.casa/whats-new)

## 2. Links and deployment

- **Production** — [encore.casa](https://encore.casa/)
- **Staging** — [staging.encore.casa](https://staging.encore.casa/), confirmed responding. GitHub Actions also configures a Worker for pull-request previews. Preview URLs are for internal handoff only.
- **Repository** — GitHub identifies the source repository as private. Omit `repoUrl`.
- **Embed policy** — Use `embeddable: false`. The production HTML response includes `Content-Security-Policy: …; frame-ancestors 'none'`.
- **Public API** — Same-origin `/v1` routes serve the web app. The health endpoint returned `{"ok":true}`. [Production health check](https://encore.casa/v1/healthz)
- **Hosting** — Each environment serves both the React SPA and its Hono API from one Cloudflare Worker using Static Assets. Configuration lives in `apps/api/wrangler.toml` and `.github/workflows/deploy.yml`.

## 3. Tech stack and tooling

Versions below are from the checkout at `57e15aa`.

| Area                          | What Encore uses                                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Web                           | TypeScript 5.9.3, React 19.2.7, Vite 7.3.6, React Router 7.18.1, Tailwind CSS 4.3.2, and a service worker and web app manifest for PWA support |
| API and hosting               | Hono 4.12.28, Cloudflare Workers and Static Assets, Wrangler 4.107.0, Node.js 22 for local tooling and CI                                      |
| Data                          | Neon PostgreSQL, Neon Serverless Driver 1.1.0, Drizzle ORM 0.44.7, forced row-level security, and IndexedDB for local progress                 |
| Accounts, payments, and email | Better Auth 1.6.25, Cloudflare Turnstile, Resend HTTP API, and Stripe 22.3.2. Production reports accounts enabled and billing disabled.        |
| Analytics                     | First-party event ingestion through `@encore/analytics` and a Neon-backed staff dashboard                                                      |
| Testing and CI                | Vitest 3.2.7, Playwright 1.61.1, PGlite 0.3.16 for RLS tests, and GitHub Actions for checks, tests, and deployments                            |
| Workspace and releases        | npm workspaces, Turborepo 2.10.4, and Changesets 2.31.0                                                                                        |

The monorepo entry points are `apps/web/src/main.tsx` for the SPA and `apps/api/src/index.ts` for the Worker. `packages/engine-core` defines the game interface, seeded randomness, and uniqueness checks. Individual games live in `packages/game-*`, board interaction and design tokens live in `packages/ui-kit`, and the database schema and policies live in `packages/db`. Version evidence is in `package-lock.json` and `.nvmrc`.

## 4. Case-study narrative (portfolio-ready)

**Claim**

Encore turns a once-a-day puzzle into something you can practise, revisit, and get better at.

**Role**

Project creator and engineer across puzzle generation, web, API, and deployment.

**Timeline**

Launched July 2026 · live at encore.casa

**Metrics**

| Value | Label                                  |
| ----- | -------------------------------------- |
| 3     | Grid puzzles at launch                 |
| 4     | Play modes for the original grid games |
| 1     | Worker per environment                 |

**Problem**

A daily puzzle gives players one shared challenge. After a solve, players who want to practise need fresh boards, and anyone who missed a day needs a way back to that day's puzzle. Encore brings both options into the same game.

That creates a technical constraint. A dated board has to stay recognisable after the generator changes, and a newly generated logic board has to be playable with exactly one solution.

**What I built**

1. **A puzzle arcade with room to practise**

   I built a shared home for daily games, starting with Stitch, Quilt, and Weave. Each original grid game has a daily board, a calendar of past challenges, a curated catalogue, and a practice mode for generating more boards.

   Image `/images/Encore/hero.png`  
   Alt text — Encore game picker showing Stitch, Quilt, and Weave, with links for daily play, practice, and past puzzles.

2. **A generator that can replay the same board**

   I built a TypeScript engine that generates a board from a seed and a pinned generator version. A daily seed identifies the game, UTC date, and difficulty. Practice uses its own seed tokens, and the same seed and version reproduce the same board wherever it is generated. For the original grid games, a solver rejects candidates without exactly one solution.

   Image `/images/Encore/detail.png`  
   Alt text — Medium Stitch daily puzzle with numbered checkpoints and walls on a six-by-six grid.

3. **Archives and progress across visits**

   I built an archive that opens a dated challenge after the daily rollover. It can rebuild recent boards from their seeds when the API is unavailable. Guest boards and catalogue progress persist in the browser. Signed-in players can sync in-progress boards and catalogue clears through the same-origin Worker API, with Neon PostgreSQL row-level policies isolating player data.

   Image `/images/Encore/archive.png`  
   Alt text — Stitch archive with a 12-week activity grid, a date picker, and recent puzzles available offline.

**Technical decisions**

| Choice                                  | Why                                                                                             | Tradeoff                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Versioned, seeded grid generation       | Reproduce dated boards and generate new practice puzzles from compact identifiers.              | Shipped generator logic must stay reproducible when new versions are added. |
| One Worker for SPA and API              | Ship static assets and the same-origin API together, with one canonical origin per environment. | Frontend and API deployment and rollback share a release unit.              |
| Forced row-level security in PostgreSQL | Put player data isolation in the database and check it in CI.                                   | Each schema change adds policy work and tests for access boundaries.        |

**Outcome**

Encore is live with no-account play, daily and archived challenges, catalogues, and practice. The original grid games now sit alongside additional puzzle families, including letter guessing and geography. The build includes account progress sync, and the production account flag is enabled. Stripe Premium is disabled in production.

## 5. Tech stack badges (for filtering)

`TypeScript`, `React`, `Vite`, `Tailwind CSS`, `Hono`, `Cloudflare Workers`, `PostgreSQL`, `Neon`, `Drizzle ORM`, `Better Auth`, `PWA`, `Game`, `Puzzle`, `WebApp`, `Turborepo`, `Vitest`, `Playwright`, `GitHub Actions`, `Stripe`, `Resend`, `IndexedDB`, `Monorepo`

## 6. Visual branding

- **Icon palette** — deep violet `#191140`, amber `#FFB43C`, coral `#FF5B4A`.
- **Light UI palette** — background `#F4F6FB`, white surfaces `#FFFFFF`, ink `#0F1219`, action blue `#2563EB`.
- **Card gradient** — `linear-gradient(135deg, #191140 0%, #2563eb 55%, #FFB43C 100%)`.
- **Logo** — `apps/web/public/icon.svg`, a square 512 × 512 viewBox. The mark is an amber maze with a coral center on a rounded violet square. UI colors come from `packages/ui-kit/src/tokens/tokens.css`.

## 7. Media assets for the portfolio

Copy the files from the supplied `portfolio-assets/public/` tree into the portfolio's `public/` tree at the matching paths.

| Destination in portfolio           | Source                     | Caption or alt text                                                                                         |
| ---------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `public/logos/Encore.svg`          | `apps/web/public/icon.svg` | Encore's amber maze icon on a deep-violet square.                                                           |
| `public/images/Encore/hero.png`    | Production home page       | Encore game picker showing Stitch, Quilt, and Weave, with links for daily play, practice, and past puzzles. |
| `public/images/Encore/detail.png`  | Production Stitch daily    | Medium Stitch daily puzzle with numbered checkpoints and walls on a six-by-six grid.                        |
| `public/images/Encore/archive.png` | Production Stitch archive  | Stitch archive with a 12-week activity grid, a date picker, and recent puzzles available offline.           |

The media uses Encore's own icon and product UI. The checkout carries an MIT license and lists no separate license for the icon. The screenshots focus on Encore's interface and grid games. The home page shows third-party names as plain-text category labels. The asset pack contains no third-party logos, game artwork, or sprites. The portfolio build generates the Open Graph image.

## 8. Live demo section

Use the homepage screenshot with the portfolio's outbound **Visit live site** action. Set `embeddable: false`. Production sends `frame-ancestors 'none'`, which blocks framing even without iframe sandbox restrictions. [Encore production](https://encore.casa/)

## 9. Visibility and ordering hints

- **`visible: true`** — Encore already has a public deployment and a portfolio listing.
- **`featured: true`** — It makes the breadth of the work visible in one project, from original puzzle generation and input design to a live backend.
- **`priority: 1`** — Retain the existing Encore entry's featured band.
- **`comingSoon`** — Omit the key. The product is publicly playable.

## 10. JSON snippet for `projects.json`

Replace the existing object with `id: encore` in the portfolio's `projects` array. The logo reference switches to the SVG. If the portfolio serves generated image variants, regenerate them after copying the PNGs.

```json
{
  "id": "encore",
  "name": "Encore",
  "description": "A daily puzzle arcade for players who want more than one round, with endless practice, curated catalogues, and past boards to replay.",
  "logo": "Encore.svg",
  "gradient": "linear-gradient(135deg, #191140 0%, #2563eb 55%, #FFB43C 100%)",
  "route": "/encore",
  "tags": [
    "TypeScript",
    "React",
    "Vite",
    "Tailwind CSS",
    "Hono",
    "Cloudflare Workers",
    "PostgreSQL",
    "Neon",
    "Drizzle ORM",
    "Better Auth",
    "PWA",
    "Game",
    "Puzzle",
    "WebApp",
    "Turborepo",
    "Vitest",
    "Playwright",
    "GitHub Actions",
    "Stripe",
    "Resend",
    "IndexedDB",
    "Monorepo"
  ],
  "visible": true,
  "featured": true,
  "priority": 1,
  "categories": ["website", "game"],
  "dateAdded": "2026-07-24",
  "dateUpdated": "2026-10-17",
  "embeddable": false,
  "liveUrl": "https://encore.casa",
  "caseStudy": {
    "claim": "Encore turns a once-a-day puzzle into something you can practise, revisit, and get better at.",
    "role": "Project creator and engineer across puzzle generation, web, API, and deployment.",
    "timeline": "Launched July 2026 · live at encore.casa",
    "metrics": [
      { "value": "3", "label": "Grid puzzles at launch" },
      { "value": "4", "label": "Play modes for the original grid games" },
      { "value": "1", "label": "Worker per environment" }
    ],
    "problem": "A daily puzzle gives players one shared challenge. After a solve, players who want to practise need fresh boards, and anyone who missed a day needs a way back to that day's puzzle. Encore brings both options into the same game.\n\nThat creates a technical constraint. A dated board has to stay recognisable after the generator changes, and a newly generated logic board has to be playable with exactly one solution.",
    "sections": [
      {
        "title": "A puzzle arcade with room to practise",
        "body": "I built a shared home for daily games, starting with Stitch, Quilt, and Weave. Each original grid game has a daily board, a calendar of past challenges, a curated catalogue, and a practice mode for generating more boards.",
        "image": "/images/Encore/hero.png",
        "imageAlt": "Encore game picker showing Stitch, Quilt, and Weave, with links for daily play, practice, and past puzzles."
      },
      {
        "title": "A generator that can replay the same board",
        "body": "I built a TypeScript engine that generates a board from a seed and a pinned generator version. A daily seed identifies the game, UTC date, and difficulty. Practice uses its own seed tokens, and the same seed and version reproduce the same board wherever it is generated. For the original grid games, a solver rejects candidates without exactly one solution.",
        "image": "/images/Encore/detail.png",
        "imageAlt": "Medium Stitch daily puzzle with numbered checkpoints and walls on a six-by-six grid."
      },
      {
        "title": "Archives and progress across visits",
        "body": "I built an archive that opens a dated challenge after the daily rollover. It can rebuild recent boards from their seeds when the API is unavailable. Guest boards and catalogue progress persist in the browser. Signed-in players can sync in-progress boards and catalogue clears through the same-origin Worker API, with Neon PostgreSQL row-level policies isolating player data.",
        "image": "/images/Encore/archive.png",
        "imageAlt": "Stitch archive with a 12-week activity grid, a date picker, and recent puzzles available offline."
      }
    ],
    "decisions": [
      {
        "choice": "Versioned, seeded grid generation",
        "why": "Reproduce dated boards and generate new practice puzzles from compact identifiers.",
        "tradeoff": "Shipped generator logic must stay reproducible when new versions are added."
      },
      {
        "choice": "One Worker for SPA and API",
        "why": "Ship static assets and the same-origin API together, with one canonical origin per environment.",
        "tradeoff": "Frontend and API deployment and rollback share a release unit."
      },
      {
        "choice": "Forced row-level security in PostgreSQL",
        "why": "Put player data isolation in the database and check it in CI.",
        "tradeoff": "Each schema change adds policy work and tests for access boundaries."
      }
    ],
    "outcome": "Encore is live with no-account play, daily and archived challenges, catalogues, and practice. The original grid games now sit alongside additional puzzle families, including letter guessing and geography. The build includes account progress sync, and the production account flag is enabled. Stripe Premium is disabled in production."
  }
}
```

## 11. Open questions

- **First production deployment timestamp** — UNKNOWN. The release note and tag support July 24, 2026. The current portfolio entry uses July 25.
- **Current production Git revision and deploy date** — UNKNOWN. The suggested update date follows the public changelog, and development on `master` continued after that entry.
- **Signed-in progress sync** — UNKNOWN in live use. On 23 November 2026, the production guest-session endpoint returned HTTP 500 on two checks. The Stitch daily board and seed-derived archive fallback rendered. No signed-in flow was exercised.
- **Public preview permalink** — UNKNOWN. The workflow configures pull-request previews, and the confirmed staging URL is sufficient for handoff.
- **Preferred credit wording** — The existing portfolio says “Sole engineer.” The suggested wording describes the scope of Humza's work without making a claim about exclusive contribution.
