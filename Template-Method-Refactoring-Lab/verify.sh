#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
BUILD_DIR=".verification-build"
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/main" "$BUILD_DIR/verification"
find src/main/java -name '*.java' -print0 | xargs -0 javac --release 21 -encoding UTF-8 -d "$BUILD_DIR/main"
find src/verification/java -name '*.java' -print0 | xargs -0 javac --release 21 -encoding UTF-8 -cp "$BUILD_DIR/main" -d "$BUILD_DIR/verification"
java -ea -cp "$BUILD_DIR/main:$BUILD_DIR/verification" com.hcl.training.templatemethod.VerificationRunner
