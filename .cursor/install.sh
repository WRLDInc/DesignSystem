#!/usr/bin/env bash
# Idempotent dependency install for the WRLD Systems Cloud Agent environment.
# Runs from the workspace root. Missing checkouts are skipped. Servers are not
# started here; boot-time processes belong in `start`.
set -euo pipefail

export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
export HUSKY=0

if [ -d /agent/repos ]; then
  REPOS=/agent/repos
else
  echo "Expected repository checkouts at /agent/repos." >&2
  exit 1
fi

npm_ci() {
  local name="$1"
  local dir="$REPOS/$name"
  if [ ! -d "$dir" ]; then
    echo "skip missing $name"
    return 0
  fi
  if [ ! -f "$dir/package-lock.json" ]; then
    echo "skip $name (no package-lock.json)"
    return 0
  fi
  echo "== npm ci $name =="
  (cd "$dir" && npm ci --no-audit --no-fund)
}

pnpm_install() {
  local name="$1"
  local dir="$REPOS/$name"
  if [ ! -d "$dir" ]; then
    echo "skip missing $name"
    return 0
  fi
  if [ ! -f "$dir/pnpm-lock.yaml" ]; then
    echo "skip $name (no pnpm-lock.yaml)"
    return 0
  fi
  echo "== pnpm install $name =="
  (cd "$dir" && corepack pnpm install --frozen-lockfile)
}

ensure_bun() {
  if ! command -v bun >/dev/null 2>&1; then
    curl -fsSL https://bun.sh/install | bash
  fi
  if [ -x "${HOME}/.bun/bin/bun" ]; then
    sudo ln -sf "${HOME}/.bun/bin/bun" /usr/local/bin/bun
  fi
  command -v bun >/dev/null 2>&1
}

bun_install() {
  local name="$1"
  local dir="$REPOS/$name"
  if [ ! -d "$dir" ]; then
    echo "skip missing $name"
    return 0
  fi
  if [ ! -f "$dir/bun.lock" ] && [ ! -f "$dir/bun.lockb" ]; then
    echo "skip $name (no bun lockfile)"
    return 0
  fi
  ensure_bun
  echo "== bun install $name =="
  (cd "$dir" && bun install --frozen-lockfile)
}

npm_ci DesignSystem
npm_ci ContractsWRLD
npm_ci EmailBrandingWRLD
npm_ci SyncroTicketTriage/pi-agent
npm_ci TriageDashboard
npm_ci WeReallyLoveDesign/site
npm_ci craft-task-manager/dashboard
npm_ci masp
npm_ci shortlinkWRLD
npm_ci wrld.domains_quick
npm_ci wrld.one

pnpm_install CentralizeWRLD

bun_install wrld-builder
bun_install wrld-builder/sdk
bun_install signature-WRLD

echo "install complete"
