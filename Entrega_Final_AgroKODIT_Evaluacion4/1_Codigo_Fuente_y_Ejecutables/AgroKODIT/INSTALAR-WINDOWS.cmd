@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 24 LTS y vuelve a abrir este archivo.
  pause
  exit /b 1
)
call npm run setup
if errorlevel 1 goto fallo
call npm run build
if errorlevel 1 goto fallo
call npm run check:cloud --prefix server
if errorlevel 1 goto fallo
call npm run check:environment --prefix server
if errorlevel 1 goto fallo
echo Instalacion verificada. Ejecuta INICIAR-WINDOWS.cmd.
pause
exit /b 0
:fallo
echo No se completo la instalacion. Conserva el mensaje de error.
pause
exit /b 1
