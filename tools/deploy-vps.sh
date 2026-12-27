#!/bin/bash
# Install a verified single-page release under an existing static HTTPS route.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${VPS_TARGET:?Set VPS_TARGET to the SSH destination for the game host}"
ver="v$(node -p "require('./package.json').version")"
[[ "$ver" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
test "$(git rev-parse HEAD)" = "$(git rev-parse "$ver^{commit}")"
digest=$(shasum -a256 dist/lane-practice.html | cut -d' ' -f1)
test "sha256:$digest" = "$(gh release view "$ver" --json assets --jq '.assets[] | select(.name=="lane-practice.html") | .digest')"
dir=$(mktemp -d)
trap 'rm -f "$dir/index.html" "$dir/source.tar.gz"; rmdir "$dir"' EXIT
cp dist/lane-practice.html "$dir/index.html"
git archive --format=tar.gz --prefix="lane-practice-$ver/" -o "$dir/source.tar.gz" "$ver"
COPYFILE_DISABLE=1 tar -C "$dir" -cf - index.html source.tar.gz | ssh -o BatchMode=yes "$VPS_TARGET" "set -eu
umask 077
mkdir -p ~/project/lane-practice
cd ~/project/lane-practice
exec 9>.publish.lock
flock -x 9
stage=\$(mktemp -d .stage-XXXXXX)
tar -xf - -C \"\$stage\"
echo '$digest  '\"\$stage/index.html\" | sha256sum -c -
if test -e '$ver'; then
 cmp \"\$stage/index.html\" '$ver/index.html'
 rm -f \"\$stage/index.html\" \"\$stage/source.tar.gz\"
 rmdir \"\$stage\"
else
 mv \"\$stage\" '$ver'
fi
if test -L live; then
 ln -s \"\$(readlink live)\" .previous-\$\$
 mv -Tf .previous-\$\$ previous
fi
ln -s '$ver' .next-\$\$
mv -Tf .next-\$\$ live
readlink live
sha256sum live/index.html"
