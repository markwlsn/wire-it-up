#!/bin/sh
# Builds the helper for every system, into helper/dist. Needs Go
set -e
cd "$(dirname "$0")"
rm -rf dist && mkdir -p dist
build() { GOOS=$1 GOARCH=$2 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o "$3" .; }
build windows amd64 dist/wireitup-helper-windows.exe
for m in "arm64 apple" "amd64 intel"; do set -- $m; build darwin "$1" dist/wireitup-helper; (cd dist && zip -q "wireitup-helper-mac-$2.zip" wireitup-helper && rm wireitup-helper); done
build linux amd64 dist/wireitup-helper; (cd dist && tar czf wireitup-helper-linux.tar.gz wireitup-helper && rm wireitup-helper)
(cd dist && sha256sum wireitup-helper-* > checksums.txt && cat checksums.txt)
