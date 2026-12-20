#!/usr/bin/env bash
# Lightweight working-tree secret scan used locally and in CI.
# It does not replace a full history scanner such as Gitleaks.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

FAIL=0

TRACKED_ENV="$(git ls-files --cached 2>/dev/null \
  | grep -E '(^|/)\.env($|\.(local|dev|prod|production|staging|test)$)' || true)"
if [ -n "$TRACKED_ENV" ]; then
  echo "FAIL: real .env file is tracked by git:"
  echo "$TRACKED_ENV"
  FAIL=1
fi

scan_pattern() {
  local pattern="$1"
  local matches
  matches="$(git grep -n -I -E --untracked -- "$pattern" -- . \
    ':(exclude)frontend/docs' \
    ':(exclude)deployment/docs' \
    ':(exclude)deployment/backups' \
    ':(exclude)*/src/test/*' \
    ':(exclude)frontend/e2e' \
    ':(exclude,glob)**/*.md' \
    ':(exclude,glob)**/*.log' \
    ':(exclude)frontend/package-lock.json' \
    ':(exclude)deployment/scripts/scan-secrets.sh' \
    ':(exclude).freebuff' \
    ':(exclude).idea' 2>/dev/null || true)"
  if [ -n "$matches" ]; then
    echo "FAIL: pattern matched: $pattern"
    echo "$matches"
    FAIL=1
  fi
}

scan_pattern '-----BEGIN (RSA|EC|OPENSSH|DSA) PRIVATE KEY-----'
scan_pattern 'AKIA[0-9A-Z]{16}'
scan_pattern 'ghp_[A-Za-z0-9]{36}'
scan_pattern 'security\.jwt\.secret=[^$]'
scan_pattern 'spring\.datasource\.password=[^$]'
scan_pattern 'management\.api\.password=[^$]'
scan_pattern 'MYSQL_ROOT_PASSWORD:[[:space:]]*[A-Za-z0-9]'
scan_pattern 'MYSQL_PASSWORD:[[:space:]]*[A-Za-z0-9]'

if [ "$FAIL" -ne 0 ]; then
  echo "Secret scan FAILED"
  exit 1
fi
echo "Secret scan passed (working tree, generic patterns)."
