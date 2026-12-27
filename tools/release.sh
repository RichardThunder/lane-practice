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
if [[ -n "${VPS_TARGET:-}" ]]; then bash tools/deploy-vps.sh; fi
bash tools/publish-pages.sh
