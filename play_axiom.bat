@echo off
cd /d "%~dp0"
echo Starting AXIOM dev server...
start "" cmd /c "timeout /t 2 >nul && start http://localhost:5173/"
call npm run dev -- --port 5173
