@echo off
REM ============================================
REM  ZaloBot - Khoi dong bot cho gio hoc (Windows)
REM  Tuong duong scripts/start.sh tren macOS/Linux.
REM  1 click: mo server + ngrok + kiem tra
REM ============================================
setlocal
cd /d "%~dp0.."

if not exist .env (
  echo [LOI] Chua co file .env - copy .env.example thanh .env va dien thong tin truoc.
  pause
  exit /b 1
)

REM Domain ngrok lay TU PUBLIC_BASE_URL trong .env - khong hardcode rieng,
REM tranh lech 2 nguon khi lam viec tren nhieu may.
set "PUBLIC_URL="
for /f "usebackq tokens=1,* delims==" %%a in (`findstr /b "PUBLIC_BASE_URL=" .env`) do set "PUBLIC_URL=%%b"

set "NGROK_DOMAIN=%PUBLIC_URL:https://=%"
set "NGROK_DOMAIN=%NGROK_DOMAIN:http://=%"
if "%NGROK_DOMAIN:~-1%"=="/" set "NGROK_DOMAIN=%NGROK_DOMAIN:~0,-1%"

if "%NGROK_DOMAIN%"=="" (
  echo [LOI] PUBLIC_BASE_URL trong .env chua duoc dat - xem docs/SETUP.md muc 2.
  pause
  exit /b 1
)
echo %NGROK_DOMAIN% | findstr /b /i "your-" >nul && (
  echo [LOI] PUBLIC_BASE_URL van con la placeholder - dien ngrok static domain that.
  pause
  exit /b 1
)

set "PORT="
for /f "usebackq tokens=1,* delims==" %%a in (`findstr /b "PORT=" .env`) do set "PORT=%%b"
if "%PORT%"=="" set "PORT=3000"

echo [1/3] Khoi dong server...
start "ZaloBot Server" cmd /k "node server.js"

timeout /t 3 >nul

echo [2/3] Khoi dong ngrok tunnel (%NGROK_DOMAIN%)...
start "ngrok" cmd /k "ngrok http %PORT% --domain=%NGROK_DOMAIN%"

timeout /t 5 >nul

echo [3/3] Mo trang kiem tra...
start http://localhost:%PORT%/health

echo.
echo ============================================
echo  Neu trang health hien {"status":"ok",...}
echo  =^> BOT SAN SANG - hoc sinh co the nhan tin
echo.
echo  Public URL: https://%NGROK_DOMAIN%
echo  Dong 2 cua so kia de TAT bot sau gio hoc.
echo ============================================
pause
