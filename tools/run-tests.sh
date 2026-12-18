#!/usr/bin/env bash
# Build index.html first. All acceptance cases can open the file directly.
# Install Playwright with npm ci --prefix tools/tests and install Chromium or set FF_CHROMIUM_PATH.
set -e
root=$(cd "$(dirname "$0")/.." && pwd)
tests="$root/tools/tests"
out="${FF_TEST_OUT:-$root/tools/test-results}"
parallel="${FF_TEST_JOBS:-4}"
[[ $parallel =~ ^[1-9][0-9]*$ ]] || { echo 'FF_TEST_JOBS must be a positive integer' >&2; exit 2; }
mkdir -p "$out"
out=$(cd "$out" && pwd)
summary="$out/summary.txt"
: > "$summary"

# GNU timeout is optional on macOS (Homebrew names it gtimeout).
timer=''
if command -v timeout >/dev/null; then timer=timeout
elif command -v gtimeout >/dev/null; then timer=gtimeout
fi

# The remaining JavaScript files are acceptance tests. Skip manual probes and the in-page release harness.
cases=()
for file in "$tests"/*.js "$tests"/*.test.mjs; do
  case "${file##*/}" in release-23.js|padtest.js|reactmeasure.js|reacttest.js|reportshot.js|splash.js|titlecams.js) continue;; esac
  if [[ ${file##*/} == first-crash-warm.js ]]; then
    # Keep the timeout per group. Every venue still starts with a cold page.
    for i in {0..12}; do cases+=("$file#$i"); done
  elif [[ ${file##*/} == outfit-look.js ]]; then
    for i in 0 1 2 motion; do cases+=("$file#$i"); done
  elif [[ ${file##*/} == rides.js ]]; then
    for ride in wagon chair gurney scooter; do cases+=("$file#$ride"); done
  else
    cases+=("$file")
  fi
done
# Partition the full list across CI machines. Local runs still include every case.
if [[ -n $FF_TEST_SHARD ]]; then
  count=13
  [[ $FF_TEST_SHARD =~ ^([0-9]|1[0-2])$ ]] || exit 2
  group=()
  for ((i=FF_TEST_SHARD; i<${#cases[@]}; i+=count)); do
    group+=("${cases[i]}")
  done
  cases=("${group[@]}")
fi
# Keep all slots busy when long video or course tests finish after their neighbours.
runner_status=0
printf '%s\0' "${cases[@]}" | xargs -0 -n 1 -P "$parallel" bash -c '
  cd "$1" || exit 1
  file=$3
  name=${file##*/}
  if [[ $name == first-crash-warm.js#* ]]; then
    export FF_WARM_GROUP="${name##*#}/13"
    file=${file%#*}
  elif [[ $name == outfit-look.js#* ]]; then
    export FF_OUTFIT_GROUP="${name##*#}"
    file=${file%#*}
  elif [[ $name == rides.js#* ]]; then
    export FF_RIDES="${name##*#}"
    file=${file%#*}
  fi
  args=()
  if [[ "$name" == *.test.mjs ]]; then args+=(--test); fi
  if [[ -n "$2" ]]; then limit=("$2" 1500); else limit=(); fi
  code=0
  "${limit[@]}" node "${args[@]}" "$file" > "$name.log" 2>&1 || code=$?
  printf "%s exit=%s\n" "$name" "$code" | tee -a summary.txt
  if (( code != 0 )); then
    # Keep the failed assertion visible in Actions even on a device without
    # an archive reader. Preserve the full job artifact and exit status.
    printf "\n--- %s ---\n" "$name"
    tail -c 3000 "$name.log"
  fi
  exit "$code"
' _ "$out" "$timer" || runner_status=$?
passed=$(grep -c ' exit=0$' "$summary" || true)
failed=$(( ${#cases[@]} - passed ))
printf 'DONE: %s tests, %s failed\n' "${#cases[@]}" "$failed" | tee -a "$summary"
(( failed == 0 && runner_status == 0 ))
