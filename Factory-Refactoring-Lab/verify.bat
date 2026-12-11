@echo off
setlocal
cd /d "%~dp0"

echo [1/3] Checking Java compiler...
where javac >nul 2>nul
if errorlevel 1 (
    echo ERROR: javac was not found. Install JDK 21 and add its bin folder to PATH.
    exit /b 1
)

if exist out rmdir /s /q out
mkdir out

echo [2/3] Compiling all application source files...
dir /b /s src\main\java\*.java > sources.txt
javac --release 21 -encoding UTF-8 -d out @sources.txt
if errorlevel 1 (
    echo ERROR: Compilation failed.
    exit /b 1
)

echo [3/3] Running Factory verification...
java -cp out com.hcl.factory.FactoryVerification
if errorlevel 1 (
    echo ERROR: Verification failed.
    exit /b 1
)

echo.
echo SUCCESS: Factory project compiled and all verification checks passed.
exit /b 0
