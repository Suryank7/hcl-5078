@echo off
setlocal
cd /d "%~dp0"
if exist out rmdir /s /q out
mkdir out

javac --release 21 -d out src\main\java\com\hcl\training\builder\manual\Employee.java src\main\java\com\hcl\training\builder\manual\BuilderDemo.java src\verification\java\com\hcl\training\builder\manual\VerifyBuilder.java
if errorlevel 1 exit /b 1

java -cp out com.hcl.training.builder.manual.VerifyBuilder
if errorlevel 1 exit /b 1

echo.
echo Manual Builder verification completed successfully.
endlocal
