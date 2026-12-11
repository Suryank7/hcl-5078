#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
BUILD="$ROOT/.verification-build"
STUBS="$BUILD/stubs"
CLASSES="$BUILD/classes"
rm -rf "$BUILD"
mkdir -p "$STUBS/org/springframework/stereotype" \
         "$STUBS/org/springframework/context/annotation" "$CLASSES"

# The environment may be offline and Maven may be unavailable. These minimal
# annotation stubs are generated only in a temporary folder to compile-check
# the Spring-annotated source. They are never included in the deliverable.
cat > "$STUBS/org/springframework/stereotype/Component.java" <<'STUB'
package org.springframework.stereotype;
import java.lang.annotation.*;
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface Component {}
STUB
cat > "$STUBS/org/springframework/stereotype/Service.java" <<'STUB'
package org.springframework.stereotype;
import java.lang.annotation.*;
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface Service {}
STUB
cat > "$STUBS/org/springframework/context/annotation/Configuration.java" <<'STUB'
package org.springframework.context.annotation;
import java.lang.annotation.*;
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface Configuration {}
STUB
cat > "$STUBS/org/springframework/context/annotation/ComponentScan.java" <<'STUB'
package org.springframework.context.annotation;
import java.lang.annotation.*;
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface ComponentScan { String[] basePackages() default {}; }
STUB

find "$STUBS" "$ROOT/src/main/java" "$ROOT/src/verification/java" -name '*.java' -print0 \
  | xargs -0 javac --release 21 -d "$CLASSES"
java -cp "$CLASSES" com.hcl.training.facade.FacadeVerificationRunner
printf '\nDemo output:\n'
java -cp "$CLASSES" com.hcl.training.facade.FacadeDemo
