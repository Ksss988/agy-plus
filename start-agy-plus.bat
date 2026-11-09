@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "NODE_EXE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" (
    set "NODE_EXE=%LOCALAPPDATA%\Programs\nodejs\node.exe"
  ) else if exist "%ProgramFiles%\nodejs\node.exe" (
    set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
  )
)

echo [agy-plus] Starting AGY+ Runtime Enhancement Layer...
"%NODE_EXE%" "%~dp0bin\agy-plus.js" start %*
if errorlevel 1 (
  echo.
  echo [agy-plus] Startup encountered an error.
  pause
  exit /b 1
)
timeout /t 2 >nul
