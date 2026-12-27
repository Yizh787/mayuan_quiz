@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title 马原刷题 · 本地启动

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [错误] 未检测到 Node.js，请先安装 Node.js 22 或更高版本：https://nodejs.org/
  echo.
  pause
  exit /b 1
)

if /i "%~1"=="dev" goto :dev
if /i "%~1"=="-h" goto :help
if /i "%~1"=="--help" goto :help

rem ================= 正常模式：构建前端 + 单端口运行 =================
if not defined PORT set "PORT=3000"
if not defined INVITE_CODE set "INVITE_CODE=sciau"
if not defined ADMIN_USERNAME set "ADMIN_USERNAME=admin"
if not defined ADMIN_PASSWORD set "ADMIN_PASSWORD=admin123"

echo.
echo  ==========================================
echo    马原刷题系统 · 本地启动
echo  ==========================================
echo.

rem 端口已在监听：可能已经启动过，直接打开浏览器
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo  端口 %PORT% 已在监听，服务应该已经在运行，直接打开浏览器...
  if not defined NO_BROWSER start "" "http://localhost:%PORT%"
  exit /b 0
)

if not exist "server\node_modules" (
  echo  [1/4] 安装后端依赖...
  pushd server
  call npm install --no-audit --no-fund
  if errorlevel 1 ( popd & echo  [错误] 后端依赖安装失败 & pause & exit /b 1 )
  popd
) else (
  echo  [1/4] 后端依赖已就绪
)

if not exist "client\node_modules" (
  echo  [2/4] 安装前端依赖...
  pushd client
  call npm install --no-audit --no-fund
  if errorlevel 1 ( popd & echo  [错误] 前端依赖安装失败 & pause & exit /b 1 )
  popd
) else (
  echo  [2/4] 前端依赖已就绪
)

echo  [3/4] 构建前端页面...
pushd client
call npm run build >nul 2>nul
if errorlevel 1 (
  popd
  echo  [错误] 前端构建失败，请检查 client 目录
  pause
  exit /b 1
)
popd

echo  [4/4] 启动服务：http://localhost:%PORT%
echo.
echo  默认管理员账号：%ADMIN_USERNAME% / %ADMIN_PASSWORD%
echo  注册邀请码：%INVITE_CODE%
echo  按 Ctrl+C 或关闭本窗口即可停止服务
echo.

if not defined NO_BROWSER start "" /b node -e "var h=require('http'),c=require('child_process'),n=0;var t=setInterval(function(){var r=h.get('http://127.0.0.1:'+process.env.PORT+'/api/health',function(s){s.resume();clearInterval(t);c.exec('start http://localhost:'+process.env.PORT)});r.on('error',function(){if(++n===60)clearInterval(t)})},500)"
node server\src\index.js

echo.
echo  服务已停止。如果是异常退出，请查看上面的报错信息。
pause
goto :eof

rem ================= 开发模式：后端 3100 + Vite 5173 热更新 =================
:dev
if not defined PORT set "PORT=3100"
if not defined INVITE_CODE set "INVITE_CODE=sciau"
if not defined ADMIN_USERNAME set "ADMIN_USERNAME=admin"
if not defined ADMIN_PASSWORD set "ADMIN_PASSWORD=admin123"

echo.
echo  开发模式：后端 http://localhost:%PORT%  前端 http://localhost:5173
echo  会打开两个新窗口分别运行 API 与 Vite，关闭窗口即可停止
echo.

if not exist "server\node_modules" (
  pushd server
  call npm install --no-audit --no-fund
  popd
)
if not exist "client\node_modules" (
  pushd client
  call npm install --no-audit --no-fund
  popd
)

start "mayuan-api" /d "%~dp0server" cmd /k node src\index.js
start "mayuan-web" /d "%~dp0client" cmd /k npm run dev
if not defined NO_BROWSER start "" /b node -e "setTimeout(function(){require('child_process').exec('start http://localhost:5173')},3500)"
goto :eof

rem ================= 帮助 =================
:help
echo.
echo  用法：
echo    start-local.bat        构建前端并启动，访问 http://localhost:3000
echo    start-local.bat dev    开发模式：后端 3100 + Vite 5173（改代码热更新）
echo.
echo  可用环境变量覆盖默认值：PORT / INVITE_CODE / ADMIN_USERNAME / ADMIN_PASSWORD
echo.
goto :eof
