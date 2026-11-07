#!/usr/bin/env bash
# Source this script to export environment variables from apps/agent/.env.local and apps/web/.env.local
# Usage: source scripts/load-env.sh

if [ -n "$ZSH_VERSION" ]; then
  SCRIPT_PATH="${(%):-%x}"
elif [ -n "$BASH_VERSION" ]; then
  SCRIPT_PATH="${BASH_SOURCE[0]}"
else
  SCRIPT_PATH="$0"
fi

SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_PATH")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

_LOADED_BY_SCRIPT=" "

load_file() {
  local file="$1"
  [ -f "$file" ] || return 0

  while IFS= read -r line || [ -n "$line" ]; do
    # Strip leading and trailing whitespace
    line="$(echo "$line" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
    [ -z "$line" ] && continue

    # Ignore comments
    [[ "$line" =~ ^# ]] && continue

    # Strip optional export prefix
    if [[ "$line" =~ ^export[[:space:]]+ ]]; then
      line="${line#export}"
      line="$(echo "$line" | sed -e 's/^[[:space:]]*//')"
    fi

    # Require an assignment operator
    if [[ "$line" != *"="* ]]; then
      continue
    fi

    local key="${line%%=*}"
    local val="${line#*=}"

    # Trim whitespace around key and value
    key="$(echo "$key" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"

    # Must be a valid identifier
    [[ "$key" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]] || continue

    # Skip exporting if already defined in the caller's environment
    if eval "[ -n \"\${$key+x}\" ]"; then
      case "$_LOADED_BY_SCRIPT" in
        *" $key "*) ;;
        *) continue ;;
      esac
    fi

    val="$(echo "$val" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"

    # Strip outer single/double quotes or unquoted inline comments
    if [[ "$val" =~ ^\"(.*)\"$ ]]; then
      val="${val#\"}"
      val="${val%\"}"
    elif [[ "$val" =~ ^\'(.*)\'$ ]]; then
      val="${val#\'}"
      val="${val%\'}"
    else
      val="$(echo "$val" | sed -E 's/[[:space:]]+#.*$//')"
    fi

    export "$key"="$val"
    case "$_LOADED_BY_SCRIPT" in
      *" $key "*) ;;
      *) _LOADED_BY_SCRIPT="${_LOADED_BY_SCRIPT}${key} " ;;
    esac
  done < "$file"
}

# Load lower-priority files before higher-priority files to match Python load_environment():
# 1. root .env (lowest)
# 2. root .env.local
# 3. apps/web/.env.local
# 4. apps/agent/.env.local (highest, overrides root and web duplicate keys)
if [ -f "$REPO_ROOT/.env" ]; then
  load_file "$REPO_ROOT/.env"
fi
if [ -f "$REPO_ROOT/.env.local" ]; then
  load_file "$REPO_ROOT/.env.local"
fi
load_file "$REPO_ROOT/apps/web/.env.local"
load_file "$REPO_ROOT/apps/agent/.env.local"

echo "Clew environment variables loaded into current shell."
