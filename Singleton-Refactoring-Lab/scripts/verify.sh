#!/usr/bin/env sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
BUILD="$ROOT/build/verification"
rm -rf "$BUILD"
mkdir -p "$BUILD"
find "$ROOT/src/main/java" "$ROOT/src/verification/java" -name '*.java' -print > "$BUILD/sources.txt"
javac --release 21 -Xlint:all -Werror -d "$BUILD/classes" @"$BUILD/sources.txt"
java -ea -cp "$BUILD/classes" com.hcl.singleton.SingletonVerification
