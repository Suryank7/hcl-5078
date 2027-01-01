#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
rm -rf build/classes
mkdir -p build/classes
find src/main/java -name '*.java' -print > build/main-sources.txt
javac --release 21 -d build/classes @build/main-sources.txt verification/StrategyVerification.java
java -cp build/classes com.hcl.strategy.verification.StrategyVerification
