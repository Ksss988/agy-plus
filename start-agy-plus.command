#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/Library/Application Support/fnm/aliases/default/bin:$HOME/.local/share/fnm/aliases/default/bin:$HOME/.fnm/current/bin:$HOME/.fnm/aliases/default/bin:$PATH"

is_supported_node() {
  local bin="$1"
  [ -x "$bin" ] || return 1
  local ver
  ver="$("$bin" -v 2>/dev/null || true)"
  ver="${ver#v}"
  local major="${ver%%.*}"
  case "$major" in
    ''|*[!0-9]*) return 1 ;;
    *) [ "$major" -ge 18 ] ;;
  esac
}

NODE_BIN=""
if command -v node >/dev/null 2>&1; then
  CANDIDATE_NODE="$(command -v node)"
  if is_supported_node "$CANDIDATE_NODE"; then
    NODE_BIN="$CANDIDATE_NODE"
  fi
fi

if [ -z "$NODE_BIN" ] && [ -s "$HOME/.nvm/nvm.sh" ]; then
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
  if command -v node >/dev/null 2>&1; then
    CANDIDATE_NODE="$(command -v node)"
    if is_supported_node "$CANDIDATE_NODE"; then
      NODE_BIN="$CANDIDATE_NODE"
    fi
  fi
fi

if [ -z "$NODE_BIN" ]; then
  for candidate in \
    "/opt/homebrew/bin/node" \
    "/usr/local/bin/node" \
    "$HOME/.volta/bin/node" \
    "$HOME/Library/Application Support/fnm/aliases/default/bin/node" \
    "$HOME/.local/share/fnm/aliases/default/bin/node" \
    "$HOME/.fnm/current/bin/node" \
    "$HOME/.fnm/aliases/default/bin/node"; do
    if is_supported_node "$candidate"; then
      NODE_BIN="$candidate"
      break
    fi
  done
fi

if [ -z "$NODE_BIN" ]; then
  for fnm_dir in \
    "$HOME/Library/Application Support/fnm/node-versions" \
    "$HOME/.local/share/fnm/node-versions" \
    "$HOME/.fnm/node-versions"; do
    if [ -d "$fnm_dir" ]; then
      for candidate in "$fnm_dir"/*/installation/bin/node; do
        if is_supported_node "$candidate"; then
          NODE_BIN="$candidate"
        fi
      done
      [ -n "$NODE_BIN" ] && break
    fi
  done
fi

if [ -z "$NODE_BIN" ]; then
  echo "[AGY+] Error: Node.js (>= 18.0.0) was not found."
  if command -v node >/dev/null 2>&1; then
    echo "Detected unsupported Node.js $(node -v 2>/dev/null || true) at $(command -v node)."
  fi
  echo "Please install Node.js 18+ (22 LTS recommended) from https://nodejs.org or via Homebrew (brew install node)."
  read -r -p "Press Enter to exit..."
  exit 1
fi

export PATH="$(dirname "$NODE_BIN"):$PATH"
echo "[AGY+] Starting AGY+ companion for Antigravity..."
set +e
"$NODE_BIN" "$SCRIPT_DIR/bin/agy-plus.js" start "$@"
EXIT_CODE=$?
set -e

if [ "$EXIT_CODE" -eq 2 ]; then
  echo ""
  echo "[AGY+] Antigravity is running without a debug port (common after a client update)."
  read -r -p "Gracefully restart Antigravity now to enable AGY+? [Y/n] " REPLY
  case "$REPLY" in
    ''|[Yy]|[Yy][Ee][Ss])
      set +e
      "$NODE_BIN" "$SCRIPT_DIR/bin/agy-plus.js" start --relaunch "$@"
      EXIT_CODE=$?
      set -e
      ;;
    *)
      exit 0
      ;;
  esac
fi

if [ "$EXIT_CODE" -ne 0 ]; then
  echo ""
  echo "[AGY+] Startup failed (exit code $EXIT_CODE)."
  read -r -p "Press Enter to exit..."
  exit "$EXIT_CODE"
fi

sleep 1
