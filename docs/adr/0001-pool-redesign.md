# ADR 0001: Pool page redesign

- **Status:** accepted, shipping as an opt-in beta
- **Date:** 2026-12

## Context

A pool's season was one long page. It held the leaderboard, today's games, charts and history, and every new feature made it longer. The redesign splits the pool into tabs, adds a page per game and per roster, and adds the history and stats the old page didn't have.

## Decision

### Rollout

- **Same addresses:** both designs answer the same pool addresses, so links and link previews work in either.
- **Choice per browser:** each browser stores its design in `localStorage` (`wp.design`), and the router picks that design's pages at startup (`frontend/src/router/poolRoutes.ts`).
- **Classic stays the default:**
  - classic shows a dismissible "Try the new design (beta)" banner on the pool and season pages, and the season menu has the same switch;
  - the new design opens with a one-time welcome: what's new, picking a home pool, auto-pinning a roster's games, how to go back ("Switch to the classic design" in the menu), and that it is still changing.
- **New addresses:**
  - `/pools/:slug` (Overview), `/games`, `/games/:gameId`, `/stats`, `/pool` and `/participant/:name`;
  - classic's `/pools/:slug/season/:season` redirects to the Overview with `?season=`;
  - the season and the chart range live in the query string, so a link reproduces the view.
- **Removing classic later:** delete its routes and pages, the banner and the menu switch.

### Backend (#240)

All of it is additive, and nothing the classic pages use changed:

- **Box scores:** `GET /api/games/{game_id}/boxscore`.
  - It trims the NBA's live box score to the line score, team stats, players and inactive players.
  - Each game is cached for 15 seconds, and nothing is stored.
- **Sim history:** `win-probability-history` gains `expected_wins`, each roster's Sim at every simulation run. The Sim changes over 1D, 7D and 30D come from it.
- **Season standings:** the pool history gives every season a `standings` list with each roster's record, rank and teams, so the Pool tab needs one request instead of one per roster.
- **Link previews:** crawlers get the pool's preview on the new addresses.
- **Team colors:** cached by the browser for a week.

### Frontend

The new design lives in `frontend/src/v2/` (`views`, `components`, `composables`, `utils`) and reuses the classic data composables and types.

**Shell** (`PoolShell.vue`)
- The header has Share, the pool picker and the season picker.
  - The pool picker stars pools and sets a home pool. Each pool lists its seasons, and any season opens directly.
  - The menu can star the pool you're on and make it home, without opening the picker.
  - Switching pools keeps the tab, and the season when the other pool has it.
- A past season is treated as finished: ranges start on All, and Win % is settled (100% for the champion, 0% for the rest).
- Tabs: Overview, Games, Stats and Pool.
- It loads the season once and shares it with every tab, refreshing every minute while a game is live.

#### Overview

| Phone | Desktop |
| --- | --- |
| <img src="0001-pool-redesign/overview-phone.png" width="300"> | <img src="0001-pool-redesign/overview-desktop.png" width="600"> |

- **Games strip:** live first, then upcoming, then final.
  - Each card shows both rosters, the odds, and one line of pool context or the arena.
  - Pins belong to the pool. The menu can auto-pin one roster's games.
- **Leaderboard:**
  - phones show one range at a time (1D, 7D, 30D or All), and desktop shows every column;
  - an optional change toggle shows Sim and Win % movement;
  - each row expands to its teams.
- **Win Probability chart:** with 7D, 30D and All ranges.
- Seasons from before the simulator have no Sim runs, so they leave out the chart and the Sim column.

#### Games and the game page

| Phone | Desktop |
| --- | --- |
| <img src="0001-pool-redesign/games-phone.png" width="300"> | <img src="0001-pool-redesign/games-desktop.png" width="600"> |
| <img src="0001-pool-redesign/game-phone.png" width="300"> | <img src="0001-pool-redesign/game-desktop.png" width="600"> |

- **Games tab:**
  - a day's games with a date picker and a roster filter;
  - one card per game: a list on phones, a grid on desktop.
- **Game page:**
  - score, line score, team stats and a box score per team, labeled with the pool's roster;
  - before tip-off, it shows each team's injury report instead;
  - desktop keeps the day's games in a column on the left.

#### Stats

| Phone | Desktop |
| --- | --- |
| <img src="0001-pool-redesign/stats-phone.png" width="300"> | <img src="0001-pool-redesign/stats-desktop.png" width="600"> |

- **Headline cards:**
  - during the season: biggest riser, best week, hottest team and most above projection;
  - for a finished season: winning margin, best value, biggest bust and lead changes. Value and bust compare each team's wins with what its price usually bought that season.
- **Win Probability:** as a pie or lines, and as a stacked area with that experiment on. The middle of the pie shows the change over the range. Seasons without Sim runs show only the pie.
- **Wins Race:** each roster's games above or below .500, or its total wins, with the All-Star break and playoffs marked. An experiment adds wins ahead of last place.
  - .500 uses the `losses` by day that the season's `wins_race` data carries beside `wins`.
- **Line labels:** the line charts, here and on the Overview, name each line at its end. Phones leave the names out, so the lines get the width. An experiment per card overrides either.
- **Insight cards:** Team movers (teams beating or falling short of their preseason projection) and Trending (the best and worst records over 7 or 30 days).
- **Desktop layout:** the charts on the left (70%), the insight cards beside them (30%).

Everything is computed from data the pool already loads (`v2/utils/insights.ts`).

#### Pool and the roster page

| Phone | Desktop |
| --- | --- |
| <img src="0001-pool-redesign/pool-phone.png" width="300"> | <img src="0001-pool-redesign/pool-desktop.png" width="600"> |
| <img src="0001-pool-redesign/roster-phone.png" width="300"> | <img src="0001-pool-redesign/roster-desktop.png" width="600"> |

- **Pool tab:**
  - champion banners;
  - highlights: closest finish, biggest margin, overperformer and biggest bust;
  - every season's top three, and a sortable career table;
  - until the pool's first season ends, an empty banner, a plain roster list and the season in progress instead.
- **Roster page:**
  - career card with trophies, this season's teams, season history and the roster's best teams;
  - desktop keeps the roster list on the left.

#### Menu

| Phone | Desktop |
| --- | --- |
| <img src="0001-pool-redesign/menu-phone.png" width="300"> | <img src="0001-pool-redesign/menu-desktop.png" width="600"> |

- **Top row:** "Star" and "Make home" for this pool, the same as in the pool picker, beside the close button.
- **Below it:** the pool name, season and description, as in classic.
- **Groups of rows:**
  - the rules, open to start;
  - the season's auction, with its status, and loading its rosters;
  - "Manage": editing the pool, rosters and creating a season;
  - "Site settings (this browser only)": auto-pin, "Reset site settings" and the switch back to classic;
  - "Experiments (this browser only)", folded until opened: a switch for each line-label and extra-chart experiment.

## Consequences

- **Shared building blocks:**
  - card and tile styles in `v2/utils/ui.ts`;
  - roster chips, the timeline chart, the segmented and range controls;
  - `useExperiment`, one switch per experiment: its comment says how to add one.
- **Browser storage:** starred pools, the home pool, pins, auto-pin, view settings and experiments (`wp.experiments`, one key each, only once changed), under `wp.*` in `localStorage`, keys that leave room for other sports' pools. Nothing syncs across devices.
- **Logos:** team and NBA logos load from cdn.nba.com, as on the classic pages. The only images in the repo are the trophies (`frontend/src/assets/trophies/`).
- **Two designs to maintain** until classic is removed.

The screenshots use placeholder roster names.
