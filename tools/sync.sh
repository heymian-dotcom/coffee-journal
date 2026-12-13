#!/bin/sh
# Accept one complete entry or backup through stdin. No decryption credentials required.
set -eu
cd "$(dirname "$0")/.."
if [ "$(git branch --show-current)" != main ] || [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Use a clean main checkout." >&2
  exit 1
fi
git fetch --quiet origin refs/heads/main:refs/remotes/origin/main refs/heads/gh-pages:refs/remotes/origin/gh-pages
git merge --ff-only --quiet origin/main
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ] || ! git merge-base --is-ancestor origin/gh-pages HEAD; then
  echo "Check local or independent branch changes before publishing." >&2
  exit 1
fi
node tools/publish.mjs
git add -- journal.enc.json
git commit -qm "Update encrypted coffee journal" --only -- journal.enc.json
git push --atomic origin HEAD:refs/heads/main HEAD:refs/heads/gh-pages
