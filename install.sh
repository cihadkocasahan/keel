#!/bin/sh
# install.sh — Linux/macOS kurulumu: kiti klonlar ya da gunceller, makine kurulumunu Node'a devreder
# (node scripts/kit.mjs install). Sir istemez; arac secimi bayraklarla, yoksa makinede bulunan araclar.
#
#   KEEL_KIT_REPO=<git-url> curl -fsSL <raw-url>/install.sh | sh -s -- --claude --codex
#   ./install.sh --all                 (kit klonunun icinden; klonu guncellemez)
#   ./install.sh --dry-run             (yalniz plani gosterir)
#
# Kit klasoru: KEEL_KIT_DIR (eski: AGENT_KIT_DIR), yoksa ~/.keel. Kaldirmak: node <kit>/scripts/kit.mjs uninstall
set -eu

if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(+process.versions.node.split(".")[0] < 18)'; then
  echo "[kit] Node 18 veya ustu gerekli: https://nodejs.org" >&2
  exit 1
fi

here=$(cd "$(dirname "$0")" 2>/dev/null && pwd || true)
if [ -n "$here" ] && [ -f "$here/scripts/kit.mjs" ] && [ -f "$here/payload/payload.json" ]; then
  DIR=$here
else
  DIR=${KEEL_KIT_DIR:-${AGENT_KIT_DIR:-$HOME/.keel}}
  if [ -d "$DIR/.git" ]; then
    echo "[kit] Guncelleniyor: $DIR"
    git -C "$DIR" pull --ff-only
  elif [ -f "$DIR/scripts/kit.mjs" ]; then
    :
  elif [ -n "${KEEL_KIT_REPO:-${AGENT_KIT_REPO:-}}" ]; then
    REPO=${KEEL_KIT_REPO:-$AGENT_KIT_REPO}
    echo "[kit] Klonlaniyor: $REPO -> $DIR"
    git clone "$REPO" "$DIR"
  else
    echo "[kit] Kit bulunamadi ($DIR) ve KEEL_KIT_REPO verilmedi." >&2
    exit 1
  fi
fi

exec node "$DIR/scripts/kit.mjs" install "$@"
