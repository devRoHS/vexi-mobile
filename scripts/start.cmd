@echo off
cd /d "%~dp0.."
echo Metro server starting... (this window stays open)
echo.
echo After Metro starts, open a NEW terminal and run:
echo   npm.cmd run launch
echo Or double-click: scripts\launch.cmd
echo.
call npx expo start --dev-client --localhost
