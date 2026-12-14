#!/usr/bin/env python3
"""Spend the last credits on animation clips for already-rigged characters.

Submits in priority order until Meshy refuses for lack of credit (a refusal
creates nothing), waits for every accepted clip, and downloads all its files
into <asset>/animations/<clip>/.
"""
import json, sys, threading, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import meshy_batch as mb  # reuse curl_json, wait, download_all, log

ROOT = mb.ROOT
CLIPS = [
    ("fracture-fest/ff-nurse", 298, "cheer-both-hands"),
    ("fracture-fest/ff-surgeon", 317, "shrug"),
    ("fracture-fest/ff-grandpa", 26, "angry-stomp"),
    ("fracture-fest/ff-bone-mascot", 66, "boom-dance"),
    ("fracture-fest/ff-daredevil", 59, "victory-cheer"),
    ("marktv/mtv-night-owl", 28, "big-wave-hello"),
    ("final-walkthrough/fw-ruth-1978", 11, "idle"),
    ("final-walkthrough/fw-fitter-1978", 128, "hammer-swing"),
    ("fracture-fest/ff-nurse", 0, "idle"),
    ("fracture-fest/ff-surgeon", 36, "confused-scratch"),
    ("fracture-fest/ff-daredevil", 291, "wave-for-help"),
    ("fracture-fest/ff-grandpa", 311, "talking-angry"),
    ("fracture-fest/ff-bone-mascot", 303, "cheer-both-hands"),
    ("final-walkthrough/fw-june-1978", 12, "idle"),
    ("marktv/mtv-night-owl", 0, "idle"),
]
STATE = ROOT / "animations.json"


def main():
    st = json.loads(STATE.read_text()) if STATE.exists() else {}
    for asset, action, name in CLIPS:
        key = f"{asset}:{name}"
        if st.get(key, {}).get("id"):
            continue
        rig = json.loads((ROOT / asset / "state.json").read_text()).get("rig_id")
        if not rig:
            mb.log(f"ANIM skip {key}: no rig"); continue
        code, data = mb.curl_json("POST", f"{mb.API}/v1/animations", {"rig_task_id": rig, "action_id": action}, timeout=90)
        if code in (200, 201, 202) and data.get("result"):
            st[key] = {"id": data["result"], "asset": asset, "name": name, "action_id": action}
            STATE.write_text(json.dumps(st, indent=1))
            mb.log(f"ANIM SUBMIT {key} -> {data['result']}")
        else:
            mb.log(f"ANIM STOP at {key}: http {code} {str(data)[:200]}")
            break
        time.sleep(1)

    def finish(key, rec):
        t = mb.wait(f"{mb.API}/v1/animations/{rec['id']}", key, "animate")
        rec["status"] = t["status"]; rec["credits"] = t.get("consumed_credits")
        n = mb.download_all(t, ROOT / rec["asset"] / "animations" / rec["name"], "anim")
        mb.log(f"ANIM DOWNLOADED {key}: {t['status']} {n} files, credits {t.get('consumed_credits')}")

    threads = [threading.Thread(target=finish, args=(k, r)) for k, r in st.items() if r.get("status") != "SUCCEEDED"]
    for th in threads: th.start()
    for th in threads: th.join()
    STATE.write_text(json.dumps(st, indent=1))
    mb.log(f"ANIM done: {sum(r.get('status') == 'SUCCEEDED' for r in st.values())} clips")


if __name__ == "__main__":
    main()
