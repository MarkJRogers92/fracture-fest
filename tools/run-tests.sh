#!/bin/bash
# Runs the acceptance suite four tests at a time and writes one line per test to tools/test-results/summary.txt.
# careertest.js and tuttest.js load the game from a local server: start one first, from the repository root:
#   python3 -m http.server 8038 --bind 127.0.0.1
# The rest open index.html as a file. Build first (node tools/build.mjs). A full run takes about 30 minutes.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; T="$ROOT/tools/tests"; OUT="$ROOT/tools/test-results"
mkdir -p "$OUT"; : > "$OUT/summary.txt"
run() { (cd "$OUT" && timeout 1500 node "$T/$1" > "$1.log" 2>&1); echo "$1 exit=$?" >> "$OUT/summary.txt"; }
for batch in "settle-report.js seedtest.js regress.js input-transitions.js" "settle-view.js cliptest.js bail-window.js trick-finish.js" \
  "careertest.js bullet-doubles.js landing-guide.js called-shot.js" "rank-judges.js bail-at-lip.js set-dressing.js postcard.js" \
  "safety-landing.js tuttest.js carwash-fans.js daily-drill.js" "patient-rider.js wind-gear.js security-guard.js medic-gurney.js" \
  "carwash-attendant.js safety-guide.js xray-readable.js"; do
  for t in $batch; do run "$t" & done; wait
done
(cd "$ROOT" && timeout 300 node --test tools/tests/career-progress.test.mjs > "$OUT/career-progress.log" 2>&1); echo "career-progress exit=$?" >> "$OUT/summary.txt"
fails=$(grep -vc 'exit=0' "$OUT/summary.txt"); echo "DONE: $(wc -l < "$OUT/summary.txt") tests, $fails failed" | tee -a "$OUT/summary.txt"
