@echo off
chcp 65001 >nul
title Стимул — локальный запуск

if exist "%~dp0dist\index.html" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows\server.ps1" -RootDir "%~dp0dist"
  goto :eof
)

if exist "%~dp0app\index.html" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -RootDir "%~dp0app"
  goto :eof
)

where node >nul 2>nul
if %errorlevel%==0 (
  echo Сборка и запуск через Node.js...
  cd /d "%~dp0"
  if not exist "node_modules" call npm install
  call npm run build
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows\server.ps1" -RootDir "%~dp0dist"
  goto :eof
)

echo Не найдена папка с программой (dist или app) и не установлен Node.js.
pause
