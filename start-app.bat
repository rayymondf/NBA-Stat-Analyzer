@echo off
rem NBA Stat Analyzer - double-click to start the app at http://localhost:8000
rem Close this window (or press Ctrl+C) to stop it.
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 is not installed. See README.md, "First-time setup".
  pause
  exit /b 1
)
if not exist "app\node_modules" (
  echo The app is not set up yet. Run setup.ps1 first: see README.md.
  pause
  exit /b 1
)
if not exist "data\nba.db" (
  echo No NBA data yet. Double-click refresh-data.bat first, then run this again.
  pause
  exit /b 1
)

cd app
echo Preparing the web pages ...
call npm run build --silent
if errorlevel 1 (
  echo Building the web pages failed. See the messages above.
  pause
  exit /b 1
)

echo Starting NBA Stat Analyzer at http://localhost:8000 ...
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8000"
call npm start
pause
