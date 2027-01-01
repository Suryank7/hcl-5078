@echo off
setlocal
set "ROOT=%~dp0"
set "BUILD=%ROOT%build\verification"
if exist "%BUILD%" rmdir /s /q "%BUILD%"
mkdir "%BUILD%\classes"
javac --release 21 -Xlint:all -Werror -d "%BUILD%\classes" ^
  "%ROOT%src\main\java\com\hcl\singleton\CollegeConfig.java" ^
  "%ROOT%src\main\java\com\hcl\singleton\EnumCollegeConfig.java" ^
  "%ROOT%src\main\java\com\hcl\singleton\SingletonThreadDemo.java" ^
  "%ROOT%src\verification\java\com\hcl\singleton\SingletonVerification.java"
if errorlevel 1 exit /b 1
java -ea -cp "%BUILD%\classes" com.hcl.singleton.SingletonVerification
if errorlevel 1 exit /b 1
echo.
echo Verification completed successfully.
endlocal
