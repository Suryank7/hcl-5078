#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/out"
rm -rf "$OUT"
mkdir -p "$OUT"

javac --release 21 -d "$OUT" \
  "$ROOT/src/main/java/com/hcl/training/builder/manual/Employee.java" \
  "$ROOT/src/main/java/com/hcl/training/builder/manual/BuilderDemo.java" \
  "$ROOT/src/verification/java/com/hcl/training/builder/manual/VerifyBuilder.java"

java -cp "$OUT" com.hcl.training.builder.manual.VerifyBuilder
