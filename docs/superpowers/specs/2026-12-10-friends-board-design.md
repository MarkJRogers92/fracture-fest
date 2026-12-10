# Daily Shift friends board (score codes)

Approach picked in conversation on 2026-12-10. The design below is waiting for the user's approval.

## Why

The user wants a leaderboard for "anyone with the link". The published game can't run one:

- The artifact's shared storage only lets signed-in members of the owner's organization write. Signed-out visitors get nothing at all.
- The page can't contact any other server.
- Only a plain `#name` passes from the artifact URL into the page, so a link can't carry a score either.

What's left is to have players carry scores themselves, as codes they paste.

## Goals

- Anyone playing the Daily Shift can share their result and see friends' results on their own board, with no account and no server.
- One shared code covers the whole week, so a friend doesn't need a new code every day to stay on the board.
- The Daily card shows who to beat next. The report says who you passed.

**Non-goals:**
- one global ranking
- live updates
- links that carry a score
- boards for courses other than the Daily Shift

**Anti-goals:**
- A pasted code that can break the game or its save.
- A board that claims to be global or verified.
- Cluttering the title screen for players who never add a friend.

## Approaches

1. **Score codes pasted by hand (picked).** Works for everyone on today's link. It needs no server or cost and keeps the game's no-network rule. The trade-off: it's a friends board, and a code can be faked by someone determined.
2. **A global board on a second, self-hosted link.** One true ranking. The trade-off: a different address, a server to run and moderate, and network calls in that build.
3. **An organization-only board** in the artifact's shared storage. The trade-off: public-link visitors never see it.

## Design

**Nickname.**
- The first time a player shares, the game asks for a nickname: 1 to 16 characters, letters, digits, spaces and `-_.'`, trimmed.
- The nickname is kept in the new key `ff-friends-v1`. It can be changed from the board.

**Sharing.**
- A new **Share score** button sits on the Daily report and on the Daily card once you've played today.
- It copies a code and shows it in a read-only box, as Copy save code does.
- The code is `FFDAY1:` followed by base64 JSON: `{n: nickname, id: random player id, d: {date: best}}`.
  - `d` holds the last 7 days that have a best score.
  - The player id is made once and kept in `ff-friends-v1`. It lets a newer code from the same player replace the older one, even if they rename.
  - A short checksum catches codes that were cut short or mistyped. It is not a security feature.

**Adding a friend.**
- **Add a friend's code** opens a paste box under the week strip.
- Before saving, the game shows `Sam · 3 days this week · today 31,500`.
- The board refuses, with a plain reason, codes that are:
  - damaged or cut short
  - your own
  - not Fracture Fest codes
  - from a newer version
  - holding dates more than a day in the future, or scores outside 0 to 10,000,000
- The board keeps 30 friends. Adding a 31st asks you to remove one first.

**Board.** It appears only once a friend has been added.
- **Today:** you and your friends ranked by today's best. Friends with no score today are listed under "not played yet".
- **This week:** you and your friends ranked by week points, using the same 0 to 200 per day the week strip already uses (each day's best divided by that day's target).
- Each friend row shows how old their code is ("code from 2 days ago") and has a Remove button.

**Daily card and report.**
- The Daily card adds one line: `Next to beat: Sam 31,500`, or `Top of your board` when you're first.
- The Daily report adds `Passed Sam (31,500)` when this run moved you past one or more friends today.

**Storage.**
- `ff-friends-v1` = `{nick, id, friends: [{id, nick, days: {date: best}, added}]}`.
- It is validated on load the way `ff-daily-v1` is, and bad entries are dropped.
- Save transfer carries it, since every `ff-*` progress key transfers.

**Code.** A new module next to `src/55b-daily.js`. Daily gains a hook for the board line and the report line.

**Tests.** A new acceptance test, with two contexts as two players:
- Player A shares.
- Player B adds A's code and sees A ranked on Today and This week, and sees `Next to beat`.
- B beats A's score and sees `Passed`.
- A newer code from A replaces the old entry.
- Refusals leave storage unchanged.
- Remove works.

## Left to the builder

- Exact layout of the board inside the Daily card on desktop and phone, checked with the tour.
- Whether the nickname prompt is inline or a small dialog. It must not use `prompt()`, which the viewer blocks.
