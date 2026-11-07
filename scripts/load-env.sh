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

load_file() {
  local file="$1"
  if [ -f "$file" ]; then
    while IFS='=' read -r key val || [ -n "$key" ]; do
      key="$(echo "$key" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
      if [ -n "$key" ] && [[ ! "$key" =~ ^# ]]; then
        # Strip outer quotes from val if any
        val="$(echo "$val" | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
        export "$key"="$val"
      fi
    done < "$file"
  fi
}

load_file "$REPO_ROOT/apps/web/.env.local"
load_file "$REPO_ROOT/apps/agent/.env.local"
if [ -f "$REPO_ROOT/.env.local" ]; then
  load_file "$REPO_ROOT/.env.local"
fi

echo "Clew environment variables loaded into current shell."
