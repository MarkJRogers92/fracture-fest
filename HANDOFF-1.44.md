# Fracture Fest 1.44 | Daily Shift friends board

The user asked for a leaderboard for "anyone with the link". The published game can't host one:

- The artifact's shared storage only lets signed-in members of the owner's organization write. Signed-out visitors get nothing at all.
- The page can't contact other servers.
- Only a plain `#name` passes from the artifact URL into the page, so a link can't carry a score.

The user picked score codes, which players paste by hand. Design: `docs/superpowers/specs/2026-12-10-friends-board-design.md`. Plan: `docs/superpowers/plans/2026-12-10-friends-board.md`.

## How it works

**Share score.** The button is on the Daily card once you have played today, and on every Daily report.
- The first time, it asks for a nickname: 1 to 16 letters, digits, spaces or `-_.'`.
- It then shows and copies a code: `FFDAY1:` + base64 of UTF-8 JSON + `.` + an 8-hex FNV-1a of the base64.
  - The JSON is `{v:1, n: nickname, id: random 10-character player id, t: date shared, d: {date: best}}`.
  - It covers the last 7 days that have a best.
  - The check catches cut or mistyped codes. It is not a security feature.

**Add a friend's code.** The button is on the Daily card. You paste a code and press **Check code**. That shows whose code it is, for example `Sparky · 2 days this week · today 30,000`, or `This updates Sparky · …` for a friend you already have. **Add friend** saves it.
- A newer code from the same player id merges into their entry: the higher best wins for each day, the newest 14 days are kept, and the nickname updates.
- Refusals give a plain reason and change nothing. Refused codes are:
  - damaged or cut short
  - your own code
  - a save code (it points to Settings → Your save)
  - a code with dates after tomorrow
  - scores outside 0 to 10,000,000
  - bad nicknames
  - codes from newer versions
  - codes that are not Fracture Fest codes
- Editing the pasted text turns **Add friend** off again until the code is re-checked.
- The board holds 30 friends at most.

**The board.** It shows only once you have a friend.
- The Daily card shows `Next to beat: Sparky 30,000`. When you lead it shows `Top of your board`, and when no friend has a score today it shows `No friend has played today yet`.
- The **Friends board** opens below that, closed by default and remembered while the game is open. The summary reads `You're 2nd of 4 today`.
  - **Today** ranks bests on today's shift and lists friends who haven't played yet.
  - **This week** ranks week points on the strip's own 0 to 200 per day. Each friend's row shows the code's age (`code from 2 days ago`) and a **Remove** link.
- A line under the board says scores come from shared codes and nothing checks them online.

**The report.** It adds `Passed Sparky (30,000)` when this run moved you past friends today.

**Storage and code.**
- **Storage.** New key `ff-friends-v1` = `{nick, id, friends: [{id, nick, days, from}]}`. It is checked on load like the other saves: entries that are bad or duplicated are dropped. Save transfer carries it, like every `ff-*` progress key.
- **Keys.** Typing in the board's fields doesn't reach the game's shortcuts: P would open Settings, R would retry, and the arrows change course. Enter in the nickname field shares, and Escape is let through.
- **Module.** New `src/55b2-friends.js` (`Friends`). Daily gains:
  - `points(date, best)`
  - `weekDates()`
  - `recentBests(n)`
  - the board under the card's header row, on a full-width row of its own
  - the report line

  `FF.Friends` and `FF.refreshTitle()` are test hooks.

## Checks

- **New acceptance test `friends-board.js`.** Two players over local http:
  - A types a nickname containing P and R without opening Settings.
  - A shares, and B adds A's code. B sees A ranked first on Today, `2nd of 2 today` and `Next to beat`.
  - Eight refused codes each leave B's list byte-for-byte unchanged.
  - B passes A and gets the report line, then `Top of your board`.
  - A's newer code updates A with no duplicate.
  - The board stays open across re-renders, and Remove clears it.
- **Layout.** The Daily card (closed, open, with the paste box) and the report (Passed line, nickname box) were checked at 1280 × 720 and on an iPhone 13. Two fixes came from this:
  - The title screen's large `#title p` style was overriding the board lines, so they are `div`s now.
  - The report's nickname label was grey on pale paper.
- `save-transfer.js` passes.
- **Suite.** On the 1.44 build: 41 tests, 1 failed. The failure was `career-progress.test.mjs`, which loads `55b-daily.js` in a bare sandbox: Daily now calls Friends, so it threw `Friends is not defined`. The test now loads `55b2-friends.js` beside Daily, and its sandbox's `document` stub gains `addEventListener` and `head.appendChild`. Rerun: 8 of 8 pass. The game build is unchanged by that fix, so the other 40 results stand.
- Version 1.44.0. Published as artifact version `1796899212-c2aa` (`index.html` and `game.js` changed; the live hashes match `dist/`).

## Open

- A determined player can fake a code. The board says so. A global, verified board would need a server outside the artifact, which is option 2 from the leaderboard discussion.
