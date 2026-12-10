# Daily Shift Friends Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players share their Daily Shift results as pasted score codes and see friends ranked on the Daily card and report.

**Architecture:**
- A new module `src/55b2-friends.js` (`Friends`) owns:
  - the code format and validation
  - the `ff-friends-v1` store
  - the board's HTML and its clicks, wired by delegation on `document`
- `Daily` exposes what the board needs (points for a best, week dates, recent bests) and embeds `Friends.cardHTML()` and `Friends.reportHTML()`.

**Tech Stack:** Plain JS concatenated by `tools/build.mjs`; Playwright acceptance test.

**Spec:** `docs/superpowers/specs/2026-12-10-friends-board-design.md`

## Global Constraints

- **Offline file.** No network calls. No `prompt()`, `alert()` or `confirm()`, since the viewer blocks them. The clipboard is used only from a click, and a refusal is caught.
- **Code format.** `FFDAY1:` + base64(UTF-8 JSON `{v:1, n, id, t, d}`) + `.` + 8-hex FNV-1a of the base64 body. Whitespace in a pasted code is ignored.
- **Nickname.** 1 to 16 characters after trimming, letters, digits, space and `-_.'` only.
- **Codes and the board.**
  - A code holds at most 7 days, each with a best above 0.
  - Dates may be at most one day after today.
  - Scores are integers from 0 to 10,000,000.
  - The board keeps 30 friends.
- **Text from codes is data.** Nicknames and other code text are always escaped before they join HTML.

## Review Focus

1. **Keys typed into the board's fields must not reach the game.**
   - Typing `p` or `r` must not open Settings or retry the run.
   - Arrow keys inside the field must not change the course.
   - The test types `Sparky` into the nickname field on the title screen and checks that Settings stayed closed.
2. **A nickname with markup** (`<b>`) is refused by the nickname rule. Codes are checked the same way, so markup never reaches the board.
3. **Pasting a save code into the friend box** gets its own message, pointing to Settings → Your save.
4. **A newer code from a known friend** updates that friend; it never duplicates them.
5. **The board's open or closed state** survives a re-render after adding or removing a friend.

---

### Task 1: Friends module, Daily hooks, acceptance test

**Files:**
- Create: `src/55b2-friends.js`
- Modify: `src/55b-daily.js` (exports, card and report hooks)
- Modify: `src/60-game.js` (`window.FF` gains `Friends`)
- Test: `tools/tests/friends-board.js`

**Interfaces:**
- **Daily gains:**
  - `points(date, best) -> 0..200`
  - `weekDates() -> string[7]`
  - `recentBests(n = 7) -> {date: best}`
- **Friends exposes:**
  - `encode(obj) -> string` and `decode(text) -> {ok, reason?, code?}`
  - `mine() -> string | ''`: empty until a nickname is set and a Daily has been played
  - `add(code) -> {ok, reason?, updated?}` and `remove(id)`
  - `list()`, `nick()`, `setNick(name) -> {ok, reason?}`
  - `cardHTML()`, `reportHTML(before, after)`, `passed(before, after) -> [{nick, score}]`
  - `KEY = 'ff-friends-v1'`
- **DOM hooks.**
  - The root is `.friends`. Its actions are `[data-fr]`: `share`, `nick-ok`, `add`, `check`, `confirm`, `cancel`, `remove`, `copy`.
  - The fields are `#fr-nick`, `#fr-paste` and `#fr-code`, and the messages go in `#fr-msg`.

- [ ] **Step 1: Write `friends-board.js`.** Serve over local http, as `save-transfer.js` does.
  - **Player A.**
    - Seed `ff-daily-v1` with today's best of 30,000 and the day before's best of 25,000.
    - Click `[data-fr=share]`, type `Sparky`, and assert Settings is not open. Then click `[data-fr=nick-ok]`.
    - Read `#fr-code` and check it matches `/^FFDAY1:[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/`.
  - **Player B.**
    - Seed today's best of 20,000.
    - Paste A's code. The preview matches `/^Sparky · \d days? this week · today 30,000$/`. Confirm.
    - The card shows `Next to beat: Sparky 30,000`.
    - In the Today list, Sparky is above You.
  - **Refusals.** Each leaves `ff-friends-v1` unchanged and shows its message:
    - a cut code: "damaged"
    - B's own code: "your own"
    - an `FFSAVE1:` save code: "Your save"
    - an encoded code with a date 3 days ahead: "isn't valid"
    - an encoded code with a score of 20,000,000: "isn't valid"
    - an encoded code with `v: 2`: "newer version"
  - **Passing a friend.**
    - `Daily.begin()`, then `Daily.finish(31000)`. The returned HTML includes `Passed Sparky (30,000)`.
    - The card then shows `Top of your board`.
  - **Newer code.**
    - A runs `Daily.begin()` and `Daily.finish(35000)` and shares again, with no nickname prompt this time.
    - B adds the new code. There is still 1 friend, and today shows 35,000.
  - **Remove.** Remove leaves 0 friends, and the board and Next line are gone.
  - **Errors.** The test ends with no page errors.
- [ ] **Step 2:** Run `node tools/tests/friends-board.js`. Expected: FAIL (no `[data-fr=share]`).
- [ ] **Step 3: Implement the module and the Daily hooks.**
  - The board sits in a `<details>`, closed by default. Its summary reads `Friends board · You're 2nd of 4 today`.
  - Keys typed in the board's fields stop at a `document` capture listener. Enter in `#fr-nick` submits; Escape is let through.
- [ ] **Step 4:** Rebuild, run the new test, and run `save-transfer.js`. Expected: PASS.
- [ ] **Step 5:** Check the Daily card (closed, open, with the paste box) and the report at 1280 × 720 and on an iPhone 13. Then commit.

### Task 2: Release 1.44 and publish

- [ ] Bump to 1.44.0 in `src/00-head.html`, `package.json` and `package-lock.json`.
- [ ] Write `HANDOFF-1.44.md`, update the README link, the guide paragraph and the HANDOFF-REVIEW line.
- [ ] Run the full suite: 0 failed. Commit and push.
- [ ] Publish the changed `dist` files with `publish_files` in patch mode. Verify their sha256 against the live files.
