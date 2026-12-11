@echo off
setlocal
cd /d "%~dp0"
set BUILD_DIR=.verification-build
if exist "%BUILD_DIR%" rmdir /s /q "%BUILD_DIR%"
mkdir "%BUILD_DIR%\main"
mkdir "%BUILD_DIR%\verification"

for /r src\main\java %%F in (*.java) do (
    echo "%%F">>"%BUILD_DIR%\main-sources.txt"
)
for /r src\verification\java %%F in (*.java) do (
    echo "%%F">>"%BUILD_DIR%\verification-sources.txt"
)

javac --release 21 -encoding UTF-8 -d "%BUILD_DIR%\main" @"%BUILD_DIR%\main-sources.txt"
if errorlevel 1 goto :error
javac --release 21 -encoding UTF-8 -cp "%BUILD_DIR%\main" -d "%BUILD_DIR%\verification" @"%BUILD_DIR%\verification-sources.txt"
if errorlevel 1 goto :error
java -ea -cp "%BUILD_DIR%\main;%BUILD_DIR%\verification" com.hcl.training.templatemethod.VerificationRunner
if errorlevel 1 goto :error
exit /b 0

:error
echo Verification failed. Check the compiler or test output above.
exit /b 1
