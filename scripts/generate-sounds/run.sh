#!/usr/bin/env bash
# Regenerates every letter sound from src/letters.ts.
# Usage: scripts/generate-sounds/run.sh [voice]   (default voice: fr_FR-siwis-medium)
# Needs: python3, ffmpeg, network access to huggingface.co the first time (voice download).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
VOICE="${1:-fr_FR-siwis-medium}"
CACHE="${PIPER_CACHE:-$HOME/.cache/piper-voices}"
mkdir -p "$CACHE"
if [ ! -d "$HERE/.venv" ]; then python3 -m venv "$HERE/.venv" && "$HERE/.venv/bin/pip" install -q -r "$HERE/requirements.txt"; fi
# download the voice once
V="${VOICE#fr_FR-}"; NAME="${V%-*}"; QUAL="${V##*-}"
for ext in onnx onnx.json; do
  f="$CACHE/$VOICE.$ext"
  [ -s "$f" ] || curl -sfL -o "$f" "https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/$NAME/$QUAL/$VOICE.$ext"
done
(cd "$ROOT" && npx vite-node scripts/generate-sounds/export-letters.ts > "$HERE/letters.json")
"$HERE/.venv/bin/python" "$HERE/generate.py" --voice "$CACHE/$VOICE.onnx" --data "$HERE/letters.json" --out "$ROOT/public/assets/audio/sons" --review "$HERE/review.json"
