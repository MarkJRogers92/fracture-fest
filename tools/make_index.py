#!/usr/bin/env python3
"""Write INDEX.md: every asset, its prompt, task ids, credits and files."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
lines = ["# Meshy asset library", "",
         "Generated with Meshy text-to-3D (preview, then a PBR texture refine; characters also rigged).",
         "Each asset folder has `preview/` (untextured), `textured/` and, for characters, `rigged/`",
         "(rigged GLB/FBX plus walking and running clips). `*_task.json` is the full Meshy task record.", ""]
total = 0
for proj in sorted(p for p in ROOT.iterdir() if p.is_dir() and p.name not in ("tools", "manifests")):
    lines += [f"## {proj.name}", "", "| Asset | Status | Credits | Main file | Prompt |", "|---|---|---|---|---|"]
    for a in sorted(d for d in proj.iterdir() if d.is_dir()):
        sf = a / "state.json"
        if not sf.exists():
            continue
        st = json.loads(sf.read_text())
        credits = 0
        for sub in ("preview", "textured", "rigged"):
            for tj in (a / sub).glob("*_task.json"):
                credits += json.loads(tj.read_text()).get("consumed_credits") or 0
        total += credits
        status = []
        status.append("textured" if st.get("refine_status") == "SUCCEEDED" else
                      ("untextured" if st.get("preview_status") == "SUCCEEDED" else "pending/failed"))
        if st["spec"].get("rig_height"):
            status.append("rigged" if st.get("rig_status") == "SUCCEEDED" else f"rig: {st.get('rig_status') or st.get('rig_error') or 'pending'}")
        main = next(iter(sorted((a / "rigged").glob("rigged_*rigged_character_glb*.glb"))), None) or \
            next(iter(sorted((a / "textured").glob("textured_model_urls.glb"))), None) or \
            next(iter(sorted((a / "preview").glob("preview_model_urls.glb"))), None)
        mainrel = main.relative_to(ROOT).as_posix() if main else "-"
        prompt = st["spec"]["prompt"].replace("|", "/")
        lines.append(f"| {a.name} | {', '.join(status)} | {credits} | `{mainrel}` | {prompt} |")
    lines.append("")
lines.insert(6, f"Total credits recorded on these tasks: **{total}**.\n")
(ROOT / "INDEX.md").write_text("\n".join(lines))
print(ROOT / "INDEX.md", total)
