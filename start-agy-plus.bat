@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [agy-plus] Starting AGY+ Runtime Enhancement Layer for Antigravity 2.0...
node "%~dp0bin\agy-plus.js" start %*
pause
