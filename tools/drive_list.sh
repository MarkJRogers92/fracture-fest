#!/usr/bin/env bash
# Re-split finished archives into 7-Zip-style pieces (name.tar.xz.001, .002, ...)
# and print one upload line per piece: <project>\t<title>\t<sha256>\t<abs path>
set -euo pipefail
OUT=/home/user/meshy-assets/drive-parts; PART=6800000
for done in "$OUT"/*/*.tar.xz.done; do
  f=${done%.done}
  if [ "$(stat -c%s "$f")" -gt "$PART" ] && [ ! -e "$f.001" ]; then
    rm -f "$f".part*
    split -b "$PART" -d -a 3 --numeric-suffixes=1 "$f" "$f."
  fi
done
for done in "$OUT"/*/*.tar.xz.done; do
  f=${done%.done}; proj=$(basename "$(dirname "$f")")
  if [ -e "$f.001" ]; then set -- "$f".[0-9][0-9][0-9]; else set -- "$f"; fi
  for p in "$@"; do
    [ -e "$p.sha" ] || sha256sum "$p" | cut -d' ' -f1 > "$p.sha"
    printf '%s\t%s\t%s\t%s\n' "$proj" "$(basename "$p")" "$(cat "$p.sha")" "$p"
  done
done
