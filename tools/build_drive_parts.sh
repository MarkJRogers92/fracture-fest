#!/usr/bin/env bash
# Pack each asset folder into a solid .tar.xz (dedupes the textures Meshy embeds
# in GLB/FBX/USDZ and also ships as loose PNGs), then split into Drive-sized parts.
# Usage: tools/build_drive_parts.sh            (run from /home/user/meshy-assets)
set -euo pipefail
ROOT=/home/user/meshy-assets
OUT=$ROOT/drive-parts
PART=${PART_BYTES:-6800000}
cd "$ROOT"
pack() {
  local dir=$1 proj=${1%%/*} slug=${1##*/}
  mkdir -p "$OUT/$proj"
  local f="$OUT/$proj/$slug.tar.xz"
  [ -s "$f.done" ] && return 0
  tar --sort=name -cf - --exclude='*_output_*' --exclude='*.part' "$dir" \
    | xz -9 -T1 --lzma2=preset=9,dict=192MiB > "$f.tmp"
  mv "$f.tmp" "$f"
  rm -f "$f".part*
  if [ "$(stat -c%s "$f")" -gt "$PART" ]; then
    split -b "$PART" -d -a 3 --numeric-suffixes=1 "$f" "$f."
  fi
  echo "$(stat -c%s "$f")" > "$f.done"
  echo "packed $dir -> $(du -h "$f" | cut -f1)"
}
export -f pack; export OUT PART
ls -d fracture-fest/*/ marktv/*/ final-walkthrough/*/ | sed 's#/$##' \
  | xargs -P4 -I{} bash -c 'pack {}'
echo ALL_PACKED
