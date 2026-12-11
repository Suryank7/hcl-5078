@echo off
setlocal
set ROOT=%~dp0
set BUILD=%ROOT%.verification-build
set STUBS=%BUILD%\stubs
set CLASSES=%BUILD%\classes
if exist "%BUILD%" rmdir /s /q "%BUILD%"
mkdir "%STUBS%\org\springframework\stereotype"
mkdir "%STUBS%\org\springframework\context\annotation"
mkdir "%CLASSES%"

> "%STUBS%\org\springframework\stereotype\Component.java" echo package org.springframework.stereotype; import java.lang.annotation.*; @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.TYPE) public @interface Component {}
> "%STUBS%\org\springframework\stereotype\Service.java" echo package org.springframework.stereotype; import java.lang.annotation.*; @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.TYPE) public @interface Service {}
> "%STUBS%\org\springframework\context\annotation\Configuration.java" echo package org.springframework.context.annotation; import java.lang.annotation.*; @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.TYPE) public @interface Configuration {}
> "%STUBS%\org\springframework\context\annotation\ComponentScan.java" echo package org.springframework.context.annotation; import java.lang.annotation.*; @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.TYPE) public @interface ComponentScan { String[] basePackages() default {}; }

for /r "%STUBS%" %%f in (*.java) do call :compile "%%f"
for /r "%ROOT%src\main\java" %%f in (*.java) do call :compile "%%f"
for /r "%ROOT%src\verification\java" %%f in (*.java) do call :compile "%%f"
if errorlevel 1 exit /b 1
java -cp "%CLASSES%" com.hcl.training.facade.FacadeVerificationRunner
if errorlevel 1 exit /b 1
java -cp "%CLASSES%" com.hcl.training.facade.FacadeDemo
if errorlevel 1 exit /b 1
echo.
echo Verification completed.
exit /b 0

:compile
javac --release 21 -cp "%CLASSES%" -d "%CLASSES%" "%~1"
exit /b %errorlevel%
