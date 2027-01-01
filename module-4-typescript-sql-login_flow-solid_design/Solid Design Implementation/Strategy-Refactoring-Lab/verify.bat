@echo off
setlocal
cd /d "%~dp0"
if not exist build\classes mkdir build\classes
if exist build\sources.txt del build\sources.txt
for /r src\main\java %%F in (*.java) do echo %%F>>build\sources.txt
javac --release 21 -d build\classes @build\sources.txt verification\StrategyVerification.java
if errorlevel 1 exit /b 1
java -cp build\classes com.hcl.strategy.verification.StrategyVerification
if errorlevel 1 exit /b 1
echo.
echo Verification completed successfully.
