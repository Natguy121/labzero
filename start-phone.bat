@echo off
rem Double-click to play on your phone: starts the server for this computer and phones on the same Wi-Fi.
rem Close the normal LabZero window first if it is open.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1 -Lan
pause
