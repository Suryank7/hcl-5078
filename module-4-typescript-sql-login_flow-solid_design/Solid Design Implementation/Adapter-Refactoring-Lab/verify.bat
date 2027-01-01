@echo off
setlocal
cd /d "%~dp0"
where javac >nul 2>nul
if errorlevel 1 (
  echo ERROR: JDK compiler javac was not found. Install JDK 21 and add its bin folder to PATH.
  exit /b 1
)
if exist target\verify-classes rmdir /s /q target\verify-classes
mkdir target\verify-classes
(for /r src\main\java %%F in (*.java) do @echo "%%F") > target\sources.txt
javac --release 21 -encoding UTF-8 -d target\verify-classes @target\sources.txt
if errorlevel 1 exit /b 1
java -cp target\verify-classes com.hcl.adapter.VerificationRunner
if errorlevel 1 exit /b 1
echo.
echo Verification completed successfully.
endlocal
