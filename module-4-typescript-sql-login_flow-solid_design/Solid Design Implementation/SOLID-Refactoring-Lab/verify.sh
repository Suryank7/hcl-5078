#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p target/classes target/verification-classes
find src/main/java -name '*.java' -print > target/main-sources.txt
javac --release 21 -d target/classes @target/main-sources.txt
javac --release 21 -cp target/classes -d target/verification-classes \
  src/verification/java/com/hcl/solid/SolidLabVerification.java
java -ea -cp target/classes:target/verification-classes com.hcl.solid.SolidLabVerification
