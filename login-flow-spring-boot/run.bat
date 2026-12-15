@echo off
setlocal

where java >nul 2>&1
if errorlevel 1 (
    echo ERROR: Java was not found. Install JDK 21 and add it to PATH.
    pause
    exit /b 1
)

where mvn >nul 2>&1
if not errorlevel 1 goto RUN_PATH_MAVEN

set "MAVEN_VERSION=3.9.11"
set "MAVEN_HOME=%USERPROFILE%\.m2\demo-tools\apache-maven-%MAVEN_VERSION%"

if not exist "%MAVEN_HOME%\bin\mvn.cmd" (
    echo Maven was not found. Downloading Apache Maven %MAVEN_VERSION%...
    powershell -NoProfile -ExecutionPolicy Bypass -Command ^
      "$ErrorActionPreference='Stop';" ^
      "$v='%MAVEN_VERSION%';" ^
      "$root=Join-Path $env:USERPROFILE '.m2\demo-tools';" ^
      "$zip=Join-Path $env:TEMP ('apache-maven-'+$v+'-bin.zip');" ^
      "New-Item -ItemType Directory -Force -Path $root | Out-Null;" ^
      "$url='https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/'+$v+'/apache-maven-'+$v+'-bin.zip';" ^
      "Invoke-WebRequest -Uri $url -OutFile $zip;" ^
      "Expand-Archive -LiteralPath $zip -DestinationPath $root -Force;"
    if errorlevel 1 (
        echo ERROR: Maven download failed. Check your internet connection.
        pause
        exit /b 1
    )
)

echo Starting Login Flow Demo...
call "%MAVEN_HOME%\bin\mvn.cmd" spring-boot:run
exit /b %errorlevel%

:RUN_PATH_MAVEN
echo Starting Login Flow Demo with the installed Maven...
mvn spring-boot:run
exit /b %errorlevel%
