#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
rm -rf target/verify-classes
mkdir -p target/verify-classes
find src/main/java src/verification/java -name '*.java' -print > target/verify-sources.txt
javac --release 21 -d target/verify-classes @target/verify-sources.txt
java -ea -cp target/verify-classes com.hcl.decorator.VerificationRunner
printf '\nVerification completed successfully.\n'
