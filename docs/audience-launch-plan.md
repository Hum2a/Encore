# Encore: first real players

Prepared 18 October 2026. Working assumption: one founder, 4-5 hours per week, no advertising spend. This is a proposed plan, not a record of completed launches or measured results.

## The decision

Spend the next four weeks finding 100 people who complete a puzzle and learning which of them return. Lead with one easy-to-demonstrate game, provisionally Stitch. Present Encore as the place to keep playing after today's puzzle is finished.

Primary message: **Daily puzzles. More whenever you want.**

Supporting description: Encore brings together daily logic and guessing puzzles, with practice and past days to explore.

Send each audience to a relevant game rather than asking everyone to choose from the full homepage. Stitch is the default experiment; Kinship is the animal-interest experiment; Stack is the developer experiment. Choose the winner from observed comprehension, completions and returns. Do not claim everything is free or available to everyone until guest access, beta gates and any Premium limits have been checked.

## Evidence and limits

- The live homepage was reviewed in Chrome on 18 October. It presents "Infinite practice. Replay any day." and many games and modes. The inspected browser was signed in as staff, so this does not establish the guest experience or public availability of every game.
- The repository already captures campaign parameters, `page.view`, `play.start` and `play.complete`, and provides acquisition and retention views at `/admin/product`.
- Existing acquisition queries exclude staff. Existing funnel numbers are aggregate event counts, not proof that a particular visitor passed through each step in order. Do not interpret them as a fully attributed conversion funnel.
- No production audience baseline was collected. Targets below are internal experiment goals, not industry benchmarks or forecasts.
- No accounts, directory listings, ads or public posts were created in preparing this document.

## Week 1: make the first visit work, then recruit 10 testers

Allocate 90 minutes to readiness, 60 minutes to assets and 90 minutes to recruiting and observation. Use the remaining time for one fix and a metrics review.

- [ ] In a fresh guest session on a phone and desktop, open the exact promoted URL. Start, understand and complete the puzzle, then try another or open a past day. Check any paywall or account requirement matches the copy.
- [ ] Check today's board, instructions, restart/error recovery where applicable, result sharing, feedback and next-puzzle action. If sharing is absent, use a plain link for launch; do not make a new sharing system a prerequisite.
- [ ] Confirm a tagged guest visit appears in Acquisition and its play events appear in the product analytics. Use a clearly named QA campaign and exclude it from launch totals. Staff browsing is excluded, so it cannot validate the public funnel alone.
- [ ] Capture one clean puzzle screenshot, one result screenshot and a short 10-20 second screen recording of a real solve. Avoid account details, staff controls and spoilers for the daily being promoted. Label any time-lapse.
- [ ] Prepare a small press folder: logo, two screenshots, game URLs, short description, founder bio and a monitored contact route. No new website is required.
- [ ] Personally invite 10 people who already play daily puzzles. Aim for five observed sessions, including three people unfamiliar with Encore. These can be warm contacts; label this cohort separately from strangers.
- [ ] Ask: "What do you think you need to do?", "Where did you get stuck?" and, after they have had time to return, "Did you come back? Why or why not?"
- [ ] Fix the most repeated obstacle. Do not add more games in response to weak first-session engagement.

Gate: at least four of five observed testers can begin without coaching, with no recurring blocking bug. If this fails, repeat the small test before a larger launch.

## Week 2: two focused distribution experiments

Run one community experiment and one directory experiment on different days. Reserve time to answer comments and observe the next day's return visits.

**Community experiment:** a genuine founder post demonstrating one game in a relevant community. Candidate: r/WebGames. Check its current rules, required format, frequency limits and recent moderator guidance before posting. r/puzzles is a secondary candidate only after verifying its permitted promotion location; do not assume a standalone advertisement is allowed. The accessible rules pages did not expose enough information to verify either community's current requirements.

Use a clear screenshot or solve clip, explain the mechanic and ask one specific feedback question. Disclose that you made the game. Avoid duplicate cross-posts on the same day. Replies are part of the experiment, not an afterthought.

**Directory experiment:** prepare one Encore submission focused on Stitch for [Thinky Games](https://thinkygames.com/about/), whose About page links a developer submission form, and one suitable daily-game listing for [Dle Hunt](https://dlehunt.com/), which exposes "Submit a dle" and reviews submissions. Check for existing listings before submitting. Follow each directory's collection-versus-individual-game policy; do not submit every variant as a separate game. Editorial acceptance and traffic are uncertain.

Gate: seek 25 completed first puzzles from non-staff visitors across the week. If traffic arrives but people do not start, investigate the landing experience. If they start and abandon, investigate instructions, controls and difficulty before increasing promotion.

## Week 3: test a second audience and repeat the winner

- Run one tightly targeted second-game test: Stack for developers or Kinship for animal enthusiasts, subject to verified public access. Pick one, not both.
- Stack has a plausible fit with Show HN. Use a direct playable link, explain what you built and be available for technical questions. Read the [Show HN guidelines](https://news.ycombinator.com/showhn.html) immediately before submitting. Do not request votes.
- Repeat the strongest earlier channel with a genuinely different puzzle or useful update, only when its rules and posting frequency allow it.
- Build a shortlist of five small puzzle creators or newsletters based on recent relevant coverage. Review their submission preferences. Prepare personal pitches and send only when specifically authorized. Thinky Games is an established candidate because its site explicitly covers reasoning games and accepts developer submissions.
- Publish two solve clips on one social account you can sustain. Lead with a playable challenge: "Where would you draw the next segment?" Finish with a direct link. Keep spoiler timing in mind.

Gate: compare channels by completed puzzles and subsequent active play, not impressions, likes or account registrations. A small channel that brings returning players can beat a large traffic spike.

## Week 4: turn discovery into a habit

- Review the first three weeks and choose one primary audience, one game and two channels for the next month.
- Ask five actual returning players what brought them back. Ask five lapsed testers what stopped them. Contact only people who have agreed to follow-up.
- Make one evidence-backed improvement: clearer first move, better instructions, more obvious next puzzle, or clearer archive/practice discovery.
- Encourage existing players to share a result or invite one friend. Use existing sharing features. Do not gate play behind referrals.
- Continue one substantive community contribution and two short puzzle posts per week. Reuse the same recording session to keep this within the time budget.
- Decide whether a larger launch is justified. Product Hunt and general press can wait until there is a clearer audience and some retention evidence.

## Scorecard and decisions

North-star measure: **weekly returning puzzle players**, defined as non-staff visitors with meaningful play on at least two distinct UTC dates in a rolling seven-day window. Confirm meaningful-play events distinguish active play from simply opening a board before implementing that definition. Anonymous browser IDs approximate people and can split one person across devices or merge shared-device use.

Record each week:

- Non-staff new visitors by source and promoted game.
- Unique visitors starting a puzzle and completing a puzzle; inspect event definitions and deduplication before relying on ratios.
- First-session completion among new visitors, if a real visitor/session cohort query is available. Otherwise report aggregate counts honestly.
- Next-day and seven-day active-play return among new starters. Only evaluate seven-day return once a cohort has aged seven full days. Existing page-visit retention is a useful proxy, but is not necessarily play retention.
- Recurring feedback, blocking bugs and founder time spent per channel.

Proposed month-one outcome: 100 distinct non-staff puzzle completers and 20 of those playing on at least two dates. Treat this as a learning goal. Track warm contacts separately so success does not hide weak stranger acquisition.

Directional review thresholds, only after at least 50 relevant new visitors or 30 starters: below 30% visit-to-start suggests a message or landing issue; below 50% start-to-complete suggests a playability or difficulty issue; fewer than 20% returning within seven days suggests weak habit or audience fit. These are provisional operating thresholds, not published benchmarks. Review actual sessions and feedback; small samples and game difficulty can explain differences.

Keep acquisition and retention attribution distinct. The existing UTM breakdown counts tagged page views; it does not establish source-specific retained-player cohorts. Add cohort reporting only if the initial experiments need it. Never add a second puzzle input codepath for tracking.

## Campaign links

Use campaign `first_players_2026_10`. Keep tags lowercase and consistent. Do not put names, email addresses or other personal data in tags. Use a separate QA campaign to verify capture.

- Community: https://encore.casa/stitch?utm_source=reddit&utm_medium=community&utm_campaign=first_players_2026_10&utm_content=webgames_stitch_01
- Directory: https://encore.casa/stitch?utm_source=thinkygames&utm_medium=directory&utm_campaign=first_players_2026_10
- Developer audience: https://encore.casa/stack?utm_source=hackernews&utm_medium=community&utm_campaign=first_players_2026_10
- Organic social: https://encore.casa/stitch?utm_source=bluesky&utm_medium=social&utm_campaign=first_players_2026_10&utm_content=solve_clip_01

Use clean URLs where a platform requires them and rely on referrer data where available. Tags can disappear during navigation, so validate attribution rather than assuming it persists.

## Draft launch copy

### Community post, adapted to destination rules

**Title:** I made Stitch, a daily path puzzle with practice and past days to play

I built Encore because I wanted to keep playing after finishing a daily puzzle.

Stitch is one of its games: join the numbered waypoints in order and fill every cell with one continuous line. You can play today's puzzle, explore past days or try practice.

I'd love feedback on the first puzzle: were the instructions enough to get you started?

https://encore.casa/stitch

### Short social post

Finished today's puzzle and still want another?

I've been building Encore: daily puzzles, practice and past days to explore.

Try Stitch: one continuous line, numbered waypoints, every cell filled.

https://encore.casa/stitch

### Directory description

Encore is a browser-based collection of daily logic and guessing puzzles. Start with Stitch, a path puzzle where you join numbered waypoints and fill every cell with one continuous line. Explore daily challenges, past dates and practice puzzles.

Verify guest access, available modes and pricing before submitting these drafts. Do not describe Encore as an official product of another puzzle publisher. Use Encore's own names and visuals.

## What to do tomorrow

1. Spend 30 minutes completing the exact guest journey on a phone.
2. Spend 30 minutes checking campaign capture and recording the baseline in `/admin/product`.
3. Spend 30 minutes capturing a real solve and clean screenshots.
4. Invite the first five puzzle-playing contacts personally, then observe and listen.

This is enough to begin. Avoid a new Discord server, multiple social accounts, paid ads and a big launch event during this first experiment. Introduce those only when players demonstrate a need or a channel proves useful.

## Weekly review log

For each experiment record: date; destination; game; exact URL; asset and message; minutes spent; new visitors; unique starters; unique completers; eligible return cohort; return count; recurring feedback; next decision. Leave unknown measures as unknown. Do not fill missing measurements with zero.
