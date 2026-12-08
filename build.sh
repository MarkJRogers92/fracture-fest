#!/bin/sh
set -eu
cd "$(dirname "$0")"
node tools/build.mjs
