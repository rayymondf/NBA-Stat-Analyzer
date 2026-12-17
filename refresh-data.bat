@echo off
rem NBA Stat Analyzer - double-click to download the latest NBA data.
rem First run takes several minutes; later runs only update the current season.
cd /d "%~dp0pipeline"

where uv >nul 2>nul
if errorlevel 1 (
  echo uv is not installed. See README.md for setup.
  pause
  exit /b 1
)

set "VIRTUAL_ENV="
echo Refreshing NBA data into data\nba.db ...
uv run nba-pipeline refresh %*
if errorlevel 1 (
  echo.
  echo Refresh stopped with an error. Run this file again to resume where it stopped.
  pause
  exit /b 1
)
echo.
echo Done.
pause
