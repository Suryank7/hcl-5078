#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
command -v javac >/dev/null 2>&1 || { echo "ERROR: javac not found. Install JDK 21."; exit 1; }
rm -rf target/verify-classes
mkdir -p target/verify-classes
find src/main/java -name '*.java' -print > target/sources.txt
javac --release 21 -encoding UTF-8 -d target/verify-classes @target/sources.txt
java -cp target/verify-classes com.hcl.adapter.VerificationRunner
