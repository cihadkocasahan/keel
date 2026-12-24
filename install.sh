#!/bin/sh
# install.sh — Linux/macOS kurulumu: Keel'i klonlar ya da gunceller, makine kurulumunu Node'a devreder
# (node scripts/keel.mjs install). Sir istemez; arac secimi bayraklarla, yoksa makinede bulunan araclar.
#
#   KEEL_KEEL_REPO=<git-url> curl -fsSL <raw-url>/install.sh | sh -s -- --claude --codex
#   ./install.sh --all                 (Keel klonunun icinden; klonu guncellemez)
#   ./install.sh --dry-run             (yalniz plani gosterir)
#
# Keel klasoru: KEEL_HOME (eski: AGENT_KIT_DIR), yoksa ~/.keel. Kaldirmak: node <Keel>/scripts/keel.mjs uninstall
set -eu

if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(+process.versions.node.split(".")[0] < 18)'; then
  echo "[Keel] Node 18 veya ustu gerekli: https://nodejs.org" >&2
  exit 1
fi

here=$(cd "$(dirname "$0")" 2>/dev/null && pwd || true)
if [ -n "$here" ] && [ -f "$here/scripts/keel.mjs" ] && [ -f "$here/payload/payload.json" ]; then
  DIR=$here
else
  DIR=${KEEL_HOME:-${AGENT_KIT_DIR:-$HOME/.keel}}
  if [ -d "$DIR/.git" ]; then
    echo "[Keel] Guncelleniyor: $DIR"
    git -C "$DIR" pull --ff-only
  elif [ -f "$DIR/scripts/keel.mjs" ]; then
    :
  elif [ -n "${KEEL_KEEL_REPO:-${AGENT_KEEL_REPO:-}}" ]; then
    REPO=${KEEL_KEEL_REPO:-$AGENT_KEEL_REPO}
    echo "[Keel] Klonlaniyor: $REPO -> $DIR"
    git clone "$REPO" "$DIR"
  else
    echo "[Keel] Keel bulunamadi ($DIR) ve KEEL_KEEL_REPO verilmedi." >&2
    exit 1
  fi
fi

exec node "$DIR/scripts/keel.mjs" install "$@"
