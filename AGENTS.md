# Fracture Fest development

The [repository](https://github.com/MarkJRogers92/fracture-fest) has one release branch, `main`. The [official game](https://markjrogers92.github.io/fracture-fest/) runs on GitHub Pages. Older handoffs, review notes and downloaded patches are historical references. The previous host is for moving saves only.

## Start each task

- On the shared Mac, start in `~/Code/fracture-fest`. The separate `fracture-fest-riders` folder is an old experiment. On another machine, clone the repository above.
- Check `git remote get-url origin`, `git status --short --branch`, then `git fetch origin`. Read the current version from `package.json` and check `git log -1 --oneline origin/main`. If offline, report the last verified commit and sync before releasing.
- In a clean checkout on `main`, use `git pull --ff-only origin main`. Start new work from the fetched `origin/main`. If someone else is editing, use a separate branch and worktree, e.g. `git worktree add -b fix/topic ../ff-topic origin/main`. Preserve local edits and ongoing branches. Never reset someone else's work or reapply an old patch as a starting point.
- Read [HANDOFF.md](HANDOFF.md) for the code map. Edit source under `src/`, `assets/` or `tools/`. Rebuild generated files. Keep browser saves compatible and the offline game self-contained.

## Verify and release

Use Node 24 and `npm ci`. Install browser test dependencies with `npm ci --prefix tools/tests` when needed. After source changes run `npm run build`, `node --test tools/tests/*.test.mjs` and relevant browser checks from [HANDOFF.md](HANDOFF.md). Include the changed source, regenerated `dist/` and `WEB-SHA256.txt` together. The standalone root `index.html` is an ignored offline build.

Before integration, fetch again and reconcile any intervening commits on `origin/main`. Rebuild and retest the combined source. Push or merge only as authorized by the owner. A push to `main` publishes the game. Never force-push the release branch. Keep `package.json`'s `homepage` as the single destination for game links.

For a release, verify the Pages workflow for that commit and compare the live HTML and game script to the manifest. Report the branch, commit, checks and observed live version. A branch push alone does not establish publication.
