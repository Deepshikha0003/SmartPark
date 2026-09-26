@echo off
title SmartPark Backend
cd /d "%~dp0smartpark-backend"

echo ========================================================
echo       Starting SmartPark Backend Server (Port 8080)
echo ========================================================
echo.

netstat -ano | findstr 127.0.0.1:3306 >nul
if %ERRORLEVEL% EQU 0 (
    echo [INFO] Detected MySQL running on port 3306. Starting with MySQL profile...
    java -jar target\smartpark-backend.jar
) else (
    echo [INFO] MySQL port 3306 not detected. Starting with persistent local database...
    java -jar target\smartpark-backend.jar --spring.profiles.active=local
)

pause
