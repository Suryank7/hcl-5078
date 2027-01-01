#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p target/verification-classes
afind=''
find src/main/java src/verification/java -name '*.java' -print > target/verification-sources.txt
javac --release 21 -d target/verification-classes @target/verification-sources.txt
java -cp target/verification-classes com.hcl.training.observer.ObserverVerification
