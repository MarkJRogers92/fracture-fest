#!/usr/bin/env python3
"""Push each finished asset to an orphan `meshy-assets` branch of its project's repo.

Skips byte-identical duplicate downloads (Meshy lists each URL twice), USDZ and STL
(both regenerate from the GLB/OBJ). One commit and push per asset, so every
finished asset is durable on GitHub as soon as possible.
"""
import filecmp, json, os, shutil, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUSH = Path("/home/user/asset-push")
BRANCH = "meshy-assets"
REPOS = json.loads(os.environ.get("MESHY_REPOS", json.dumps({
    "fracture-fest": "MarkJRogers92/fracture-fest",
    "marktv": "MarkJRogers92/marktv-pilot",
    "final-walkthrough": "MarkJRogers92/marktv-pilot",
})))
LOCAL = {"MarkJRogers92/fracture-fest": "fracture-fest", "MarkJRogers92/marktv-pilot": "marktv"}
SUBDIR = {"final-walkthrough": "final-walkthrough"}
SKIP_EXT = {".usdz", ".stl"}
MSG_TAIL = ("\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n"
            "Claude-Session: https://claude.ai/code/session_01Vf9mX5JQxTqiYJcjmgtXLH")
LOG = ROOT / "sync.log"


def log(m):
    line = time.strftime("%H:%M:%S ") + m
    print(line, flush=True)
    with open(LOG, "a") as f:
        f.write(line + "\n")


def git(repo, *args, check=True):
    p = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True)
    if check and p.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)}: {p.stderr.strip()[-400:]}")
    return p


def ensure_repo(project):
    repo = PUSH / LOCAL[REPOS[project]]
    if not (repo / ".git").exists():
        repo.mkdir(parents=True, exist_ok=True)
        git(repo, "init", "-q", "-b", BRANCH)
        git(repo, "remote", "add", "origin", f"https://github.com/{REPOS[project]}")
        git(repo, "config", "user.name", "Claude")
        git(repo, "config", "user.email", "noreply@anthropic.com")
        (repo / "README.md").write_text(
            "# Meshy asset library\n\nGenerated 3D assets kept on this orphan branch (never merged into main).\n"
            "See INDEX.md for prompts, task ids and credits. Each folder: `preview/` untextured mesh,\n"
            "`textured/` GLB, FBX, OBJ+MTL and PBR texture PNGs, `rigged/` (characters) rig plus walk/run clips.\n")
        git(repo, "add", "-A")
        git(repo, "commit", "-q", "-m", "Start Meshy asset library branch" + MSG_TAIL)
    return repo


def copy_asset(src, dst):
    for sub in ("preview", "textured", "rigged"):
        s = src / sub
        if not s.is_dir():
            continue
        files = sorted(s.iterdir())
        names = {f.name for f in files}
        for f in files:
            if f.suffix.lower() in SKIP_EXT:
                continue
            if sub == "preview" and f.suffix.lower() in (".fbx", ".obj", ".mtl"):
                continue  # same geometry as the textured model; keep the preview GLB only
            if "_output_" in f.name:
                twin = f.name.replace("_output_", "_", 1)
                if twin in names and filecmp.cmp(f, s / twin, shallow=False):
                    continue
            out = dst / sub / f.name.replace(f"{sub}_", "", 1)
            out.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(f, out)
    anim = src / "animations"
    if anim.is_dir():
        for f in sorted(anim.rglob("*")):
            if f.is_file() and not f.name.endswith(".part"):
                out = dst / "animations" / f.relative_to(anim)
                out.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, out)
    shutil.copy2(src / "state.json", dst / "state.json")


def push(repo):
    for attempt in range(4):
        p = git(repo, "-c", "push.negotiate=true", "push", "-u", "origin", BRANCH, check=False)
        if p.returncode == 0:
            return True
        log(f"push failed ({attempt + 1}/4) {repo.name}: {p.stderr.strip()[-300:]}")
        time.sleep(5 * 2 ** attempt)
    return False


def sync_once():
    synced_f = ROOT / "synced.json"
    synced = json.loads(synced_f.read_text()) if synced_f.exists() else {}
    pending = 0
    for project, slug_repo in REPOS.items():
        pdir = ROOT / project
        if not pdir.is_dir():
            continue
        for a in sorted(d for d in pdir.iterdir() if d.is_dir()):
            sf = a / "state.json"
            if not sf.exists():
                continue
            st = json.loads(sf.read_text())
            terminal = st.get("done") or st.get("error")
            if not terminal:
                pending += 1
                continue
            key = f"{project}/{a.name}"
            if synced.get(key) == "ok":
                continue
            repo = ensure_repo(project)
            dst = repo / SUBDIR.get(project, "") / a.name
            if dst.exists():
                shutil.rmtree(dst)
            copy_asset(a, dst)
            git(repo, "add", "-A")
            if git(repo, "diff", "--cached", "--quiet", check=False).returncode != 0:
                git(repo, "commit", "-q", "-m", f"Add Meshy asset {a.name}" + MSG_TAIL)
            if push(repo):
                synced[key] = "ok"
                size = sum(f.stat().st_size for f in dst.rglob("*") if f.is_file()) / 1e6
                log(f"PUSHED {key} ({size:.1f} MB) -> {slug_repo}@{BRANCH}")
            else:
                synced[key] = "push-failed"
                log(f"PUSH FAILED {key}")
            synced_f.write_text(json.dumps(synced, indent=1))
    return pending


def push_extras():
    """INDEX.md and contact sheets into every repo."""
    subprocess.run([sys.executable, str(ROOT / "tools/make_index.py")], capture_output=True)
    subprocess.run([sys.executable, str(ROOT / "tools/contact_sheet.py")], capture_output=True)
    for project in REPOS:
        repo = PUSH / LOCAL[REPOS[project]]
        if not (repo / ".git").exists():
            continue
        shutil.copy2(ROOT / "INDEX.md", repo / "INDEX.md")
        cs = ROOT / f"contact-sheet-{project}.png"
        if cs.exists():
            shutil.copy2(cs, repo / f"contact-sheet-{project}.png")
        mdir = repo / "manifests"
        mdir.mkdir(exist_ok=True)
        for m in (ROOT / "manifests").glob("*.json"):
            shutil.copy2(m, mdir / m.name)
        tdir = repo / "tools"
        tdir.mkdir(exist_ok=True)
        for t in (ROOT / "tools").glob("*.py"):
            shutil.copy2(t, tdir / t.name)
        git(repo, "add", "-A")
        if git(repo, "diff", "--cached", "--quiet", check=False).returncode != 0:
            git(repo, "commit", "-q", "-m", "Update asset index and contact sheet" + MSG_TAIL)
            if push(repo):
                log(f"PUSHED index/contact sheet -> {REPOS[project]}@{BRANCH}")


if __name__ == "__main__":
    once = "--once" in sys.argv
    last_extra = 0
    while True:
        pending = sync_once()
        if time.time() - last_extra > 300 or once:
            push_extras(); last_extra = time.time()
        if once:
            break
        runner_alive = subprocess.run(["pgrep", "-f", "meshy_batch.py"], capture_output=True).returncode == 0
        if not runner_alive and pending == 0:
            sync_once(); push_extras()
            log("sync finished; exiting")
            break
        time.sleep(30)
