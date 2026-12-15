@echo off
rem Double-click to play LabZero: starts the local server and opens the game in your browser.
cd /d "%~dp0"
start "" http://localhost:5173/
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
