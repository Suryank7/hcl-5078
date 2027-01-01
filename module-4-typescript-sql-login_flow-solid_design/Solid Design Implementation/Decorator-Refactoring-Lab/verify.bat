@echo off
setlocal
cd /d "%~dp0"
if not exist target mkdir target
if exist target\verify-classes rmdir /s /q target\verify-classes
mkdir target\verify-classes
dir /s /b src\main\java\*.java src\verification\java\*.java > target\verify-sources.txt
javac --release 21 -d target\verify-classes @target\verify-sources.txt
if errorlevel 1 exit /b 1
java -ea -cp target\verify-classes com.hcl.decorator.VerificationRunner
if errorlevel 1 exit /b 1
echo.
echo Verification completed successfully.
endlocal
