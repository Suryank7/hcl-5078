@echo off
setlocal
cd /d "%~dp0"
if not exist target\verification-classes mkdir target\verification-classes
dir /s /b src\main\java\*.java > target\verification-sources.txt
dir /s /b src\verification\java\*.java >> target\verification-sources.txt
javac --release 21 -d target\verification-classes @target\verification-sources.txt
if errorlevel 1 (
    echo Compilation failed.
    exit /b 1
)
java -cp target\verification-classes com.hcl.training.observer.ObserverVerification
if errorlevel 1 exit /b 1
echo.
echo Verification passed.
