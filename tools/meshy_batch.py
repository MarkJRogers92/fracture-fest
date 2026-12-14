#!/usr/bin/env python3
"""Batch Meshy generator: preview -> refine (texture) -> optional rigging.

Reads every manifests/*.json, one thread per asset (bounded), and downloads
every URL in each finished task immediately. Per-asset state.json records task
ids so a restart resumes waiting instead of paying again. A shared ledger and a
live balance floor cap total spend.
"""
import fcntl, json, os, re, subprocess, sys, threading, time, urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFESTS = ROOT / "manifests"
API = "https://api.meshy.ai/openapi"
BUDGET = int(os.environ.get("MESHY_BUDGET", "1500"))
START_BALANCE = int(os.environ.get("MESHY_START_BALANCE", "2901"))
FLOOR = int(os.environ.get("MESHY_FLOOR", str(START_BALANCE - BUDGET)))
COST = {"preview": 20, "refine": 10, "rig": 5}
MAX_INFLIGHT = int(os.environ.get("MESHY_INFLIGHT", "10"))
MODEL = os.environ.get("MESHY_MODEL", "meshy-7.5")
LEDGER = ROOT / "ledger.json"
LOCK = ROOT / ".submit.lock"
LOG = ROOT / "run.log"
sem = threading.Semaphore(MAX_INFLIGHT)
log_lock = threading.Lock()


def log(msg):
    line = time.strftime("%H:%M:%S ") + msg
    with log_lock:
        print(line, flush=True)
        with open(LOG, "a") as f:
            f.write(line + "\n")


def curl_json(method, url, body=None, timeout=60):
    cmd = ["curl", "-sS", "-X", method, "--max-time", str(timeout), "-w", "\n%{http_code}", url]
    if body is not None:
        cmd += ["-H", "Content-Type: application/json", "--data-binary", json.dumps(body)]
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        raise RuntimeError(f"curl rc={p.returncode} {p.stderr.strip()[:200]}")
    text, _, code = p.stdout.rpartition("\n")
    try:
        data = json.loads(text) if text.strip() else {}
    except json.JSONDecodeError:
        data = {"raw": text[:300]}
    return int(code), data


def balance():
    code, data = curl_json("GET", f"{API}/v1/balance")
    if code != 200:
        raise RuntimeError(f"balance {code} {data}")
    return int(data["balance"])


def submit(kind, url, body, tag):
    """Serialized, budget-checked submission. Returns task id or None."""
    cost = COST[kind]
    while True:
        with open(LOCK, "w") as lf:
            fcntl.flock(lf, fcntl.LOCK_EX)
            ledger = json.loads(LEDGER.read_text()) if LEDGER.exists() else {"spent_est": 0, "tasks": []}
            if ledger["spent_est"] + cost > BUDGET:
                log(f"BUDGET stop {tag} {kind}: ledger {ledger['spent_est']}+{cost} > {BUDGET}")
                return None
            bal = balance()
            if bal - cost < FLOOR:
                log(f"BUDGET stop {tag} {kind}: balance {bal} - {cost} < floor {FLOOR}")
                return None
            try:
                code, data = curl_json("POST", url, body, timeout=90)
            except RuntimeError as e:
                # Unknown whether it was created: record and never resubmit blindly.
                ledger["spent_est"] += cost
                ledger["tasks"].append({"tag": tag, "kind": kind, "id": None, "unknown": str(e)})
                LEDGER.write_text(json.dumps(ledger, indent=1))
                log(f"UNKNOWN submit {tag} {kind}: {e}")
                return None
            if code in (200, 201, 202) and data.get("result"):
                tid = data["result"]
                ledger["spent_est"] += cost
                ledger["tasks"].append({"tag": tag, "kind": kind, "id": tid, "balance_before": bal})
                LEDGER.write_text(json.dumps(ledger, indent=1))
                log(f"SUBMIT {tag} {kind} -> {tid} (balance {bal}, est spent {ledger['spent_est']})")
                return tid
        if code == 429:
            log(f"429 {tag} {kind}, retry in 20s: {str(data)[:160]}")
            time.sleep(20)
            continue
        if code == 402:
            log(f"INSUFFICIENT credit {tag} {kind}: {data}")
            return None
        log(f"REJECT {tag} {kind} {code}: {str(data)[:300]}")
        return None


def wait(url, tag, kind):
    last = None
    while True:
        try:
            code, data = curl_json("GET", url)
        except RuntimeError as e:
            log(f"poll error {tag} {kind}: {e}")
            time.sleep(15)
            continue
        if code != 200:
            log(f"poll {tag} {kind} http {code}: {str(data)[:160]}")
            time.sleep(20)
            continue
        st = data.get("status")
        if st != last:
            log(f"{tag} {kind}: {st} {data.get('progress', '')}")
            last = st
        if st in ("SUCCEEDED", "FAILED", "CANCELED", "EXPIRED"):
            return data
        time.sleep(12)


def reconcile(task, kind):
    actual = task.get("consumed_credits")
    if actual is None:
        return
    with open(LOCK, "w") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        ledger = json.loads(LEDGER.read_text())
        for t in ledger["tasks"]:
            if t.get("id") == task.get("id") and "actual" not in t:
                t["actual"] = actual
                ledger["spent_est"] += actual - COST[kind]
                LEDGER.write_text(json.dumps(ledger, indent=1))
                if actual != COST[kind]:
                    log(f"COST {task.get('id')} {kind}: actual {actual} vs est {COST[kind]}")
                break


def urls_in(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from urls_in(v, f"{path}.{k}" if path else k)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from urls_in(v, f"{path}.{i}")
    elif isinstance(obj, str) and obj.startswith("https://"):
        yield path, obj


def download_all(task, dest, prefix):
    dest.mkdir(parents=True, exist_ok=True)
    (dest / f"{prefix}_task.json").write_text(json.dumps(task, indent=1))
    n = 0
    for path, url in urls_in(task):
        ext = Path(urllib.parse.urlparse(url).path).suffix or ".bin"
        name = prefix + "_" + re.sub(r"[^A-Za-z0-9]+", "_", path).strip("_")
        if not name.endswith(ext.lstrip(".")):
            name += ext
        else:
            name = name[: -len(ext.lstrip("."))].rstrip("_") + ext
        out = dest / name
        if out.exists() and out.stat().st_size > 0:
            continue
        for attempt in range(4):
            part = out.with_name(out.name + ".part")
            p = subprocess.run(["curl", "-sS", "-f", "-L", "--max-time", "600", "-o", str(part), url],
                               capture_output=True, text=True)
            if p.returncode == 0:
                part.rename(out)
                n += 1
                break
            time.sleep(5 * (attempt + 1))
        else:
            log(f"DOWNLOAD FAIL {dest.name} {name}: {p.stderr.strip()[:160]}")
    return n


def process(project, a):
    slug = a["slug"]
    tag = f"{project}/{slug}"
    dest = ROOT / project / slug
    dest.mkdir(parents=True, exist_ok=True)
    sf = dest / "state.json"
    state = json.loads(sf.read_text()) if sf.exists() else {}
    state["spec"] = a
    save = lambda: sf.write_text(json.dumps(state, indent=1))
    save()
    if state.get("done"):
        return
    with sem:
        # Preview
        if not state.get("preview_id"):
            state["model"] = a.get("ai_model") or MODEL
            body = {"mode": "preview", "prompt": a["prompt"], "ai_model": state["model"],
                    "topology": "triangle", "target_polycount": a.get("polycount", 15000),
                    "should_remesh": True}
            if a.get("pose"):
                body["pose_mode"] = a["pose"]
            tid = submit("preview", f"{API}/v2/text-to-3d", body, tag)
            if not tid:
                state["error"] = "preview not submitted"; save(); return
            state["preview_id"] = tid; save()
        if state.get("preview_status") != "SUCCEEDED":
            t = wait(f"{API}/v2/text-to-3d/{state['preview_id']}", tag, "preview")
            reconcile(t, "preview")
            state["preview_status"] = t["status"]; save()
            download_all(t, dest / "preview", "preview")
            if t["status"] != "SUCCEEDED":
                state["error"] = f"preview {t['status']}: {t.get('task_error')}"; save(); return
        # Refine (texture)
        if not state.get("refine_id"):
            body = {"mode": "refine", "preview_task_id": state["preview_id"], "enable_pbr": True,
                    "ai_model": state.get("model", "latest")}
            if a.get("texture_prompt"):
                body["texture_prompt"] = a["texture_prompt"]
            tid = submit("refine", f"{API}/v2/text-to-3d", body, tag)
            if not tid:
                state["error"] = "refine not submitted"; save(); return
            state["refine_id"] = tid; save()
        if state.get("refine_status") != "SUCCEEDED":
            t = wait(f"{API}/v2/text-to-3d/{state['refine_id']}", tag, "refine")
            reconcile(t, "refine")
            state["refine_status"] = t["status"]; save()
            n = download_all(t, dest / "textured", "textured")
            log(f"DOWNLOADED {tag} textured: {n} files")
            if t["status"] != "SUCCEEDED":
                state["error"] = f"refine {t['status']}: {t.get('task_error')}"; save(); return
        # Rigging
        if a.get("rig_height"):
            if not state.get("rig_id"):
                body = {"input_task_id": state["refine_id"], "height_meters": a["rig_height"]}
                tid = submit("rig", f"{API}/v1/rigging", body, tag)
                if tid:
                    state["rig_id"] = tid; save()
                else:
                    state["rig_error"] = "rig not submitted"; save()
            if state.get("rig_id") and state.get("rig_status") != "SUCCEEDED":
                t = wait(f"{API}/v1/rigging/{state['rig_id']}", tag, "rig")
                reconcile(t, "rig")
                state["rig_status"] = t["status"]; save()
                n = download_all(t, dest / "rigged", "rigged")
                log(f"DOWNLOADED {tag} rigged: {n} files")
                if t["status"] != "SUCCEEDED":
                    state["rig_error"] = f"rig {t['status']}: {t.get('task_error')}"; save()
        state["done"] = True; save()
        log(f"DONE {tag}")


def main():
    started = set()
    threads = []
    idle_rounds = 0
    while True:
        new = 0
        for mf in sorted(MANIFESTS.glob("*.json")):
            m = json.loads(mf.read_text())
            for a in m["assets"]:
                key = (m["project"], a["slug"])
                if key in started:
                    continue
                started.add(key)
                th = threading.Thread(target=process, args=(m["project"], a), daemon=False)
                th.start(); threads.append(th); new += 1
        alive = sum(t.is_alive() for t in threads)
        if new:
            log(f"started {new} new assets; {alive} running")
        if alive == 0 and not new:
            idle_rounds += 1
            if idle_rounds >= int(os.environ.get("MESHY_IDLE_EXIT", "40")):
                log("all assets finished; exiting")
                return
        else:
            idle_rounds = 0
        time.sleep(15)


if __name__ == "__main__":
    main()
