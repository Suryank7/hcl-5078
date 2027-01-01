@echo off
setlocal
cd /d "%~dp0"
if not exist target\classes mkdir target\classes
if not exist target\verification-classes mkdir target\verification-classes
dir /s /b src\main\java\*.java > target\main-sources.txt
javac --release 21 -d target\classes @target\main-sources.txt
if errorlevel 1 exit /b 1
javac --release 21 -cp target\classes -d target\verification-classes src\verification\java\com\hcl\solid\SolidLabVerification.java
if errorlevel 1 exit /b 1
java -ea -cp "target\classes;target\verification-classes" com.hcl.solid.SolidLabVerification
if errorlevel 1 exit /b 1
endlocal
