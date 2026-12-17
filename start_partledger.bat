@echo off
title PartLedger — Live n8n-Driven Global Service Parts Platform
echo 1. Starting Live n8n Workflow Engine (http://localhost:5678)...
start "PartLedger n8n :5678" cmd /k "cd /d %~dp0 && node n8n-runtime/server.mjs"
timeout /t 1 /nobreak >nul
echo 2. Starting PartLedger FastAPI Backend (http://127.0.0.1:8000)...
start "PartLedger API :8000" cmd /k "cd /d %~dp0 && python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"
timeout /t 2 /nobreak >nul
echo 3. Starting PartLedger Next.js Web App (http://localhost:3000)...
start "PartLedger Web :3000" cmd /k "cd /d %~dp0frontend && npm run start"
echo.
echo Open http://localhost:3000 (PartLedger) and http://localhost:5678 (Live n8n Executions)!
