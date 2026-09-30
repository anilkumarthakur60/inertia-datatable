#!/usr/bin/env bash
# Fails when the Composer archive (what `composer require` downloads) contains anything beyond the PHP package.
set -euo pipefail
cd "$(dirname "$0")/.."

allowed='^(CHANGELOG\.md|LICENSE|README\.md|SECURITY\.md|composer\.json|config/|src/)'
extra=$(git archive --format=tar HEAD | tar -t | grep -vE "$allowed" | grep -v '^$' || true)

if [ -n "$extra" ]; then
  echo "Unexpected files in the Composer archive (add them to .gitattributes as export-ignore):" >&2
  echo "$extra" >&2
  exit 1
fi

count=$(git archive --format=tar HEAD | tar -t | grep -vc '/$' || true)
echo "Composer archive OK: $count files, only the PHP package."
