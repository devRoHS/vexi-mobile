@echo off
cd /d "%~dp0.."
powershell -ExecutionPolicy Bypass -File scripts\launch-android.ps1
