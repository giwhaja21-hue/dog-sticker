#!/usr/bin/env bash
# Publish this folder to GitHub Pages.
# Usage: tools/deploy.sh [owner/repo]
# Needs: an existing empty repository (GitHub → New repository, Public).
set -euo pipefail

REPO="${1:-giwhaja21-hue/dog-sticker}"
cd "$(dirname "$0")/.."

git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${REPO}.git"
git push -u origin main

echo "→ pushed. enabling Pages…"
if gh api -X POST "repos/${REPO}/pages" -f 'source[branch]=main' -f 'source[path]=/' >/dev/null 2>&1; then
  echo "→ Pages enabled: https://${REPO%%/*}.github.io/${REPO##*/}/"
else
  cat <<EOF
! Could not enable Pages with this token (needs Pages: write).
  Turn it on by hand: https://github.com/${REPO}/settings/pages
    Source → Deploy from a branch → Branch: main, folder: / (root) → Save
  The site then lives at https://${REPO%%/*}.github.io/${REPO##*/}/
EOF
fi
