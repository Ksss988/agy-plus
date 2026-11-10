#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.fnm/current/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  if [ -s "$HOME/.nvm/nvm.sh" ]; then
    . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
  fi
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[AGY+] Error: Node.js (>= 18) was not found in PATH."
  echo "Please install Node.js from https://nodejs.org or via Homebrew (brew install node)."
  read -r -p "Press Enter to exit..."
  exit 1
fi

echo "[AGY+] Starting AGY+ companion for Antigravity..."
node "$SCRIPT_DIR/bin/agy-plus.js" start "$@"
sleep 1
