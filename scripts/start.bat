@echo off
REM ============================================
REM  ZaloBot - Khoi dong bot cho gio hoc
REM  1 click: mo server + ngrok + kiem tra
REM ============================================
cd /d "%~dp0.."

if not exist .env (
  echo [LOI] Chua co file .env - copy .env.example thanh .env va dien thong tin truoc.
  pause
  exit /b 1
)

echo [1/3] Khoi dong server...
start "ZaloBot Server" cmd /k "node server.js"

timeout /t 3 >nul

echo [2/3] Khoi dong ngrok tunnel...
REM Thay YOUR-DOMAIN bang static domain cua ban (xem docs/SETUP.md)
set NGROK_DOMAIN=YOUR-DOMAIN.ngrok-free.dev
start "ngrok" cmd /k "ngrok http 3000 --domain=%NGROK_DOMAIN%"

timeout /t 5 >nul

echo [3/3] Mo trang kiem tra...
start http://localhost:3000/health

echo.
echo ============================================
echo  Neu trang health hien {"status":"ok",...}
echo  =^> BOT SAN SANG - hoc sinh co the nhan tin
echo.
echo  Public URL: https://%NGROK_DOMAIN%
echo  Dong 2 cua so kia de TAT bot sau gio hoc.
echo ============================================
pause
