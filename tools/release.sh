#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
version="v$(node -p "require('./package.json').version")"
if [[ $# != 1 || ! -f "$1" ]]; then echo 'Pass the release notes file'; exit 1; fi
if [[ -n "$(git status --porcelain)" ]]; then echo 'Commit changes before releasing'; exit 1; fi
npm test
npm run build
npm run smoke
git push origin main
cp dist/index.html dist/lane-practice.html
git tag "$version"
git push origin "$version"
gh release create "$version" dist/lane-practice.html --verify-tag -t "三路演练场 $version" -F "$1"
dir=$(mktemp -d)
git clone --single-branch --branch gh-pages --depth 1 "$(git remote get-url origin)" "$dir" || (cd "$dir" && git init -b gh-pages)
cp dist/index.html "$dir/"
cp THIRD_PARTY.md "$dir/"
touch "$dir/.nojekyll"
remote=$(git remote get-url origin)
author=$(git config user.name)
email=$(git config user.email)
(cd "$dir"
 git add index.html .nojekyll THIRD_PARTY.md
 git -c user.name="$author" -c user.email="$email" commit -m "Publish $version"
 git push "$remote" HEAD:gh-pages
)
