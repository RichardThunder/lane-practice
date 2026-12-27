#!/bin/bash
# Advance the existing GitHub Pages branch with the same file as the public release.
set -euo pipefail
cd "$(dirname "$0")/.."
ver="v$(node -p "require('./package.json').version")"
[[ "$ver" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
digest=$(shasum -a 256 dist/lane-practice.html | cut -d' ' -f1)
published=$(gh release view "$ver" --json assets --jq '.assets[] | select(.name=="lane-practice.html" and .state=="uploaded") | .digest')
test "$published" = "sha256:$digest" || { echo 'Release digest does not match the local HTML' >&2; exit 1; }
git fetch --no-tags origin refs/heads/gh-pages
dir=$(mktemp -d)
git worktree add --detach "$dir" FETCH_HEAD
trap 'git worktree remove "$dir"' EXIT
git -C "$dir" ls-files --error-unmatch .nojekyll THIRD_PARTY.md index.html >/dev/null
git show "$ver:THIRD_PARTY.md" > "$dir/THIRD_PARTY.md"
cp dist/lane-practice.html "$dir/index.html"
git -C "$dir" add THIRD_PARTY.md index.html
if ! git -C "$dir" diff --cached --quiet; then
 git -C "$dir" commit -m "Publish $ver"
 git -C "$dir" push origin HEAD:refs/heads/gh-pages
fi
git -C "$dir" rev-parse HEAD
